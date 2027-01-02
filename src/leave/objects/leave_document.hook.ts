// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { Hook, HookContext } from '@objectstack/spec/data';
import type { HookApi } from '../../base/objects/_hook-api';

/**
 * The employee and HR add papers to a leave. Once it was sent, only HR changes or removes one,
 * and not of their own leave (docs/phases/04/design.md). The employee is held first, as in
 * `./leave_request.hook.ts`: nothing is removed beside a submit, and a new paper gets the owner of this moment.
 */
const leaveDocumentRules: Hook = {
  name: 'leave_document_rules',
  object: 'hr_leave_document',
  events: ['beforeInsert', 'beforeUpdate', 'beforeDelete'],
  priority: 100,
  runAs: 'system',
  refusals: {
    FORBIDDEN: {
      message: 'Only the employee and HR add papers to a leave.',
      status: 403,
      reasons: {
        others: { message: 'Only the employee and HR add papers to a leave.' },
        sent: { message: 'This leave was sent. HR changes or removes a paper.' },
        sent_own: { message: 'This is your own leave, and it was sent. Another HR person changes or removes a paper.' },
      },
    },
    CONFLICT: { message: 'A paper stays with its leave.', status: 409 },
  },
  description: 'The employee and HR add papers; once the leave was sent, only HR changes or removes one.',
  handler: async (ctx: HookContext) => {
    function refuse(message: string, code: string, status: number, reason?: string): Error {
      return Object.assign(new Error(message), { code, status, userMessage: message, reason });
    }
    const api = ctx.api as HookApi | undefined;
    if (!api) return;
    const input = (ctx.input ?? {}) as Record<string, unknown>;
    const previous = (ctx.previous ?? {}) as Record<string, unknown>;
    const idOf = (ref: unknown): string => String((ref && typeof ref === 'object' ? (ref as { id?: unknown }).id : ref) ?? '');
    const R = api.object('hr_leave_request');
    const where = { id: idOf(previous.leave_request) || idOf(input.leave_request) };
    const known = await R.findOne({ where, fields: ['id', 'employee'] });
    if (!known) return;
    const held = { where: { id: idOf(known.employee) }, fields: ['id'], top: 1, lockRows: true };
    await api.object('hr_employee').find(held);
    const request = await R.findOne({ where, fields: ['id', 'owner_id', 'status', 'employee'] });
    if (!request) return;

    if (ctx.user?.id && !ctx.session?.isSystem) {
      const hr = ((ctx.session?.positions ?? []) as string[]).includes('hr_specialist');
      const mine = idOf(request.owner_id) === String(ctx.user.id);
      if (!hr && !mine) throw refuse('Only the employee and HR add papers to a leave.', 'FORBIDDEN', 403, 'others');
      if (previous.id && request.status !== 'draft') {
        if (!hr) throw refuse('This leave was sent. HR changes or removes a paper.', 'FORBIDDEN', 403, 'sent');
        if (mine) throw refuse('This is your own leave, and it was sent. Another HR person changes or removes a paper.', 'FORBIDDEN', 403, 'sent_own');
      }
    }
    if (String(ctx.event) === 'beforeDelete') return;
    if (previous.id && 'leave_request' in input && idOf(input.leave_request) !== idOf(previous.leave_request)) throw refuse('A paper stays with its leave.', 'CONFLICT', 409);
    input.owner_id = request.owner_id ?? null;
    input.employee = idOf(request.employee);
  },
};

/** The platform restores a row with the owner it had; the employee may have another account by now. */
const leaveDocumentRestored: Hook = {
  name: 'leave_document_restored',
  object: 'hr_leave_document',
  events: ['afterRestore'],
  priority: 100,
  runAs: 'system',
  description: 'Hand a restored paper to the user that the employee\'s Account names now.',
  handler: async (ctx: HookContext) => {
    const api = ctx.api as HookApi | undefined;
    const id = (ctx.result as { id?: unknown } | undefined)?.id ?? (ctx.input as { id?: unknown } | undefined)?.id;
    if (!api || !id) return;
    const row = await api.object('hr_leave_document').findOne({ where: { id: String(id) }, fields: ['id', 'leave_request'] });
    if (row) await api.object('hr_leave_document').update({ id: String(id), leave_request: row.leave_request }, { where: { id: String(id) } });
  },
};

export default [leaveDocumentRules, leaveDocumentRestored];
