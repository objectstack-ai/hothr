// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { Hook, HookContext } from '@objectstack/spec/data';

const requestRules: Hook = {
  name: 'leave_request_rules', object: 'hr_leave_request', events: ['beforeInsert', 'beforeUpdate', 'beforeDelete'], priority: 100, runAs: 'system',
  description: 'Who asks for whom, what may be sent, and who calls it off.',
  handler: async (ctx: HookContext) => {
    function refuse(message: string, code: string, status: number): Error { return Object.assign(new Error(message), { code, status, userMessage: message }); }
    const input = (ctx.input ?? {}) as Record<string, any>;
    let previous = (ctx.previous ?? {}) as Record<string, any>;
    const api = ctx.api as any;
    const idOf = (r: any): string => String((r && typeof r === 'object' ? r.id : r) ?? '');
    const d = (x: any): string => String(x ?? '').slice(0, 10);
    const me = String(ctx.user?.id ?? '');
    const person = Boolean(me) && !ctx.session?.isSystem;
    const hr = person && ((ctx.session?.positions ?? []) as string[]).includes('hr_specialist');
    const admin = person && ((ctx.session?.positions ?? []) as string[]).some((p) => ['platform_admin', 'org_owner', 'org_admin'].includes(p));
    const event = String(ctx.event);
    // The stored row is judged, held until the write is saved: `ctx.previous` was read before a write of the same moment was
    // saved. The employee always first, as whoever writes a balance or a document does. So nothing is changed beside a submit.
    const readBefore = String(previous.status ?? 'draft');
    if (previous.id) {
      await api.object('hr_employee').find({ where: { id: idOf(previous.employee) }, fields: ['id'], top: 1, lockRows: true });
      const [stored] = await api.object('hr_leave_request').find({ where: { id: String(previous.id) }, top: 1, lockRows: true });
      if (stored) previous = stored;
    }
    const was = String(previous.status ?? 'draft');
    if (event === 'beforeDelete') {
      if (person && was !== 'draft') throw refuse('Only a draft can be deleted. Cancel the leave instead.', 'RECORD_LOCKED', 409);
      return;
    }
    const status = String(input.status ?? was);
    let employeeId = idOf(input.employee) || idOf(previous.employee);
    if (!employeeId) {
      const own = await api.object('hr_employee').findOne({ where: { user: me }, fields: ['id'] });
      if (!own) throw refuse('There is no employee record of you yet. HR creates it.', 'CONFLICT', 409);
      employeeId = String(own.id);
      input.employee = employeeId;
    }
    if (previous.id && idOf(previous.employee) !== employeeId) throw refuse('The employee of a request never changes.', 'CONFLICT', 409);
    const sending = status === 'submitted' && was !== 'submitted';
    // Held, so that two requests of one person sent at once are judged one after the other, and a new one gets the owner of this moment.
    const [employee] = await api.object('hr_employee').find({ where: { id: employeeId }, fields: ['id', 'name', 'user', 'manager', 'hire_date', 'last_day'], top: 1, lockRows: true });
    if (person && idOf(employee.user) !== me && !hr && !(admin && input.status === 'cancelled' && Object.keys(input).every((f) => ['id', 'status', 'owner_id', 'updated_at', 'updated_by'].includes(f)))) throw refuse('Only HR enters leave for somebody else.', 'FORBIDDEN', 403);
    input.owner_id = employee.user ?? null;
    // Whoever writes Manager gets the one of this moment: two changes in a row may be followed in the other order.
    if (event === 'beforeInsert' || sending || 'manager' in input) input.manager = employee.manager ?? null;
    if (person && input.status === 'submitted' && was === 'submitted' && readBefore !== 'submitted') throw refuse('This request was sent already.', 'CONFLICT', 409);
    const changed = (f: string): boolean => f in input && (f.endsWith('_midday') ? Boolean(input[f]) !== Boolean(previous[f]) : f === 'leave_type' ? idOf(input[f]) !== idOf(previous[f]) : d(input[f]) !== d(previous[f]));
    if (previous.id && was !== 'draft' && ['leave_type', 'start_date', 'starts_midday', 'end_date', 'ends_midday'].some(changed) && (person || was !== 'approved')) throw refuse('Only a draft is changed. HR ends an approved leave early.', 'CONFLICT', 409);
    if (event === 'beforeInsert' || 'leave_type' in input || sending) {
      const type = await api.object('hr_leave_type').findOne({ where: { id: idOf(input.leave_type) || idOf(previous.leave_type) } });
      if (person && !type.active && (event === 'beforeInsert' || sending || idOf(input.leave_type) !== idOf(previous.leave_type))) throw refuse(`${type.name} is no longer used. Choose another leave type.`, 'CONFLICT', 409);
      input.employee_name = employee.name;
      input.count_by = type.count_by;
      input.takes_balance = type.uses_balance;
      input.name = `${employee.name} · ${type.name}`;
      if (type.count_by === 'calendar') { input.starts_midday = false; input.ends_midday = false; }
    }
    if (event === 'beforeInsert' && status !== 'draft') throw refuse('A request starts as a draft.', 'CONFLICT', 409);
    const mine = idOf(employee.user) === me;
    const today = new Date().toISOString().slice(0, 10);
    if (person && status !== was) {
      if (status === 'approved' || status === 'rejected') throw refuse('A leave request is decided by its approver, under Approvals on the home page.', 'FORBIDDEN', 403);
      // Nothing else: an approved leave never becomes a draft again.
      if (!['draft>submitted', 'rejected>draft', 'approved>cancelled'].includes(`${was}>${status}`)) throw refuse('This change of the status is not possible.', 'CONFLICT', 409);
      if (status === 'cancelled' && String(previous.start_date).slice(0, 10) <= today) {
        if (!hr && !admin) throw refuse('This leave has started. HR changes it.', 'FORBIDDEN', 403);
        if (mine && !admin) throw refuse('This leave has started, and it is your own. Another HR person or an administrator changes it.', 'FORBIDDEN', 403);
      }
    }
    if (status !== was && status === 'draft') input.approver = null;
    if (sending) {
      const day = (f: string): string => String(input[f] ?? previous[f]).slice(0, 10);
      if (employee.hire_date && day('start_date') < String(employee.hire_date).slice(0, 10)) throw refuse(`${employee.name} joined on ${String(employee.hire_date).slice(0, 10)}.`, 'CONFLICT', 409);
      if (employee.last_day && day('end_date') > String(employee.last_day).slice(0, 10)) throw refuse(`The last day of ${employee.name} is ${String(employee.last_day).slice(0, 10)}.`, 'CONFLICT', 409);
      input.submitted_by = me || null;
      input.approver = null;
    }
  },
};
/** After the write, in its transaction: the days are counted by then, and a refusal takes the write back. */
const requestFits: Hook = {
  name: 'leave_request_fits', object: 'hr_leave_request', events: ['afterInsert', 'afterUpdate'], priority: 100, runAs: 'system',
  description: 'A request that is sent overlaps no other and fits the balance.',
  handler: async (ctx: HookContext) => {
    function refuse(message: string, code: string, status: number): Error { return Object.assign(new Error(message), { code, status, userMessage: message }); }
    const input = (ctx.input ?? {}) as Record<string, any>;
    const previous = (ctx.previous ?? {}) as Record<string, any>;
    const api = ctx.api as any;
    const id = String(previous.id ?? (ctx.result as any)?.id ?? input.id);
    const sending = input.status === 'submitted' && previous.status !== 'submitted';
    // The days are counted while the request is written, sent or ended early, and then stand: a later change of the calendar moves no balance.
    const draft = !previous.id || ((previous.status ?? 'draft') === 'draft' && ['start_date', 'end_date', 'starts_midday', 'ends_midday', 'leave_type'].some((f) => f in input));
    const early = previous.status === 'approved' && 'end_date' in input;
    if (!sending && !draft && !early) return;
    const now = await api.object('hr_leave_request').findOne({ where: { id }, fields: ['id', 'counted'] });
    await api.object('hr_leave_request').update({ id, days: now.counted }, { where: { id } });
    if (!sending) return;
    const idOf = (r: any): string => String((r && typeof r === 'object' ? r.id : r) ?? '');
    const row = await api.object('hr_leave_request').findOne({ where: { id: previous.id } });
    const type = await api.object('hr_leave_type').findOne({ where: { id: idOf(row.leave_type) } });
    let balance: any = null;
    if (type.uses_balance) {
    const first = String(row.start_date).slice(0, 10); const last = String(row.end_date).slice(0, 10);
    const mine = await api.object('hr_leave_balance').find({ where: { employee: idOf(row.employee), leave_type: idOf(row.leave_type) }, top: 1000 });
    const d = (x: any): string => String(x).slice(0, 10);
    balance = mine.find((x: any) => d(x.starts_on) <= first && d(x.ends_on) >= last);
    if (!balance && mine.some((x: any) => d(x.starts_on) <= first && d(x.ends_on) >= first)) { const b = mine.find((x: any) => d(x.starts_on) <= first && d(x.ends_on) >= first); throw refuse(`Your leave year ends on ${d(b.ends_on)}. Ask for the days after it in a second request.`, 'CONFLICT', 409); }
    if (!balance) throw refuse(`No ${type.name} is granted for ${first} yet. HR does it.`, 'CONFLICT', 409);
    }
    if (row.days == null) throw refuse('The working calendar does not cover these days. An administrator enters it under Setup.', 'CONFLICT', 409);
    if (Number(row.days) <= 0) throw refuse('There is no working day in this request.', 'CONFLICT', 409);
    const key = (r: any): [string, string] => [String(r.start_date).slice(0, 10) + (r.starts_midday ? 'p' : 'a'), String(r.end_date).slice(0, 10) + (r.ends_midday ? 'a' : 'p')];
    const [from, to] = key(row);
    const others = (await api.object('hr_leave_request').find({ where: { employee: idOf(row.employee), status: { $in: ['submitted', 'approved'] } }, top: 1000 })).filter((o: any) => o.id !== row.id);
    for (const o of others) { const [f, t] = key(o); if (f <= to && from <= t) throw refuse(`This overlaps ${o.name}, ${f.slice(0, 10)} to ${t.slice(0, 10)}.`, 'CONFLICT', 409); }
    if (!balance) { await api.object('hr_leave_request').update({ id: row.id, balance: null }, { where: { id: row.id } }); return; }
    const d = (x: any): string => String(x).slice(0, 10);
    const used = others.filter((o: any) => idOf(o.balance) === String(balance.id)).reduce((s: number, o: any) => s + Number(o.days), 0);
    const left = Number(balance.granted ?? 0) + Number(balance.carried ?? 0) - Number(balance.moved_on ?? 0) - used;
    if (Number(row.days) > left) throw refuse(`This takes ${row.days} days of ${type.name}, and ${left} remain until ${d(balance.ends_on)}.`, 'CONFLICT', 409);
    await api.object('hr_leave_request').update({ id: row.id, balance: balance.id }, { where: { id: row.id } });
  },
};
const balanceRules: Hook = {
  name: 'leave_balance_rules', object: 'hr_leave_balance', events: ['beforeInsert', 'beforeUpdate', 'beforeDelete', 'beforeRestore'], priority: 100, runAs: 'system',
  description: 'Nobody writes their own balance, and it belongs to the user of the employee.',
  handler: async (ctx: HookContext) => {
    // A restore hands over the stored row as the input. It is judged like a new balance, and cannot be changed here.
    const restoring = String(ctx.event) === 'beforeRestore';
    const input = (restoring ? { ...((ctx.input as any)?.data ?? {}), ...(ctx.input as any) } : ctx.input ?? {}) as Record<string, any>;
    const previous = (restoring ? {} : ctx.previous ?? {}) as Record<string, any>;
    const api = ctx.api as any;
    const fresh = restoring || String(ctx.event) === 'beforeInsert';
    const idOf = (r: any): string => String((r && typeof r === 'object' ? r.id : r) ?? '');
    // Held on every event, in the same order as a request, so that the two are judged one after the other.
    const [employee] = await api.object('hr_employee').find({ where: { id: idOf(previous.employee) || idOf(input.employee) }, fields: ['id', 'name', 'user'], top: 1, lockRows: true });
    const me = String(ctx.user?.id ?? '');
    if (me && !ctx.session?.isSystem && idOf(employee.user) === me) throw Object.assign(new Error('Nobody changes their own balance. Another HR person or an administrator does it.'), { code: 'FORBIDDEN', status: 403, userMessage: 'Nobody changes their own balance. Another HR person or an administrator does it.' });
    const no = (m: string): Error => Object.assign(new Error(m), { code: 'CONFLICT', status: 409, userMessage: m });
    const d = (x: any): string => String(x).slice(0, 10);
    const leaveType = idOf(previous.leave_type) || idOf(input.leave_type);
    const who = idOf(previous.employee) || idOf(input.employee);
    const from = d(previous.starts_on ?? input.starts_on); const until = d(previous.ends_on ?? input.ends_on);
    if (previous.id && ((input.starts_on && d(input.starts_on) !== from) || (input.ends_on && d(input.ends_on) !== until) || (input.employee && idOf(input.employee) !== idOf(previous.employee)) || (input.leave_type && idOf(input.leave_type) !== idOf(previous.leave_type)))) throw no('Employee, leave type and dates of a balance never change. Delete it and enter another.');
    if (fresh || 'carried' in input) {
      const all = (await api.object('hr_leave_balance').find({ where: { employee: who, leave_type: leaveType }, top: 1000 })).filter((x: any) => x.id !== previous.id);
      if (fresh) {
        if (until < from) throw no('Until must be after From.');
        const over = all.find((x: any) => d(x.starts_on) <= until && d(x.ends_on) >= from);
        if (over) throw no(`There is a balance from ${d(over.starts_on)} until ${d(over.ends_on)} already.`);
      }
      if ('carried' in input && Number(input.carried ?? 0) > Number(previous.carried ?? 0)) {
        const before = all.filter((x: any) => d(x.ends_on) < from).sort((x: any, y: any) => d(y.ends_on).localeCompare(d(x.ends_on)))[0];
        if (before) {
          const used = (await api.object('hr_leave_request').find({ where: { balance: before.id, status: { $in: ['submitted', 'approved'] } }, fields: ['days'], top: 1000 })).reduce((t: number, r: any) => t + Number(r.days), 0);
          const left = Number(before.granted ?? 0) + Number(before.carried ?? 0) - used;
          if (Number(input.carried) > left) throw no(`${left} days remain until ${d(before.ends_on)}.`);
        }
      }
    }
    if (String(ctx.event) === 'beforeDelete' && (await api.object('hr_leave_request').findOne({ where: { balance: previous.id }, fields: ['id'] }))) throw no('Leave was asked for from this balance, so it stays.');
    if (restoring || String(ctx.event) === 'beforeDelete') return;
    const type = await api.object('hr_leave_type').findOne({ where: { id: idOf(previous.leave_type) || idOf(input.leave_type) }, fields: ['name'] });
    input.owner_id = employee.user ?? null;
    input.name = `${employee.name} · ${type.name} ${from.endsWith('-01-01') && until === `${from.slice(0, 4)}-12-31` ? from.slice(0, 4) : `${from} – ${until}`}`;
  },
};
const balanceMoves: Hook = {
  name: 'leave_balance_moves', object: 'hr_leave_balance', events: ['afterInsert', 'afterUpdate', 'afterDelete', 'afterRestore'], priority: 100, runAs: 'system',
  description: 'What a year took over is moved on from the year before.',
  handler: async (ctx: HookContext) => {
    const input = (ctx.input ?? {}) as Record<string, any>;
    const previous = (ctx.previous ?? {}) as Record<string, any>;
    const api = ctx.api as any;
    const idOf = (r: any): string => String((r && typeof r === 'object' ? r.id : r) ?? '');
    const B = api.object('hr_leave_balance');
    const gone = String(ctx.event) === 'afterDelete';
    if (String(ctx.event) === 'afterUpdate' && !('carried' in input)) return;
    if (String(ctx.event) === 'afterRestore') {
      // The row comes back with the owner it had; a write of Employee takes the one of today.
      const back = await B.findOne({ where: { id: String((ctx.result as any)?.id ?? input.id) }, fields: ['id', 'employee', 'leave_type'] });
      if (!back) return;
      await B.update({ id: back.id, employee: idOf(back.employee) }, { where: { id: back.id } });
      Object.assign(previous, back);
    }
    const key = { employee: idOf(previous.employee) || idOf(input.employee), leave_type: idOf(previous.leave_type) || idOf(input.leave_type) };
    const d = (x: any): string => String(x).slice(0, 10);
    const prior = (from: string, rows: any[]): any => rows.filter((x: any) => d(x.ends_on) < from).sort((x: any, y: any) => d(y.ends_on).localeCompare(d(x.ends_on)))[0];
    const all = await B.find({ where: key, top: 1000 });
    const id = String(previous.id ?? (ctx.result as any)?.id ?? input.id);
    const left = gone ? all.filter((x: any) => x.id !== id) : all;
    // Every balance has moved on what the next one took over, whichever of them came first.
    for (const x of left) {
      const after = left.filter((y: any) => prior(d(y.starts_on), left)?.id === x.id)[0];
      const moved = Number(after?.carried ?? 0);
      if (Number(x.moved_on ?? 0) !== moved) await B.update({ id: x.id, moved_on: moved }, { where: { id: x.id } });
    }
  },
};
const typeRules: Hook = {
  name: 'leave_type_rules', object: 'hr_leave_type', events: ['beforeUpdate'], priority: 100, runAs: 'system',
  description: 'How a type counts stands once a request of it was sent.',
  handler: async (ctx: HookContext) => {
    const input = (ctx.input ?? {}) as Record<string, any>;
    const previous = (ctx.previous ?? {}) as Record<string, any>;
    const other = ('uses_balance' in input && Boolean(input.uses_balance) !== Boolean(previous.uses_balance)) || ('count_by' in input && input.count_by !== previous.count_by);
    if (!other) return;
    const sent = await (ctx.api as any).object('hr_leave_request').findOne({ where: { leave_type: previous.id, status: { $ne: 'draft' } }, fields: ['id'] });
    const m = 'Leave of this type was asked for, so this stays. Switch the type off and make another.';
    if (sent) throw Object.assign(new Error(m), { code: 'CONFLICT', status: 409, userMessage: m });
  },
};
export const typeHooks = [typeRules];
const documentRules: Hook = {
  name: 'leave_document_rules', object: 'hr_leave_document', events: ['beforeInsert', 'beforeUpdate', 'beforeDelete'], priority: 100, runAs: 'system',
  description: 'The employee and HR add papers; once the leave was sent, only HR changes or removes one.',
  handler: async (ctx: HookContext) => {
    const input = (ctx.input ?? {}) as Record<string, any>;
    const previous = (ctx.previous ?? {}) as Record<string, any>;
    const idOf = (r: any): string => String((r && typeof r === 'object' ? r.id : r) ?? '');
    const no = (m: string): Error => Object.assign(new Error(m), { code: 'FORBIDDEN', status: 403, userMessage: m });
    const of = idOf(previous.leave_request) || idOf(input.leave_request);
    const known = await (ctx.api as any).object('hr_leave_request').findOne({ where: { id: of }, fields: ['employee'] });
    // Held, as in the rules of the request: nothing is removed beside a submit, and a new paper gets the owner of this moment.
    await (ctx.api as any).object('hr_employee').find({ where: { id: idOf(known?.employee) }, fields: ['id'], top: 1, lockRows: true });
    const r = await (ctx.api as any).object('hr_leave_request').findOne({ where: { id: idOf(previous.leave_request) || idOf(input.leave_request) }, fields: ['owner_id', 'status', 'employee'] });
    const person = Boolean(ctx.user?.id) && !ctx.session?.isSystem;
    const hr = ((ctx.session?.positions ?? []) as string[]).includes('hr_specialist');
    if (person && !hr && idOf(r?.owner_id) !== String(ctx.user!.id)) throw no('Only the employee and HR add papers to a leave.');
    if (person && !hr && previous.id && r.status !== 'draft') throw no('This leave was sent. HR removes a paper.');
    if (person && hr && idOf(r?.owner_id) === String(ctx.user!.id) && previous.id && r.status !== 'draft') throw no('Another HR person removes a paper of your own leave.');
    if (previous.id && input.leave_request && idOf(input.leave_request) !== idOf(previous.leave_request)) throw no('A paper stays with its leave.');
    if (String(ctx.event) !== 'beforeDelete') { input.owner_id = r.owner_id ?? null; input.employee = idOf(r.employee); }
  },
};
/** The platform restores a row with the owner it had; the employee may have another account by now. */
const comesBack = (name: string, object: string, field: string): Hook => ({
  name, object, events: ['afterRestore'], priority: 100, runAs: 'system',
  description: 'Hand a restored record to the user that the employee names now.',
  handler: (field === 'employee' ? async (ctx: HookContext) => {
    const O = (ctx.api as any).object('hr_leave_request'); const id = String((ctx.result as any)?.id ?? (ctx.input as any)?.id);
    const row = await O.findOne({ where: { id }, fields: ['id', 'employee'] });
    if (row) await O.update({ id, employee: String(row.employee?.id ?? row.employee) }, { where: { id } });
  } : async (ctx: HookContext) => {
    const O = (ctx.api as any).object('hr_leave_document'); const id = String((ctx.result as any)?.id ?? (ctx.input as any)?.id);
    const row = await O.findOne({ where: { id }, fields: ['id', 'leave_request'] });
    if (row) await O.update({ id, leave_request: String(row.leave_request?.id ?? row.leave_request) }, { where: { id } });
  }),
});
export const documentHooks = [documentRules, comesBack('leave_document_restored', 'hr_leave_document', 'leave_request')];
export const requestHooks = [requestRules, requestFits, comesBack('leave_request_restored', 'hr_leave_request', 'employee')];
export const balanceHooks = [balanceRules, balanceMoves];
