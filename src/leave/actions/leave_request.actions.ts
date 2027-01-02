// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { P } from '@objectstack/spec';
import type { Action } from '@objectstack/spec/ui';

/** Who sees a button. What it may do is the hook's to say (`../objects/leave_request.hook.ts`), for every way in. */
const HR = '"hr_specialist" in current_user.positions';
const MINE_OR_HR = `((has(record.owner_id) && record.owner_id == current_user.id) || ${HR})`;
const ADMIN = '("platform_admin" in current_user.positions || "org_owner" in current_user.positions || "org_admin" in current_user.positions)';
const when = (source: string) => ({ dialect: 'cel' as const, source });

export const SubmitLeaveRequestAction: Action = {
  name: 'submit_leave_request',
  label: 'Submit',
  icon: 'send',
  objectName: 'hr_leave_request',
  operation: 'update',
  patch: { status: 'submitted' },
  locations: ['record'],
  variant: 'primary',
  visible: when(`record.status == "draft" && ${MINE_OR_HR}`),
  successMessage: 'Sent for approval.',
  refreshAfter: true,
};

/** On Submitted it is for a request whose approval did not open; once one is open, the platform hides the button. */
export const ReopenLeaveRequestAction: Action = {
  name: 'reopen_leave_request',
  label: 'Back to Draft',
  icon: 'undo-2',
  objectName: 'hr_leave_request',
  operation: 'update',
  patch: { status: 'draft' },
  locations: ['record'],
  visible: when(`(record.status == "rejected" || record.status == "submitted") && ${MINE_OR_HR}`),
  refreshAfter: true,
};

export const CancelLeaveRequestAction: Action = {
  name: 'cancel_leave_request',
  label: 'Cancel Leave',
  icon: 'circle-x',
  objectName: 'hr_leave_request',
  operation: 'update',
  patch: { status: 'cancelled' },
  locations: ['record'],
  visible: when(`record.status == "approved" && (${MINE_OR_HR} || ${ADMIN})`),
  confirmText: 'Cancel this leave? Its days go back to the balance.',
  refreshAfter: true,
};

/** An earlier last day, or the same one to count the days again after a holiday was entered. Never a later one. */
export const EndLeaveEarlyAction: Action = {
  name: 'end_leave_early',
  label: 'End Early',
  icon: 'calendar-minus',
  objectName: 'hr_leave_request',
  type: 'script',
  locations: ['record'],
  visible: P`record.status == "approved" && ("hr_specialist" in current_user.positions || "platform_admin" in current_user.positions
    || "org_owner" in current_user.positions || "org_admin" in current_user.positions)`,
  refreshAfter: true,
  params: [
    { name: 'end_date', field: 'end_date', label: 'Last Day', type: 'date', required: true, defaultFromRow: true },
    { name: 'ends_midday', field: 'ends_midday', label: 'Ends at Midday', type: 'boolean', required: false, defaultFromRow: true },
  ],
  refusals: {
    FORBIDDEN: {
      message: 'Only HR ends a leave early.', status: 403,
      reasons: { own: { message: 'Another HR person or an administrator changes your own leave.' } },
    },
    CONFLICT: {
      message: 'Only an approved leave is ended early.', status: 409,
      reasons: { before: { message: 'The new last day is before the first day. Cancel the leave instead.' } },
    },
  },
  body: {
    language: 'js',
    capabilities: ['api.read', 'api.write'],
    timeoutMs: 10000,
    source: `
      const refuse = (code, reason) => Object.assign(new Error('end_leave_early: ' + (reason || code)), { code: code, reason: reason });
      const positions = (ctx.session && Array.isArray(ctx.session.positions)) ? ctx.session.positions : [];
      const admin = positions.some((p) => ['platform_admin', 'org_owner', 'org_admin'].includes(p));
      if (!positions.includes('hr_specialist') && !admin) throw refuse('FORBIDDEN');
      const R = ctx.api.object('hr_leave_request');
      const request = await R.findOne({ where: { id: String(ctx.recordId) } });
      if (!request || request.status !== 'approved') throw refuse('CONFLICT');
      if (!admin && String(request.owner_id || '') === String(ctx.session.userId)) throw refuse('FORBIDDEN', 'own');
      const day = String(input.end_date).trim().slice(0, 10);
      if (day < String(request.start_date).slice(0, 10)) throw refuse('CONFLICT', 'before');
      await R.update({ id: request.id, end_date: day, ends_midday: Boolean(input.ends_midday) }, { where: { id: request.id } });
      return { id: request.id };
    `,
  },
};
