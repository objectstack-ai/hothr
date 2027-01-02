// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import { ORGANIZATION_ADMIN_GRANTS, P, cel } from '@objectstack/spec';
import { ADMIN_FULL_ACCESS } from '@objectstack/spec/identity';
import type * as Automation from '@objectstack/spec/automation';
import { EXPENSE_FINANCE_REVIEW_AMOUNT } from '../../base/_thresholds';
type Flow = Automation.Flow;
type FlowEdge = Flow['edges'][number];

/**
 * Expense report approval (REQ-0011,
 * hotcrm#2559; it replaces the per-expense approval hotcrm#2556 shipped).
 * Submitting a report opens an approval request for the submitter's manager
 * (`sys_user.manager_id` of the report's owner), who decides under
 * Approvals on the home page. A report totalling EXPENSE_FINANCE_REVIEW_AMOUNT or more
 * then goes to a Finance Manager as well, unless one of them took the first step
 * (*One decision per person*). Each expense on the report follows its status
 * (`../objects/expense_report.hook.ts`).
 *
 * ## Every report
 *
 * Every submitted report comes here. Until hotcrm#3214 a report on a project
 * went to the project's Project Manager instead, and this flow started only
 * on a report with no project; Project Delivery left the package with that
 * card, and so did the project branch.
 *
 * ## No manager
 *
 * A submitter with no manager on their user record (or whose manager is
 * themselves, since nobody approves their own) is approved by the Finance
 * Managers instead (`onEmptyApprovers: 'fallback'`); with nobody holding
 * that position either, an administrator. The first to decide at each tier
 * decides.
 *
 * ## One decision per person
 *
 * The finance step is left out when it would ask for what the first step gave
 * (#23, product owner, 2027-01-01). Judged by who decided the first step
 * (`actor_id` of its `approve`), never by who was asked, at the moment they did:
 *
 *   - **a Finance Manager**: a `sys_user_position` row in the request's
 *     organization, between its two dates, as the platform reads a position.
 *   - **an administrator, when nobody else is a Finance Manager**: the step would
 *     come back to the administrators. The report's owner does not count, being
 *     kept out of the step, nor does the decider. Somebody whose dates have
 *     passed does count: the platform still sends the step to them.
 *
 * An administrator is known by their permission sets, the ones the platform goes
 * by. ⛔ Not by a decider who differs from `approver`: a manager's out-of-office
 * delegate differs as well, and would close a large report alone. Whatever cannot
 * be told (no decider on record) leaves the finance step in.
 *
 * ## Who can open it
 *
 * The report and its expenses are `private` to the submitter. The flow
 * stamps the manager into the report's `approver` before the request opens;
 * `expense_report_approver_edit` shares the report to that field, and the
 * report's hook copies it onto each expense for `expense_approver_edit`.
 * When this step is reassigned, `./expense-approver-reassign.flow.ts` writes
 * the person it goes to into `approver` (hotcrm#2972). Finance reads every report and expense through its permission sets.
 *
 * ## The status is written here, not mirrored
 *
 * Approval nodes with `lockRecord` and `first_response`, `runAs: 'system'`,
 * a recall told apart from a rejection by the decision the resume lands as,
 * and the closing writes setting the status themselves, so a two-tier report
 * reaches a project's cost only once finance decides.
 *
 * ## Submitted only as a draft with expenses
 *
 * A report is created as a draft by Submit for Reimbursement and then
 * submitted; one created already Submitted is refused by the report's hook
 * (it has no expenses yet), so this flow has no insert twin.
 */

/**
 * Entry: a save that moves the report to Submitted. `previous.status` keeps
 * a write that does not change the status (a recall's restore, a re-save)
 * from opening a second request.
 */
export const EXPENSE_REPORT_SUBMITTED_NOW = P`has(record.status) && record.status == "submitted"
  && (!has(previous.status) || previous.status != "submitted")`;

