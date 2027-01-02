// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { Hook, HookContext } from '@objectstack/spec/data';
import type { HookApi } from '../../base/objects/_hook-api';

/**
 * Who writes a balance, and what it may hold (docs/phases/04/design.md).
 *
 * - **Nobody writes their own**, HR included, by form, action or import. Who may write at
 *   all is the permission sets' to say. An action writes as the platform and names who granted: when that
 *   person was linked to the record while the action ran, this refuses it too.
 * - **The employee is held first**, until the write is saved, and the stored balances are read
 *   after that: a request, another balance or a change of Account of the same moment waits.
 * - Employee, leave type and dates stand once it is saved, and two balances never overlap.
 * - *Carried Over* is no more than what remains in the balance before it, the last
 *   one that ends before *From*, also over a gap. It is judged when it is entered or raised.
 * - Restored from the recycle bin it is judged like a new one. It is refused when its own person had
 *   written a number on it before they were linked, as on a bank account.
 */
const leaveBalanceRules: Hook = {
  name: 'leave_balance_rules',
  object: 'hr_leave_balance',
  events: ['beforeInsert', 'beforeUpdate', 'beforeDelete', 'beforeRestore'],
  priority: 100,
  runAs: 'system',
  refusals: {
    FORBIDDEN: {
      message: 'Nobody changes their own leave balance. Another HR person or an administrator does it.',
      status: 403,
      reasons: {
        own: { message: 'Nobody changes their own leave balance. Another HR person or an administrator does it.' },
        restore_own: { message: 'The person of this balance entered its days. Somebody else enters the balance again.' },
      },
    },
    CONFLICT: {
      message: 'This balance cannot be saved.',
      status: 409,
      params: ['from', 'until', 'left', 'type'],
      reasons: {
        fixed: { message: 'Employee, leave type and dates of a balance never change. Delete it and enter another.' },
        dates: { message: 'Until must be on or after From.' },
        no_date: { message: 'Enter From and Until as year, month and day, such as 2027-01-31.' },
        no_balance: { message: '{{type}} takes from no balance, so no days are entered for it.' },
        overlap: { message: 'There is a balance from {{from}} until {{until}} already.' },
        carried: { message: 'Days that remain in the balance until {{until}}: {{left}}.' },
        used: { message: 'Leave was asked for from this balance, so it stays.' },
      },
    },
  },
  description: 'Nobody writes their own balance; balances never overlap, and no more is carried over than remains.',
  handler: async (ctx: HookContext) => {
    // The refusal envelope, repeated in every handler that refuses: a lowered body
    // has no module scope.
    function refuse(message: string, code: string, status: number, reason: string, params: Record<string, string> = {}): Error {
      return Object.assign(new Error(message), { code, status, userMessage: message, reason, params });
    }
    const api = ctx.api as HookApi | undefined;
    if (!api) return;
    const idOf = (ref: unknown): string => String((ref && typeof ref === 'object' ? (ref as { id?: unknown }).id : ref) ?? '');
    // The platform trims a date after this hook, so it is trimmed here before it is compared.
    const day = (value: unknown): string => String(value).trim().slice(0, 10);
    const event = String(ctx.event);
    const restoring = event === 'beforeRestore';
    const given = (ctx.input ?? {}) as Record<string, unknown>;
    // A restore hands over the stored row as the input, and it cannot be changed here.
    const input = restoring ? { ...((given.data as object | undefined) ?? {}), ...given } as Record<string, unknown> : given;
    let stored = (restoring ? {} : ctx.previous ?? {}) as Record<string, unknown>;
    const fresh = restoring || event === 'beforeInsert';

    const held = { where: { id: idOf(stored.employee) || idOf(input.employee) }, fields: ['id', 'name', 'user'], top: 1, lockRows: true };
    const [employee] = await api.object('hr_employee').find(held);
    // The platform says which required field is empty, or which record is not there.
    if (!employee) return;
    const B = api.object('hr_leave_balance');
    // Read again: `ctx.previous` was read before a write of the same moment was saved.
    if (!fresh) stored = (await B.findOne({ where: { id: String(stored.id) } })) ?? stored;

    const me = String(ctx.user?.id ?? '');
    const person = Boolean(me) && !ctx.session?.isSystem;
    const user = idOf(employee.user);
    if (person && user === me) throw refuse('Nobody changes their own leave balance. Another HR person or an administrator does it.', 'FORBIDDEN', 403, 'own');
    if (!person && !restoring && user && [idOf(input.granted_by), idOf(input.carried_by)].includes(user)) {
      throw refuse('Nobody changes their own leave balance. Another HR person or an administrator does it.', 'FORBIDDEN', 403, 'own');
    }
    if (restoring && user && [idOf(input.granted_by), idOf(input.carried_by)].includes(user)) {
      throw refuse('The person of this balance entered its days. Somebody else enters the balance again.', 'FORBIDDEN', 403, 'restore_own');
    }

    if (event === 'beforeDelete') {
      const used = await api.object('hr_leave_request').findOne({ where: { balance: String(stored.id) }, fields: ['id'] });
      if (used) throw refuse('Leave was asked for from this balance, so it stays.', 'CONFLICT', 409, 'used');
      return;
    }
    if (!fresh) {
      const moved = ['employee', 'leave_type'].some((f) => f in input && idOf(input[f]) !== idOf(stored[f]))
        || ['starts_on', 'ends_on'].some((f) => f in input && day(input[f]) !== day(stored[f]));
      if (moved) throw refuse('Employee, leave type and dates of a balance never change. Delete it and enter another.', 'CONFLICT', 409, 'fixed');
    }

    const leaveType = idOf(stored.leave_type) || idOf(input.leave_type);
    const type = leaveType ? await api.object('hr_leave_type').findOne({ where: { id: leaveType }, fields: ['name', 'uses_balance'] }) : null;
    const from = day(stored.starts_on ?? input.starts_on);
    const until = day(stored.ends_on ?? input.ends_on);
    // The platform says which of them is empty.
    if (!type || (fresh && (!input.starts_on || !input.ends_on))) return;
    if (fresh && ![from, until].every((date) => /^\d{4}-\d{2}-\d{2}$/.test(date))) {
      throw refuse('Enter From and Until as year, month and day, such as 2027-01-31.', 'CONFLICT', 409, 'no_date');
    }
    if (fresh && !type.uses_balance) throw refuse(`${type.name} takes from no balance, so no days are entered for it.`, 'CONFLICT', 409, 'no_balance', { type: String(type.name) });
    const raised = 'carried' in input && Number(input.carried ?? 0) > Number(stored.carried ?? 0);
    if (fresh && until < from) throw refuse('Until must be on or after From.', 'CONFLICT', 409, 'dates');
    if (fresh || raised) {
      const all = await B.find({ where: { employee: employee.id, leave_type: leaveType }, top: 1000 });
      const others = all.filter((b) => b.id !== stored.id);
      const over = fresh ? others.find((b) => day(b.starts_on) <= until && day(b.ends_on) >= from) : undefined;
      if (over) {
        const at = { from: day(over.starts_on), until: day(over.ends_on) };
        throw refuse(`There is a balance from ${at.from} until ${at.until} already.`, 'CONFLICT', 409, 'overlap', at);
      }
      const before = others.filter((b) => day(b.ends_on) < from).sort((a, b) => day(b.ends_on).localeCompare(day(a.ends_on)))[0];
      if (raised && before) {
        const sent = await api.object('hr_leave_request').find({ where: { balance: before.id, status: { $in: ['submitted', 'approved'] } }, fields: ['days'], top: 1000 });
        const used = sent.reduce((sum, r) => sum + Number(r.days), 0);
        const left = Math.round((Number(before.granted ?? 0) + Number(before.carried ?? 0) - used) * 100) / 100;
        if (Number(input.carried) > left) {
          const at = { left: String(left), until: day(before.ends_on) };
          throw refuse(`Days that remain in the balance until ${at.until}: ${at.left}.`, 'CONFLICT', 409, 'carried', at);
        }
      }
    }
    if (restoring) return;

    for (const [number, by] of [['granted', 'granted_by'], ['carried', 'carried_by']] as const) {
      const now = input[number] ?? null;
      const was = stored[number] ?? null;
      const changed = number in input && (now === null || was === null ? now !== was : Number(now) !== Number(was));
      // The platform writes for somebody in Grant for a Year, which names them.
      if (changed) input[by] = person ? me : input[by] ?? null;
    }
    input.owner_id = employee.user ?? null;
    // ⛔ Only once: an update of several balances hands one and the same input to this hook for each of them.
    if (!fresh) return;
    input.starts_on = from;
    input.ends_on = until;
    const calendarYear = from.endsWith('-01-01') && until === `${from.slice(0, 4)}-12-31`;
    input.name = `${employee.name} · ${type.name} ${calendarYear ? from.slice(0, 4) : `${from} – ${until}`}`;
  },
};

