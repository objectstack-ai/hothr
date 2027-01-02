// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { Hook, HookContext } from '@objectstack/spec/data';
import type { HookApi } from '../../base/objects/_hook-api';

/**
 * Who asks for whom, what may be sent, and who calls it off (docs/phases/04/design.md, *States*).
 *
 * - **The stored request is judged, held until the write is saved**, and the employee is held before it, as by
 *   whoever writes a balance or a document. `ctx.previous` was read before a write of the same moment was
 *   saved: two days could be sent and changed to ten.
 * - **A person moves the status only as the table of the design says.** The decision is the approval's.
 * - **A submitted request goes back to Draft** by recalling it, or when nobody is asked to approve it: no
 *   approval is pending, and neither the request nor an approval has changed for five minutes, as on an
 *   expense report (#38). `../flows/leave-not-asked.flow.ts` makes the same move by itself.
 * - An approved leave only gets shorter, with End Early.
 * - The day on which a leave starts is that of the company's time zone.
 */
const leaveRequestRules: Hook = {
  name: 'leave_request_rules',
  object: 'hr_leave_request',
  events: ['beforeInsert', 'beforeUpdate', 'beforeDelete'],
  priority: 100,
  runAs: 'system',
  refusals: {
    FORBIDDEN: {
      message: 'Only HR enters leave for somebody else.',
      status: 403,
      reasons: {
        others: { message: 'Only HR enters leave for somebody else.' },
        decide: { message: 'A leave request is decided by its approver, under Approvals on the home page.' },
        assistant: { message: 'An assistant does not send leave for approval. The person who asks sends it with Submit, on the page of the request.' },
        assistant_cancel: { message: 'An assistant does not cancel leave. A person does, with Cancel Leave, on the page of the request.' },
        started: { message: 'This leave has started. HR changes it.' },
        started_own: { message: 'This leave has started, and it is your own. Another HR person or an administrator changes it.' },
      },
    },
    RECORD_LOCKED: { message: 'Only a draft can be deleted. Cancel the leave instead.', status: 409 },
    CONFLICT: {
      message: 'This leave request cannot be saved.',
      status: 409,
      params: ['type', 'employee', 'day'],
      reasons: {
        no_record: { message: 'There is no employee record of you yet. HR creates it.' },
        employee_fixed: { message: 'The employee of a request never changes.' },
        born_draft: { message: 'A request starts as a draft.' },
        sent_already: { message: 'This request was sent already.' },
        only_draft: { message: 'Only a draft is changed. HR ends an approved leave early.' },
        longer: { message: 'End Early never makes a leave longer. For further days, ask for another leave.' },
        under_way: { message: 'This request was just sent or decided, so it was not moved back to Draft. Open it again in five minutes.' },
        status: { message: 'This change of the status is not possible.' },
        inactive: { message: '{{type}} is no longer used. Choose another leave type.' },
        joined: { message: '{{employee}} joined on {{day}}. Leave cannot begin before that.' },
        last_day: { message: 'The last day of {{employee}} is {{day}}. Leave cannot end after that.' },
      },
    },
  },
  description: 'Who asks for whom, what may be sent, and who calls it off.',
  handler: async (ctx: HookContext) => {
    // The refusal envelope, repeated in every handler that refuses: a lowered body
    // has no module scope.
    function refuse(message: string, code: string, status: number, reason?: string, params: Record<string, string> = {}): Error {
      return Object.assign(new Error(message), { code, status, userMessage: message, reason, params });
    }
    const conflict = (reason: string, message: string, params: Record<string, string> = {}): Error => refuse(message, 'CONFLICT', 409, reason, params);
    const forbidden = (reason: string, message: string): Error => refuse(message, 'FORBIDDEN', 403, reason);
    const api = ctx.api as HookApi | undefined;
    if (!api) return;
    const input = (ctx.input ?? {}) as Record<string, unknown>;
    let previous = (ctx.previous ?? {}) as Record<string, unknown>;
    const idOf = (ref: unknown): string => String((ref && typeof ref === 'object' ? (ref as { id?: unknown }).id : ref) ?? '');
    // The platform trims a date after this hook, so it is trimmed here before it is compared.
    const day = (value: unknown): string => String(value ?? '').trim().slice(0, 10);
    const me = String(ctx.user?.id ?? '');
    const person = Boolean(me) && !ctx.session?.isSystem;
    const positions = (ctx.session?.positions ?? []) as string[];
    const hr = person && positions.includes('hr_specialist');
    const admin = person && positions.some((p) => ['platform_admin', 'org_owner', 'org_admin'].includes(p));
    const fresh = String(ctx.event) === 'beforeInsert';
    const R = api.object('hr_leave_request');

    const readBefore = String(previous.status ?? 'draft');
    if (!fresh) {
      const held = { where: { id: idOf(previous.employee) }, fields: ['id'], top: 1, lockRows: true };
      await api.object('hr_employee').find(held);
      const request = { where: { id: String(previous.id) }, top: 1, lockRows: true };
      const [stored] = await R.find(request);
      if (stored) previous = stored;
    }
    const was = String(previous.status ?? 'draft');
    if (String(ctx.event) === 'beforeDelete') {
      if (person && was !== 'draft') throw refuse('Only a draft can be deleted. Cancel the leave instead.', 'RECORD_LOCKED', 409);
      return;
    }
    const status = String(input.status ?? was);

    let employeeId = idOf(input.employee) || idOf(previous.employee);
    if (!employeeId) {
      const own = me ? await api.object('hr_employee').findOne({ where: { user: me }, fields: ['id'] }) : null;
      if (!own) throw conflict('no_record', 'There is no employee record of you yet. HR creates it.');
      employeeId = String(own.id);
      input.employee = employeeId;
    }
    if (!fresh && (idOf(previous.employee) !== employeeId || ('employee' in input && !input.employee))) throw conflict('employee_fixed', 'The employee of a request never changes.');
    // Held, so that two requests of one person sent at once are judged one after the other, and a new one gets the owner of this moment.
    const held = { where: { id: employeeId }, fields: ['id', 'name', 'user', 'manager', 'hire_date', 'last_day'], top: 1, lockRows: true };
    const [employee] = await api.object('hr_employee').find(held);
    if (!employee) return;
    const mine = idOf(employee.user) === me;
    const cancels = admin && input.status === 'cancelled' && Object.keys(input).every((f) => ['id', 'status', 'owner_id', 'updated_at', 'updated_by'].includes(f));
    if (person && !mine && !hr && !cancels) throw forbidden('others', 'Only HR enters leave for somebody else.');

    const sending = status === 'submitted' && was !== 'submitted';
    input.owner_id = employee.user ?? null;
    // Whoever writes Manager gets the one of this moment: two changes in a row may be followed in the other order.
    if (fresh || sending || 'manager' in input) input.manager = employee.manager ?? null;
    if (fresh && status !== 'draft') throw conflict('born_draft', 'A request starts as a draft.');
    if (person && input.status === 'submitted' && was === 'submitted' && readBefore !== 'submitted') throw conflict('sent_already', 'This request was sent already.');

    // The days are counted from what this write holds, so a date is written as it is judged, without a time or an offset.
    for (const f of ['start_date', 'end_date']) {
      if (/^\d{4}-\d{2}-\d{2}/.test(day(input[f]))) input[f] = day(input[f]);
    }
    // Calendar days have no halves.
    if (was === 'approved' && previous.count_by === 'calendar' && 'ends_midday' in input) input.ends_midday = false;
    const changed = (f: string): boolean => {
      if (!(f in input)) return false;
      if (f.endsWith('_midday')) return Boolean(input[f]) !== Boolean(previous[f]);
      if (f.endsWith('_date')) return day(input[f]) !== day(previous[f]);
      return f === 'leave_type' ? idOf(input[f]) !== idOf(previous[f]) : String(input[f] ?? '') !== String(previous[f] ?? '');
    };
    if (!fresh && was !== 'draft') {
      const touched = ['leave_type', 'start_date', 'starts_midday', 'end_date', 'ends_midday', 'reason'].filter(changed);
      const early = was === 'approved' && !person && touched.every((f) => f.startsWith('end'));
      if (touched.length && !early) throw conflict('only_draft', 'Only a draft is changed. HR ends an approved leave early.');
      // Judged by what is stored: two people may end it in the same moment.
      const end = (date: unknown, midday: unknown): string => day(date) + (midday ? 'a' : 'p');
      if (touched.length && end(input.end_date ?? previous.end_date, 'ends_midday' in input ? input.ends_midday : previous.ends_midday) > end(previous.end_date, previous.ends_midday)) {
        throw conflict('longer', 'End Early never makes a leave longer. For further days, ask for another leave.');
      }
    }

    if (fresh || 'leave_type' in input || sending) {
      // Held while it is sent: how the type counts does not change meanwhile (`./leave_type.hook.ts`).
      const kind = { where: { id: idOf(input.leave_type) || idOf(previous.leave_type) }, top: 1, lockRows: sending };
      const [type] = await api.object('hr_leave_type').find(kind);
      // The platform says that the field is empty, or that there is no such type.
      if (!type) return;
      if (person && !type.active && (fresh || sending || changed('leave_type'))) {
        throw conflict('inactive', `${type.name} is no longer used. Choose another leave type.`, { type: String(type.name) });
      }
      input.employee_name = employee.name;
      input.count_by = type.count_by;
      input.takes_balance = type.uses_balance;
      input.name = `${employee.name} · ${type.name}`;
      if (type.count_by === 'calendar') { input.starts_midday = false; input.ends_midday = false; }
    }

    if (person && status !== was) {
      if (status === 'approved' || status === 'rejected') throw forbidden('decide', 'A leave request is decided by its approver, under Approvals on the home page.');
      // Nothing else: an approved leave never becomes a draft again.
      if (!['draft>submitted', 'submitted>draft', 'rejected>draft', 'approved>cancelled'].includes(`${was}>${status}`)) {
        throw conflict('status', 'This change of the status is not possible.');
      }
      // As on a travel request: what the person confirmed runs as the person, and not as the assistant.
      if (ctx.session?.principalKind === 'agent') {
        if (status === 'submitted') throw forbidden('assistant', 'An assistant does not send leave for approval. The person who asks sends it with Submit, on the page of the request.');
        if (status === 'cancelled') throw forbidden('assistant_cancel', 'An assistant does not cancel leave. A person does, with Cancel Leave, on the page of the request.');
      }
      if (was === 'submitted') {
        const since = new Date(Date.now() - 5 * 60 * 1000);
        const asked = new Date(String(previous.updated_at)) >= since || (await api.object('sys_approval_request').findOne({
          where: { object_name: 'hr_leave_request', record_id: String(previous.id), $or: [{ status: 'pending' }, { updated_at: { $gte: since.toISOString() } }] },
          fields: ['id'],
        }));
        if (asked) throw conflict('under_way', 'This request was just sent or decided, so it was not moved back to Draft. Open it again in five minutes.');
      }
      if (status === 'cancelled') {
        const now = await R.findOne({ where: { id: String(previous.id) }, fields: ['id', 'company_today'] });
        if (day(previous.start_date) <= day(now?.company_today)) {
          if (!hr && !admin) throw forbidden('started', 'This leave has started. HR changes it.');
          if (mine && !admin) throw forbidden('started_own', 'This leave has started, and it is your own. Another HR person or an administrator changes it.');
        }
      }
    }
    if (status !== was && (status === 'draft' || sending)) input.approver = null;
    if (sending) {
      const first = day(input.start_date ?? previous.start_date);
      const last = day(input.end_date ?? previous.end_date);
      const at = { employee: String(employee.name) };
      if (employee.hire_date && first < day(employee.hire_date)) {
        throw conflict('joined', `${employee.name} joined on ${day(employee.hire_date)}. Leave cannot begin before that.`, { ...at, day: day(employee.hire_date) });
      }
      if (employee.last_day && last > day(employee.last_day)) {
        throw conflict('last_day', `The last day of ${employee.name} is ${day(employee.last_day)}. Leave cannot end after that.`, { ...at, day: day(employee.last_day) });
      }
      input.submitted_by = me || null;
      input.rejection_reason = null;
    }
  },
};

