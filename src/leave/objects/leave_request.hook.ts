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
    const left = Math.round((Number(balance.granted ?? 0) + Number(balance.carried ?? 0) - Number(balance.moved_on ?? 0) - used) * 100) / 100;
    if (Number(row.days) > left) throw refuse(`This takes ${row.days} days of ${type.name}, and ${left} remain until ${d(balance.ends_on)}.`, 'CONFLICT', 409);
    await api.object('hr_leave_request').update({ id: row.id, balance: balance.id }, { where: { id: row.id } });
  },
};
/** The platform restores a row with the owner it had; the employee may have another account by now. */
const comesBack: Hook = {
  name: 'leave_request_restored', object: 'hr_leave_request', events: ['afterRestore'], priority: 100, runAs: 'system',
  description: 'Hand a restored record to the user that the employee names now.',
  handler: async (ctx: HookContext) => {
    const O = (ctx.api as any).object('hr_leave_request'); const id = String((ctx.result as any)?.id ?? (ctx.input as any)?.id);
    const row = await O.findOne({ where: { id }, fields: ['id', 'employee'] });
    if (row) await O.update({ id, employee: String(row.employee?.id ?? row.employee) }, { where: { id } });
  },
};

export default [requestRules, requestFits, comesBack];