const RECALLED = {
  approver_review: P`has(vars.approver_review) && has(vars.approver_review.decision) && vars.approver_review.decision == "recall"`,
  finance_review: P`has(vars.finance_review) && has(vars.finance_review.decision) && vars.finance_review.decision == "recall"`,
};
const NOT_RECALLED = {
  approver_review: P`!has(vars.approver_review) || !has(vars.approver_review.decision) || vars.approver_review.decision != "recall"`,
  finance_review: P`!has(vars.finance_review) || !has(vars.finance_review.decision) || vars.finance_review.decision != "recall"`,
};

const rejectEdges = (node: keyof typeof RECALLED, prefix: string): FlowEdge[] => [
  { id: `${prefix}_reject`, source: node, target: 'get_rejection', type: 'conditional', label: 'reject', condition: NOT_RECALLED[node] },
  { id: `${prefix}_recall`, source: node, target: 'back_to_draft', type: 'conditional', label: 'reject', condition: RECALLED[node] },
];

/** The step that rejected, and what was written there, for the submitter to read on the report. */
const REJECTED_STEP = cel`has(vars.finance_review) && has(vars.finance_review.requestId) ? vars.finance_review.requestId : vars.approver_review.requestId`;
const REASON = cel`has(vars.rejection) && vars.rejection != null && has(vars.rejection.comment) ? vars.rejection.comment : null`;

/** Whether the submitter has a manager on their user record. */
const HAS_MANAGER = P`has(vars.ownerRecord) && vars.ownerRecord != null
  && has(vars.ownerRecord.manager_id) && vars.ownerRecord.manager_id != null && vars.ownerRecord.manager_id != ""`;
const NO_MANAGER = P`!has(vars.ownerRecord) || vars.ownerRecord == null
  || !has(vars.ownerRecord.manager_id) || vars.ownerRecord.manager_id == null || vars.ownerRecord.manager_id == ""`;

/** Who took the first step, and where. */
const DECIDER = cel`vars.firstDecision.actor_id`;
const ORGANIZATION = cel`vars.firstDecision.organization_id`;
/** A position or permission set counts from Valid From up to Valid Until, each of them optional. */
const IN_FORCE = [
  { $or: [{ valid_from: null }, { valid_from: { $lte: cel`now()` } }] },
  { $or: [{ valid_until: null }, { valid_until: { $gt: cel`now()` } }] },
];

const DECIDER_KNOWN = P`has(vars.firstDecision) && vars.firstDecision != null
  && has(vars.firstDecision.actor_id) && vars.firstDecision.actor_id != null && vars.firstDecision.actor_id != ""
  && has(vars.firstDecision.organization_id) && vars.firstDecision.organization_id != null && vars.firstDecision.organization_id != ""`;
const DECIDER_UNKNOWN = P`!has(vars.firstDecision) || vars.firstDecision == null
  || !has(vars.firstDecision.actor_id) || vars.firstDecision.actor_id == null || vars.firstDecision.actor_id == ""
  || !has(vars.firstDecision.organization_id) || vars.firstDecision.organization_id == null || vars.firstDecision.organization_id == ""`;
const FINANCE_HAS_DECIDED = P`vars.deciderAsFinance != null || (vars.otherFinance == null && vars.deciderAsAdmin != null)`;
const FINANCE_STILL_DECIDES = P`vars.deciderAsFinance == null && (vars.otherFinance != null || vars.deciderAsAdmin == null)`;

