// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import { P, cel } from '@objectstack/spec';
import type * as Automation from '@objectstack/spec/automation';
type Flow = Automation.Flow;

/**
 * Travel request approval (REQ-0011, hotcrm#2578, F3a).
 *
 * Setting a travel request to Submitted opens an approval request for the
 * traveler's manager (`sys_user.manager_id` of the request's owner), who
 * decides under Approvals on the home page. Shaped as the expense's manager path
 * (`./expense-report-approval.flow.ts`, the report's) is, which carries the notes: the manager
 * stamped into `approver` first, the approval node with `lockRecord` and
 * `first_response`, `runAs: 'system'`, a recall told apart from a rejection
 * by the decision the resume lands as, and the closing writes setting the
 * status themselves. A reassign of the step writes the new approver back to
 * `approver` (`./expense-approver-reassign.flow.ts`, hotcrm#2972).
 *
 * ## One tier
 *
 * ⛔ No finance tier: the money check stays on the expense report, where an
 * amount above the line goes to finance. A request is a yes or no on a plan.
 *
 * ## No manager
 *
 * A traveler with no manager on their user record (or whose manager is
 * themselves, since nobody approves their own, or is switched off) is approved by
 * the Finance Managers instead (`onEmptyApprovers: 'fallback'`), as an expense is.
 *
 * ## Every request
 *
 * This flow starts on every submitted request. Until hotcrm#3214 a request
 * on a project went to that project's Project Manager instead (hotcrm#2581);
 * Project Delivery left the package with that card, and so did the branch.
 *
 * ## Born submitted
 *
 * The flow binds `record-after-write`, so a request created already Submitted
 * (an agent filing and sending in one save) opens its request on the insert
 * run. On that run `previous` is null, so the `previous.status` term reads
 * true and the entry is the status alone.
 */

/**
 * Entry: a save that moves the request to Submitted, or creates it Submitted.
 * `previous.status` keeps a write that does not change the status (a recall's
 * restore, a re-save) from opening a second request; the insert run's null
 * `previous` reads as a submission.
 */
export const EXPENSE_REQUEST_SUBMITTED_NOW = P`has(record.status) && record.status == "submitted"
  && (!has(previous.status) || previous.status != "submitted")`;

const RECALLED = P`has(vars.approver_review) && has(vars.approver_review.decision) && vars.approver_review.decision == "recall"`;
const NOT_RECALLED = P`!has(vars.approver_review) || !has(vars.approver_review.decision) || vars.approver_review.decision != "recall"`;

/** Whether the traveler's manager was found and can decide: an account that is not switched off. */
const HAS_MANAGER = P`has(vars.managerRecord) && vars.managerRecord != null && has(vars.managerRecord.id) && vars.managerRecord.id != null
  && (!has(vars.managerRecord.banned) || vars.managerRecord.banned != true)`;
const NO_MANAGER = P`!has(vars.managerRecord) || vars.managerRecord == null || !has(vars.managerRecord.id) || vars.managerRecord.id == null
  || (has(vars.managerRecord.banned) && vars.managerRecord.banned == true)`;

/** What the approver wrote when rejecting, for the traveler to read on the request. */
const REASON = cel`has(vars.rejection) && vars.rejection != null && has(vars.rejection.comment) ? vars.rejection.comment : null`;

