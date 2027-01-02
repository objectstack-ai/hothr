// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { Hook, HookContext } from '@objectstack/spec/data';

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
const comesBack: Hook = {
  name: 'leave_document_restored', object: 'hr_leave_document', events: ['afterRestore'], priority: 100, runAs: 'system',
  description: 'Hand a restored record to the user that the employee names now.',
  handler: async (ctx: HookContext) => {
    const O = (ctx.api as any).object('hr_leave_document'); const id = String((ctx.result as any)?.id ?? (ctx.input as any)?.id);
    const row = await O.findOne({ where: { id }, fields: ['id', 'leave_request'] });
    if (row) await O.update({ id, leave_request: String(row.leave_request?.id ?? row.leave_request) }, { where: { id } });
  },
};

export default [documentRules, comesBack];