export const ExpenseReportApprovalFlow: Flow = {
  name: 'expense_report_approval',
  label: 'Expense Report Approval',
  description: `When an expense report is submitted: the submitter's manager decides (the Finance Managers when there is none), and a report totalling ${EXPENSE_FINANCE_REVIEW_AMOUNT} or more then goes to a Finance Manager, unless a Finance Manager took the first decision already.`,
  type: 'record_change',
  status: 'active',
  // Elevated for the reasons `opportunity_approval` gives: the gate must
  // engage for a submission written by any writer, a user-less one included,
  // and the closing writes land on a record the approval node holds locked,
  // which only a platform write may. The decider is still attributed.
  runAs: 'system',
  variables: [],
  nodes: [
    {
      id: 'start',
      type: 'start',
      label: 'Start (report submitted)',
      config: { objectName: 'hr_expense_report', triggerType: 'record-after-update', condition: EXPENSE_REPORT_SUBMITTED_NOW },
    },
    {
      id: 'get_owner',
      type: 'get_record',
      label: 'Get Submitter',
      config: { objectName: 'sys_user', filter: { id: cel`record.owner_id` }, outputVariable: 'ownerRecord' },
    },
    // The branch is on the edges, where the engine reads it.
    { id: 'check_manager', type: 'decision', label: 'Has a Manager?' },
    {
      id: 'stamp_approver',
      type: 'update_record',
      label: 'Stamp the Manager as Approver',
      config: { objectName: 'hr_expense_report', filter: { id: cel`record.id` }, fields: { approver: cel`vars.ownerRecord.manager_id` } },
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
        approvers: [{ type: 'manager', value: 'owner_id' }],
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
      id: 'get_report',
      type: 'get_record',
      label: 'Get Report',
      config: { objectName: 'hr_expense_report', filter: { id: cel`record.id` }, outputVariable: 'reportRecord' },
    },
    { id: 'check_amount', type: 'decision', label: `Total ${EXPENSE_FINANCE_REVIEW_AMOUNT} or More?` },
    {
      id: 'get_first_decision',
      type: 'get_record',
      label: 'Get Who Decided',
      config: {
        objectName: 'sys_approval_action',
        filter: { request_id: cel`vars.approver_review.requestId`, action: 'approve' },
        fields: ['actor_id', 'organization_id'],
        outputVariable: 'firstDecision',
      },
    },
    { id: 'check_decider', type: 'decision', label: 'Decided by a Person?' },
    {
      id: 'get_decider_as_finance',
      type: 'get_record',
      label: 'Are They a Finance Manager?',
      config: {
        objectName: 'sys_user_position',
        filter: { user_id: DECIDER, position: 'hr_finance_manager', organization_id: ORGANIZATION, $and: IN_FORCE },
        outputVariable: 'deciderAsFinance',
      },
    },
    {
      id: 'get_other_finance',
      type: 'get_record',
      label: 'Find Another Finance Manager',
      config: {
        objectName: 'sys_user_position',
        filter: {
          position: 'hr_finance_manager', organization_id: ORGANIZATION,
          $and: [{ user_id: { $ne: DECIDER } }, { user_id: { $ne: cel`record.owner_id` } }],
        },
        outputVariable: 'otherFinance',
      },
    },
    {
      id: 'get_decider_as_admin',
      type: 'get_record',
      label: 'Are They an Administrator?',
      config: {
        objectName: 'sys_user_permission_set',
        filter: {
          user_id: DECIDER, permission_set: { $in: [ADMIN_FULL_ACCESS, ...ORGANIZATION_ADMIN_GRANTS] }, organization_id: ORGANIZATION, $and: IN_FORCE,
        },
        outputVariable: 'deciderAsAdmin',
      },
    },
    { id: 'check_finance', type: 'decision', label: 'Has Finance Decided?' },
    {
      id: 'finance_review',
      type: 'approval',
      label: 'Finance Manager Review',
      config: {
        // hotcrm#3040 ruling A: no restore of the prior values on reject or recall.
        // The restore would put Draft back first, and the state machine then
        // refuses the Rejected status this flow writes (key since spec 19.1).
        restorePriorValues: false,
        approvers: [{ type: 'position', value: 'hr_finance_manager' }],
        excludeSubmitter: true,
        // The owner too, whoever sent it: nobody approves their own.
        excludeUsersInFields: ['owner_id'],
        onEmptyApprovers: 'admin_rescue',
        behavior: 'first_response',
        lockRecord: true,
      },
    },
    {
      id: 'mark_approved', type: 'update_record', label: 'Mark Approved',
      config: { objectName: 'hr_expense_report', filter: { id: cel`record.id` }, fields: { status: 'approved' } },
    },
    {
      id: 'get_rejection', type: 'get_record', label: 'Get the Reason',
      config: {
        objectName: 'sys_approval_action',
        filter: { request_id: REJECTED_STEP, action: 'reject' },
        fields: ['comment'],
        outputVariable: 'rejection',
      },
    },
    {
      id: 'mark_rejected', type: 'update_record', label: 'Mark Rejected',
      config: { objectName: 'hr_expense_report', filter: { id: cel`record.id` }, fields: { status: 'rejected', rejection_reason: REASON } },
    },
    {
      id: 'back_to_draft', type: 'update_record', label: 'Back to Draft (recalled)',
      config: { objectName: 'hr_expense_report', filter: { id: cel`record.id` }, fields: { status: 'draft' } },
    },
    { id: 'end', type: 'end', label: 'End' },
  ],
  edges: [
    { id: 'e_start', source: 'start', target: 'get_owner', type: 'default' },
    { id: 'e_owner', source: 'get_owner', target: 'check_manager', type: 'default' },
    { id: 'e_has_manager', source: 'check_manager', target: 'stamp_approver', type: 'conditional', label: 'Has a manager', condition: HAS_MANAGER },
    { id: 'e_no_manager', source: 'check_manager', target: 'approver_review', type: 'conditional', label: 'No manager', condition: NO_MANAGER },
    { id: 'e_stamped', source: 'stamp_approver', target: 'approver_review', type: 'default' },
    { id: 'e_approve', source: 'approver_review', target: 'get_report', type: 'default', label: 'approve' },
    ...rejectEdges('approver_review', 'e_approver'),
    { id: 'e_get', source: 'get_report', target: 'check_amount', type: 'default' },
    // Re-read, not the trigger snapshot: the total the first approver saw is
    // the one locked since, and the two must partition every value.
    {
      id: 'e_large', source: 'check_amount', target: 'get_first_decision', type: 'conditional',
      label: `${EXPENSE_FINANCE_REVIEW_AMOUNT} or more`,
      condition: P`has(vars.reportRecord) && has(vars.reportRecord.total_amount) && vars.reportRecord.total_amount != null
        && vars.reportRecord.total_amount >= ${EXPENSE_FINANCE_REVIEW_AMOUNT}`,
    },
    {
      id: 'e_small', source: 'check_amount', target: 'mark_approved', type: 'conditional',
      label: `Under ${EXPENSE_FINANCE_REVIEW_AMOUNT}`,
      condition: P`!has(vars.reportRecord) || !has(vars.reportRecord.total_amount) || vars.reportRecord.total_amount == null
        || vars.reportRecord.total_amount < ${EXPENSE_FINANCE_REVIEW_AMOUNT}`,
    },
    { id: 'e_decision', source: 'get_first_decision', target: 'check_decider', type: 'default' },
    { id: 'e_decider_known', source: 'check_decider', target: 'get_decider_as_finance', type: 'conditional', label: 'A person', condition: DECIDER_KNOWN },
    { id: 'e_decider_unknown', source: 'check_decider', target: 'finance_review', type: 'conditional', label: 'Nobody on record', condition: DECIDER_UNKNOWN },
    { id: 'e_as_finance', source: 'get_decider_as_finance', target: 'get_other_finance', type: 'default' },
    { id: 'e_other_finance', source: 'get_other_finance', target: 'get_decider_as_admin', type: 'default' },
    { id: 'e_as_admin', source: 'get_decider_as_admin', target: 'check_finance', type: 'default' },
    { id: 'e_finance_decided', source: 'check_finance', target: 'mark_approved', type: 'conditional', label: 'Finance has decided', condition: FINANCE_HAS_DECIDED },
    { id: 'e_finance_decides', source: 'check_finance', target: 'finance_review', type: 'conditional', label: 'Finance still decides', condition: FINANCE_STILL_DECIDES },
    { id: 'e_finance_approve', source: 'finance_review', target: 'mark_approved', type: 'default', label: 'approve' },
    ...rejectEdges('finance_review', 'e_finance'),
    { id: 'e_approved_end', source: 'mark_approved', target: 'end', type: 'default' },
    { id: 'e_rejection', source: 'get_rejection', target: 'mark_rejected', type: 'default' },
    { id: 'e_rejected_end', source: 'mark_rejected', target: 'end', type: 'default' },
    { id: 'e_draft_end', source: 'back_to_draft', target: 'end', type: 'default' },
  ],
};