export const ExpenseRequestApprovalFlow: Flow = {
  name: 'expense_request_approval',
  label: 'Travel Request Approval',
  description: 'When a travel request is submitted: the traveler\'s manager approves or rejects it (the Finance Managers when there is none). One tier only.',
  type: 'record_change',
  status: 'active',
  // Elevated for the reasons `expense_report_approval` gives: the gate must engage
  // for a submission written by any writer, a user-less one included, and the
  // closing writes land on a record the approval node holds locked, which
  // only a platform write may. The decider is still attributed.
  runAs: 'system',
  variables: [],
  nodes: [
    {
      id: 'start',
      type: 'start',
      label: 'Start (travel request submitted)',
      config: {
        objectName: 'hr_expense_request',
        triggerType: 'record-after-write',
        condition: EXPENSE_REQUEST_SUBMITTED_NOW,
      },
    },
    {
      id: 'get_owner',
      type: 'get_record',
      label: 'Get Traveler',
      config: { objectName: 'sys_user', filter: { id: cel`coalesce(record.owner_id, "none")` }, outputVariable: 'ownerRecord' },
    },
    {
      // A filter on no value fails the run, so nobody is asked for by an id nobody has.
      id: 'get_manager',
      type: 'get_record',
      label: 'Get the Manager',
      config: { objectName: 'sys_user', filter: { id: cel`coalesce(has(vars.ownerRecord) && vars.ownerRecord != null && has(vars.ownerRecord.manager_id) ? vars.ownerRecord.manager_id : null, "none")` }, outputVariable: 'managerRecord' },
    },
    // The branch is on the edges, where the engine reads it.
    { id: 'check_manager', type: 'decision', label: 'Has a Manager?' },
    {
      id: 'stamp_approver',
      type: 'update_record',
      label: 'Stamp the Manager as Approver',
      config: { objectName: 'hr_expense_request', filter: { id: cel`record.id` }, fields: { approver: cel`vars.managerRecord.id` } },
    },
    {
      id: 'approver_review',
      type: 'approval',
      label: 'Manager Review',
      config: {
        // hotcrm#3040 ruling A: no restore of the prior values on reject or recall.
        // The restore would put Draft back first, and the state machine then
        // refuses the Rejected status this flow writes (key since spec 19.1).
        restorePriorValues: false,
        // Stamped above, and empty when there is no manager to ask.
        approvers: [{ type: 'field', value: 'approver' }],
        excludeSubmitter: true,
        // The owner too, whoever sent it: nobody approves their own.
        excludeUsersInFields: ['owner_id'],
        onEmptyApprovers: 'fallback',
        fallbackApprovers: [{ type: 'position', value: 'hr_finance_manager' }],
        behavior: 'first_response',
        lockRecord: true,
      },
    },
    {
      id: 'mark_approved', type: 'update_record', label: 'Mark Approved',
      config: { objectName: 'hr_expense_request', filter: { id: cel`record.id` }, fields: { status: 'approved' } },
    },
    {
      id: 'get_rejection', type: 'get_record', label: 'Get the Reason',
      config: {
        objectName: 'sys_approval_action',
        filter: { request_id: cel`vars.approver_review.requestId`, action: 'reject' },
        fields: ['comment'],
        outputVariable: 'rejection',
      },
    },
    {
      id: 'mark_rejected', type: 'update_record', label: 'Mark Rejected',
      config: { objectName: 'hr_expense_request', filter: { id: cel`record.id` }, fields: { status: 'rejected', rejection_reason: REASON } },
    },
    {
      id: 'back_to_draft', type: 'update_record', label: 'Back to Draft (recalled)',
      config: { objectName: 'hr_expense_request', filter: { id: cel`record.id` }, fields: { status: 'draft' } },
    },
    { id: 'end', type: 'end', label: 'End' },
  ],
  edges: [
    { id: 'e_start', source: 'start', target: 'get_owner', type: 'default' },
    { id: 'e_owner', source: 'get_owner', target: 'get_manager', type: 'default' },
    { id: 'e_manager', source: 'get_manager', target: 'check_manager', type: 'default' },
    { id: 'e_has_manager', source: 'check_manager', target: 'stamp_approver', type: 'conditional', label: 'Has a manager', condition: HAS_MANAGER },
    { id: 'e_no_manager', source: 'check_manager', target: 'approver_review', type: 'conditional', label: 'No manager', condition: NO_MANAGER },
    { id: 'e_stamped', source: 'stamp_approver', target: 'approver_review', type: 'default' },
    { id: 'e_approve', source: 'approver_review', target: 'mark_approved', type: 'default', label: 'approve' },
    { id: 'e_approver_reject', source: 'approver_review', target: 'get_rejection', type: 'conditional', label: 'reject', condition: NOT_RECALLED },
    { id: 'e_approver_recall', source: 'approver_review', target: 'back_to_draft', type: 'conditional', label: 'reject', condition: RECALLED },
    { id: 'e_approved_end', source: 'mark_approved', target: 'end', type: 'default' },
    { id: 'e_rejection', source: 'get_rejection', target: 'mark_rejected', type: 'default' },
    { id: 'e_rejected_end', source: 'mark_rejected', target: 'end', type: 'default' },
    { id: 'e_draft_end', source: 'back_to_draft', target: 'end', type: 'default' },
  ],
};