/**
 * After the write, in its transaction: the platform has counted the days by then, and a refusal takes the
 * write back. The days are counted while the request is a draft, sent or ended early, and then stand: a
 * later change of the calendar moves no balance.
 */
const leaveRequestFits: Hook = {
  name: 'leave_request_fits',
  object: 'hr_leave_request',
  events: ['afterInsert', 'afterUpdate'],
  priority: 100,
  runAs: 'system',
  refusals: {
    CONFLICT: {
      message: 'This leave request cannot be sent.',
      status: 409,
      params: ['day', 'type', 'name', 'from', 'until', 'days', 'left'],
      reasons: {
        year_ends: { message: 'The leave year ends on {{day}}. Ask for the days after it in a second request.' },
        not_granted: { message: 'No {{type}} is granted for {{day}} yet. HR does it.' },
        no_calendar: { message: 'There is no working calendar for these days yet. An administrator enters it under Setup.' },
        calendar_ends: { message: 'The working calendar goes up to {{day}}. An administrator enters the days after it under Setup.' },
        no_days: { message: 'There is no working day in this request.' },
        nothing_left: { message: 'No day of this leave would be left. Cancel the leave instead.' },
        overlap: { message: 'This overlaps {{name}}, {{from}} to {{until}}.' },
        too_many: { message: 'Not enough days of {{type}}: this takes {{days}}, and {{left}} remain until {{until}}.' },
      },
    },
  },
  description: 'A request that is sent overlaps no other and fits the balance.',
  handler: async (ctx: HookContext) => {
    const conflict = (reason: string, message: string, params: Record<string, string> = {}): Error =>
      Object.assign(new Error(message), { code: 'CONFLICT', status: 409, userMessage: message, reason, params });
    const api = ctx.api as HookApi | undefined;
    if (!api) return;
    const input = (ctx.input ?? {}) as Record<string, unknown>;
    const previous = (ctx.previous ?? {}) as Record<string, unknown>;
    const idOf = (ref: unknown): string => String((ref && typeof ref === 'object' ? (ref as { id?: unknown }).id : ref) ?? '');
    const day = (value: unknown): string => String(value).slice(0, 10);
    const R = api.object('hr_leave_request');
    const id = idOf(previous.id) || idOf((ctx.result as { id?: unknown } | undefined)?.id) || idOf(input.id);
    const was = previous.id ? String(previous.status ?? 'draft') : 'new';
    const sending = input.status === 'submitted' && was !== 'submitted';
    const draft = was === 'new' || (was === 'draft' && ['start_date', 'end_date', 'starts_midday', 'ends_midday', 'leave_type'].some((f) => f in input));
    // End Early writes as the platform. What a person writes on an approved leave never counts its days again.
    const early = was === 'approved' && 'end_date' in input && (!ctx.user?.id || Boolean(ctx.session?.isSystem));
    if (!sending && !draft && !early) return;

    const row = await R.findOne({ where: { id } });
    if (!row) return;
    const counted = (await R.findOne({ where: { id }, fields: ['id', 'counted'] }))?.counted ?? null;
    const first = day(row.start_date);
    const last = day(row.end_date);
    const uncovered = async (): Promise<Error> => {
      const calendar = await api.object('sys_work_calendar').findOne({ where: { is_default: true }, fields: ['id', 'maintained_through'] });
      const through = calendar?.maintained_through ? day(calendar.maintained_through) : '';
      return through && through < last
        ? conflict('calendar_ends', `The working calendar goes up to ${through}. An administrator enters the days after it under Setup.`, { day: through })
        : conflict('no_calendar', 'There is no working calendar for these days yet. An administrator enters it under Setup.');
    };
    if (!sending) {
      if (!early) {
        await R.update({ id, days: counted }, { where: { id } });
        return;
      }
      if (counted === null) throw await uncovered();
      if (Number(counted) <= 0) throw conflict('nothing_left', 'No day of this leave would be left. Cancel the leave instead.');
      const same = last === day(previous.end_date) && Boolean(row.ends_midday) === Boolean(previous.ends_midday) && Number(counted) === Number(previous.days);
      // The notice waits for `ended_as`, so there is one, and it has the new days.
      if (!same) await R.update({ id, days: counted, ended_as: `${last}${row.ends_midday ? ' midday' : ''}, ${counted}` }, { where: { id } });
      return;
    }

    const type = await api.object('hr_leave_type').findOne({ where: { id: idOf(row.leave_type) } });
    const typeName = String(type?.name);
    const B = { where: { employee: idOf(row.employee), leave_type: idOf(row.leave_type) }, top: 1000 };
    const years = type?.uses_balance ? await api.object('hr_leave_balance').find(B) : [];
    const balance = years.find((b) => day(b.starts_on) <= first && day(b.ends_on) >= last);
    if (type?.uses_balance && !balance) {
      const begins = years.find((b) => day(b.starts_on) <= first && day(b.ends_on) >= first);
      throw begins
        ? conflict('year_ends', `The leave year ends on ${day(begins.ends_on)}. Ask for the days after it in a second request.`, { day: day(begins.ends_on) })
        : conflict('not_granted', `No ${typeName} is granted for ${first} yet. HR does it.`, { type: typeName, day: first });
    }
    if (counted === null) throw await uncovered();
    const days = Number(counted);
    if (days <= 0) throw conflict('no_days', 'There is no working day in this request.');

    const sent = await R.find({ where: { employee: idOf(row.employee), status: { $in: ['submitted', 'approved'] } }, top: 10000 });
    const others = sent.filter((o) => o.id !== row.id);
    const begin = (r: Record<string, unknown>): string => day(r.start_date) + (r.starts_midday ? 'p' : 'a');
    const end = (r: Record<string, unknown>): string => day(r.end_date) + (r.ends_midday ? 'a' : 'p');
    const over = others.find((o) => begin(o) <= end(row) && begin(row) <= end(o));
    if (over) {
      const at = { name: String(over.name), from: day(over.start_date), until: day(over.end_date) };
      throw conflict('overlap', `This overlaps ${at.name}, ${at.from} to ${at.until}.`, at);
    }
    if (balance) {
      const used = others.filter((o) => idOf(o.balance) === String(balance.id)).reduce((sum, o) => sum + Number(o.days), 0);
      const left = Math.round((Number(balance.granted ?? 0) + Number(balance.carried ?? 0) - Number(balance.moved_on ?? 0) - used) * 100) / 100;
      if (days > left) {
        const at = { days: String(days), type: typeName, left: String(left), until: day(balance.ends_on) };
        throw conflict('too_many', `Not enough days of ${at.type}: this takes ${at.days}, and ${at.left} remain until ${at.until}.`, at);
      }
    }
    // A request that was changed to a type without a balance lets go of the one it had.
    await R.update({ id, days, balance: balance ? balance.id : null }, { where: { id } });
  },
};

/** The platform restores a row with the owner it had; the employee may have another account by now. */
const leaveRequestRestored: Hook = {
  name: 'leave_request_restored',
  object: 'hr_leave_request',
  events: ['afterRestore'],
  priority: 100,
  runAs: 'system',
  description: 'Hand a restored request to the user that the employee\'s Account names now.',
  handler: async (ctx: HookContext) => {
    const api = ctx.api as HookApi | undefined;
    const id = (ctx.result as { id?: unknown } | undefined)?.id ?? (ctx.input as { id?: unknown } | undefined)?.id;
    if (!api || !id) return;
    const row = await api.object('hr_leave_request').findOne({ where: { id: String(id) }, fields: ['id', 'employee'] });
    if (row) await api.object('hr_leave_request').update({ id: String(id), employee: row.employee, manager: null }, { where: { id: String(id) } });
  },
};

export default [leaveRequestRules, leaveRequestFits, leaveRequestRestored];
