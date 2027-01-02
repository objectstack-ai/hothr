// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { P, cel } from '@objectstack/spec';
import type * as Automation from '@objectstack/spec/automation';

/**
 * Who approves a leave (docs/phases/04/design.md, *Who approves*): the manager, in one step.
 *
 * - Of somebody with an account, the manager on their user; of a worker without one, the manager on the employee record.
 * - When that manager is the one who sent it, because HR entered leave for a worker of their own: the manager of the sender.
 * - When there is none, or their account is switched off: the HR people, without the person and the sender. When
 *   nobody of them is left, the platform asks the administrators.
 *
 * Whose leave it is can change while it waits: HR fills in the account of a worker. So the employee is read again
 * after an approval, and one that was given by the person whose leave it is by then does not count: the request goes
 * back to Draft, and whoever sent it is told.
 *
 * The manager is stamped into `approver` before the approval opens, because the approver reads the request by it
 * (`../../base/security/permission-sets.ts`). `./leave-approver-reassign.flow.ts` keeps it right.
 */
const HAS_MANAGER = P`has(vars.managerRecord) && vars.managerRecord != null && has(vars.managerRecord.id) && vars.managerRecord.id != null
  && (!has(vars.managerRecord.banned) || vars.managerRecord.banned != true)`;
const NO_MANAGER = P`!has(vars.managerRecord) || vars.managerRecord == null || !has(vars.managerRecord.id) || vars.managerRecord.id == null
  || (has(vars.managerRecord.banned) && vars.managerRecord.banned == true)`;
const RECALLED = P`has(vars.approver_review) && has(vars.approver_review.decision) && vars.approver_review.decision == "recall"`;
const NOT_RECALLED = P`!has(vars.approver_review) || !has(vars.approver_review.decision) || vars.approver_review.decision != "recall"`;
const THEIRS = P`has(vars.employee) && vars.employee != null && has(vars.employee.user) && vars.employee.user != null
  && has(vars.approval) && vars.approval != null && has(vars.approval.actor_id) && vars.approval.actor_id == vars.employee.user`;
const MANAGES = P`(has(vars.report) && vars.report != null && has(vars.report.id)) || (has(vars.worker) && vars.worker != null && has(vars.worker.id))`;
const MANAGES_NOBODY = P`(!has(vars.report) || vars.report == null || !has(vars.report.id)) && (!has(vars.worker) || vars.worker == null || !has(vars.worker.id))`;

/** A filter on no value fails the run, so nobody is asked for by an id nobody has. */
const MANAGER = cel`coalesce(
  (vars.employee.user != null ? (has(vars.ownerRecord) && vars.ownerRecord != null ? vars.ownerRecord.manager_id : null) : vars.employee.manager) != record.submitted_by
    ? (vars.employee.user != null ? vars.ownerRecord.manager_id : vars.employee.manager)
    : vars.sender.manager_id,
  "none")`;

/** What the approver wrote when rejecting, for the employee to read on the request. */
const REASON = cel`has(vars.rejection) && vars.rejection != null && has(vars.rejection.comment) ? vars.rejection.comment : null`;

const REQUEST = { objectName: 'hr_leave_request', filter: { id: cel`record.id` } };