/**
 * *Moved On* of every balance is what the next one has as *Carried Over*, whichever of them
 * was entered first. A restored balance goes to whoever Account names now: the
 * platform brings it back with the owner it had.
 */
const leaveBalanceMoves: Hook = {
  name: 'leave_balance_moves',
  object: 'hr_leave_balance',
  events: ['afterInsert', 'afterUpdate', 'afterDelete', 'afterRestore'],
  priority: 100,
  runAs: 'system',
  description: 'What a leave year took over is moved on from the one before.',
  handler: async (ctx: HookContext) => {
    const api = ctx.api as HookApi | undefined;
    if (!api) return;
    const event = String(ctx.event);
    const input = (ctx.input ?? {}) as Record<string, unknown>;
    if (event === 'afterUpdate' && !('carried' in input)) return;
    const idOf = (ref: unknown): string => String((ref && typeof ref === 'object' ? (ref as { id?: unknown }).id : ref) ?? '');
    const day = (value: unknown): string => String(value).slice(0, 10);
    const B = api.object('hr_leave_balance');
    const previous = (ctx.previous ?? {}) as Record<string, unknown>;
    const id = idOf(previous.id) || idOf((ctx.result as { id?: unknown } | undefined)?.id) || idOf(input.id);
    const row = event === 'afterDelete' ? previous : await B.findOne({ where: { id }, fields: ['id', 'employee', 'leave_type'] });
    if (!row) return;
    const employee = idOf(row.employee);
    if (event === 'afterRestore') await B.update({ id, employee }, { where: { id } });

    const all = await B.find({ where: { employee, leave_type: idOf(row.leave_type) }, top: 1000 });
    const years = all.filter((b) => event !== 'afterDelete' || b.id !== id).sort((a, b) => day(a.starts_on).localeCompare(day(b.starts_on)));
    for (const [i, year] of years.entries()) {
      const moved = Number(years[i + 1]?.carried ?? 0);
      if (Number(year.moved_on ?? 0) !== moved) await B.update({ id: String(year.id), moved_on: moved }, { where: { id: String(year.id) } });
    }
  },
};

export default [leaveBalanceRules, leaveBalanceMoves];