export const LeaveRequestApprovalFlow: Automation.Flow = {
  name: 'leave_request_approval',
  label: 'Leave Request Approval',
  description: 'When a leave request is sent: the manager approves or rejects it, and HR when there is none. One step only.',
  type: 'record_change',
  status: 'active',
  // The closing writes land on a record that its approval holds locked, which only a platform write may. The decider is still named.
  runAs: 'system',
  variables: [],
  nodes: [
    { id: 'start', type: 'start', label: 'Start (request sent)', config: { objectName: 'hr_leave_request', triggerType: 'record-after-update', condition: P`record.status == "submitted" && previous.status != "submitted"` } },
    { id: 'get_employee', type: 'get_record', label: 'Get the Employee', config: { objectName: 'hr_employee', filter: { id: cel`record.employee` }, outputVariable: 'employee' } },
    { id: 'get_user', type: 'get_record', label: 'Get Their User', config: { objectName: 'sys_user', filter: { id: cel`coalesce(vars.employee.user, "none")` }, outputVariable: 'ownerRecord' } },
    { id: 'get_sender', type: 'get_record', label: 'Get the Sender', config: { objectName: 'sys_user', filter: { id: cel`coalesce(record.submitted_by, "none")` }, outputVariable: 'sender' } },
    { id: 'get_manager', type: 'get_record', label: 'Get the Manager', config: { objectName: 'sys_user', filter: { id: MANAGER }, outputVariable: 'managerRecord' } },
    { id: 'check_manager', type: 'decision', label: 'Has a Manager?' },
    { id: 'stamp', type: 'update_record', label: 'Stamp the Approver', config: { ...REQUEST, fields: { approver: cel`vars.managerRecord.id` } } },
    {
      id: 'approver_review', type: 'approval', label: 'Manager Review',
      config: {
        // The restore would put Draft back first, as in the approval of a travel request.
        restorePriorValues: false,
        approvers: [{ type: 'field', value: 'approver' }],
        // Nobody approves what they sent, and nobody their own, whoever sent it.
        excludeSubmitter: true,
        excludeUsersInFields: ['owner_id'],
        onEmptyApprovers: 'fallback',
        fallbackApprovers: [{ type: 'position', value: 'hr_specialist' }],
        behavior: 'first_response',
        lockRecord: true,
      },
    },
    { id: 'get_approval', type: 'get_record', label: 'Who Approved', config: { objectName: 'sys_approval_action', filter: { request_id: cel`vars.approver_review.requestId`, action: 'approve' }, fields: ['actor_id'], outputVariable: 'approval' } },
    { id: 'get_employee_now', type: 'get_record', label: 'Whose Leave It Is Now', config: { objectName: 'hr_employee', filter: { id: cel`record.employee` }, outputVariable: 'employee' } },
    { id: 'check_own', type: 'decision', label: 'Their Own by Now?' },
    { id: 'not_counted', type: 'update_record', label: 'Back to Draft (approved by the employee)', config: { ...REQUEST, fields: { status: 'draft' } } },
    {
      id: 'tell_sender', type: 'notify', label: 'Tell Who Sent It',
      config: {
        recipients: [cel`record.submitted_by`], template: 'hr_leave_back_to_draft', sourceObject: 'hr_leave_request', sourceId: cel`record.id`,
        templateData: { employee: cel`record.employee_name`, from: cel`record.start_date`, until: cel`record.end_date` },
      },
    },
    { id: 'mark_approved', type: 'update_record', label: 'Mark Approved', config: { ...REQUEST, fields: { status: 'approved' } } },
    {
      id: 'get_rejection', type: 'get_record', label: 'Get the Reason',
      config: { objectName: 'sys_approval_action', filter: { request_id: cel`vars.approver_review.requestId`, action: 'reject' }, fields: ['comment'], outputVariable: 'rejection' },
    },
    { id: 'mark_rejected', type: 'update_record', label: 'Mark Rejected', config: { ...REQUEST, fields: { status: 'rejected', rejection_reason: REASON } } },
    { id: 'back_to_draft', type: 'update_record', label: 'Back to Draft (recalled)', config: { ...REQUEST, fields: { status: 'draft' } } },
    { id: 'get_reports', type: 'get_record', label: 'Does Anybody Report to Them?', config: { objectName: 'sys_user', filter: { manager_id: cel`coalesce(vars.employee.user, "none")` }, outputVariable: 'report' } },
    // Workers without an account have their manager on the employee record.
    { id: 'get_workers', type: 'get_record', label: 'Or a Worker Without an Account?', config: { objectName: 'hr_employee', filter: { manager: cel`coalesce(vars.employee.user, "none")`, status: 'active' }, outputVariable: 'worker' } },
    { id: 'check_reports', type: 'decision', label: 'A Manager?' },
    {
      // Only the manager can name who decides while they are away.
      id: 'remind', type: 'notify', label: 'Ask Them to Name a Substitute',
      config: { recipients: [cel`vars.employee.user`], template: 'hr_leave_name_substitute', sourceObject: 'hr_leave_request', sourceId: cel`record.id`, templateData: { from: cel`record.start_date`, until: cel`record.end_date` } },
    },
    { id: 'end', type: 'end', label: 'End' },
  ],
  edges: [
    { id: 'e_start', source: 'start', target: 'get_employee', type: 'default' },
    { id: 'e_employee', source: 'get_employee', target: 'get_user', type: 'default' },
    { id: 'e_user', source: 'get_user', target: 'get_sender', type: 'default' },
    { id: 'e_sender', source: 'get_sender', target: 'get_manager', type: 'default' },
    { id: 'e_manager', source: 'get_manager', target: 'check_manager', type: 'default' },
    { id: 'e_has_manager', source: 'check_manager', target: 'stamp', type: 'conditional', label: 'Has a manager', condition: HAS_MANAGER },
    { id: 'e_no_manager', source: 'check_manager', target: 'approver_review', type: 'conditional', label: 'No manager', condition: NO_MANAGER },
    { id: 'e_stamped', source: 'stamp', target: 'approver_review', type: 'default' },
    { id: 'e_approve', source: 'approver_review', target: 'get_approval', type: 'default', label: 'approve' },
    { id: 'e_approval', source: 'get_approval', target: 'get_employee_now', type: 'default' },
    { id: 'e_employee_now', source: 'get_employee_now', target: 'check_own', type: 'default' },
    { id: 'e_own', source: 'check_own', target: 'not_counted', type: 'conditional', label: 'Their own', condition: THEIRS },
    { id: 'e_not_own', source: 'check_own', target: 'mark_approved', type: 'default', isDefault: true, label: 'Of somebody else' },
    { id: 'e_not_counted', source: 'not_counted', target: 'tell_sender', type: 'default' },
    { id: 'e_told', source: 'tell_sender', target: 'end', type: 'default' },
    { id: 'e_reject', source: 'approver_review', target: 'get_rejection', type: 'conditional', label: 'reject', condition: NOT_RECALLED },
    { id: 'e_recall', source: 'approver_review', target: 'back_to_draft', type: 'conditional', label: 'reject', condition: RECALLED },
    { id: 'e_rejection', source: 'get_rejection', target: 'mark_rejected', type: 'default' },
    { id: 'e_approved', source: 'mark_approved', target: 'get_reports', type: 'default' },
    { id: 'e_reports', source: 'get_reports', target: 'get_workers', type: 'default' },
    { id: 'e_workers', source: 'get_workers', target: 'check_reports', type: 'default' },
    { id: 'e_manages', source: 'check_reports', target: 'remind', type: 'conditional', label: 'Manages somebody', condition: MANAGES },
    { id: 'e_manages_nobody', source: 'check_reports', target: 'end', type: 'conditional', label: 'Manages nobody', condition: MANAGES_NOBODY },
    { id: 'e_reminded', source: 'remind', target: 'end', type: 'default' },
    { id: 'e_rejected_end', source: 'mark_rejected', target: 'end', type: 'default' },
    { id: 'e_draft_end', source: 'back_to_draft', target: 'end', type: 'default' },
  ],
};
