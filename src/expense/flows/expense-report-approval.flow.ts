// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { ORGANIZATION_ADMIN_GRANTS, P, cel } from '@objectstack/spec';
import { ADMIN_FULL_ACCESS } from '@objectstack/spec/identity';
import type * as Automation from '@objectstack/spec/automation';
import { EXPENSE_FINANCE_REVIEW_AMOUNT } from '../../base/_thresholds';
type Flow = Automation.Flow;
type FlowEdge = Flow['edges'][number];
type FlowNode = Flow['nodes'][number];

/**
 * Expense report approval (REQ-0011,
 * hotcrm#2559; it replaces the per-expense approval hotcrm#2556 shipped).
 * Submitting a report opens an approval request for the submitter's manager
 * (`sys_user.manager_id` of the report's owner), who decides under
 * Approvals on the home page. A report totalling the company's amount or more
 * (*The amount*) then goes to a Finance Manager as well, unless one of them took the first step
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
 * ## A report for a worker without an account
 *
 * (`filed_for`, docs/phases/03/design.md.) The manager on the worker's employee
 * record decides, unless that is who filed it: then the filer's own manager does.
 * Neither the filer nor the worker decides. The worker has no account when the
 * report is sent, and may get one while it waits. So after each step the worker's
 * user is read again and written into `filed_for_user`, which each finance
 * step leaves out, and an approval the worker gave does not count: finance is asked again.
 *
 * PLATFORM-GAP objectstack-ai/objectstack#48248: the platform tells the filer "Your Expense Report
 * <worker> … was approved". The flow could tell them itself (`outcomeNotice`), but only for every
 * report, and the platform then makes up for no notice that fails.
 *
 * ## No manager
 *
 * A submitter with no manager on their user record (or whose manager is
 * themselves, since nobody approves their own, or is switched off) is approved by
 * the Finance Managers instead (`onEmptyApprovers: 'fallback'`); with nobody holding
 * that position either, an administrator. The first to decide at each tier
 * decides.
 *
 * ## The amount
 *
 * An administrator sets it (`../../base/objects/setting.object.ts`, #86). The
 * report carries the one it was sent with, which its hook wrote, and that one is
 * compared: a change while the report waits does not touch it. A report sent before
 * there was a setting carries none, and EXPENSE_FINANCE_REVIEW_AMOUNT holds. No total
 * counts as 0, so that with an amount of 0 every report goes to finance.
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
 *     come back to the administrators. The report's owner and the worker it is for do
 *     not count, being kept out of the step, nor does the decider. Somebody whose dates have
 *     passed does count: the platform still sends the step to them.
 *
 * **Nobody gives both approvals.** Whoever decided first is kept on the report
 * (`first_approver`) and left out of the finance step, whatever they hold or
 * held; with nobody else holding the position, an administrator decides.
 * ⛔ Not by naming the people in an `expression` approver instead of the
 * position: each is then replaced by their out-of-office delegate, who may be
 * the one that decided first.
 *
 * An administrator is known by their permission sets, the ones the platform goes
 * by. ⛔ Not by a decider who differs from `approver`: a manager's out-of-office
 * delegate differs as well, and would close a large report alone. Whatever cannot
 * be told (no decider on record) leaves the finance step in.
 *
 * An approval the worker gave never gets this far: it goes to finance whatever
 * the total (above).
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

/** The report's total against the amount it was sent with (*The amount*). */
const FINANCE_DECIDES_TOO = `has(vars.reportRecord) && vars.reportRecord != null
  && (has(vars.reportRecord.total_amount) && vars.reportRecord.total_amount != null ? vars.reportRecord.total_amount : 0)
    >= (has(vars.reportRecord.finance_review_amount) && vars.reportRecord.finance_review_amount != null ? vars.reportRecord.finance_review_amount : ${EXPENSE_FINANCE_REVIEW_AMOUNT})`;

const FOR_A_WORKER = P`has(record.filed_for) && record.filed_for != null && record.filed_for != ""`;
const THEIR_OWN = P`!has(record.filed_for) || record.filed_for == null || record.filed_for == ""`;

/** Whether a manager was found who can decide: an account that is not switched off. */
const HAS_MANAGER = P`has(vars.managerRecord) && vars.managerRecord != null && has(vars.managerRecord.id) && vars.managerRecord.id != null
  && (!has(vars.managerRecord.banned) || vars.managerRecord.banned != true)`;
const NO_MANAGER = P`!has(vars.managerRecord) || vars.managerRecord == null || !has(vars.managerRecord.id) || vars.managerRecord.id == null
  || (has(vars.managerRecord.banned) && vars.managerRecord.banned == true)`;

/**
 * What follows an approval of a report for a worker: who the worker's user is now,
 * and whether it was they who approved. `counts` is where the report goes on,
 * `again` the finance step: after an approval there, the same step opens once more,
 * and what follows it is judged again, however often that happens.
 */
const unlessByTheWorker = (step: 'approver_review' | 'finance_review', prefix: string, after: string, counts: string, again: string): { nodes: FlowNode[]; edges: FlowEdge[] } => {
  const worker = `${prefix}_worker`;
  const decision = `${prefix}_decision`;
  const byThem = (found: string): string => `has(vars.${worker}) && vars.${worker} != null && has(vars.${worker}.user) && vars.${worker}.user != null
    && has(vars.${decision}) && vars.${decision} != null && has(vars.${decision}.actor_id) && ${found}`;
  return {
    nodes: [
      { id: `${prefix}_for_worker`, type: 'decision', label: 'For a Worker?' },
      {
        id: `${prefix}_get_worker`, type: 'get_record', label: 'Get the Worker',
        config: { objectName: 'hr_employee', filter: { id: cel`record.filed_for` }, outputVariable: worker },
      },
      {
        id: `${prefix}_stamp_account`, type: 'update_record', label: 'Stamp the Worker\'s Account',
        config: { objectName: 'hr_expense_report', filter: { id: cel`record.id` }, fields: { filed_for_user: { dialect: 'cel', source: `vars.${worker}.user` } } },
      },
      {
        id: `${prefix}_get_decision`, type: 'get_record', label: 'Get Who Approved',
        config: {
          objectName: 'sys_approval_action',
          filter: { request_id: { dialect: 'cel', source: `vars.${step}.requestId` }, action: 'approve' },
          outputVariable: decision,
        },
      },
      { id: `${prefix}_by_worker`, type: 'decision', label: 'Approved by the Worker?' },
    ],
    edges: [
      { id: `e_${prefix}_approved`, source: after, target: `${prefix}_for_worker`, type: 'default', ...(after === step ? { label: 'approve' } : {}) },
      { id: `e_${prefix}_own`, source: `${prefix}_for_worker`, target: counts, type: 'conditional', label: 'Their own', condition: THEIR_OWN },
      { id: `e_${prefix}_worker`, source: `${prefix}_for_worker`, target: `${prefix}_get_worker`, type: 'conditional', label: 'For a worker', condition: FOR_A_WORKER },
      { id: `e_${prefix}_account`, source: `${prefix}_get_worker`, target: `${prefix}_stamp_account`, type: 'default' },
      { id: `e_${prefix}_who`, source: `${prefix}_stamp_account`, target: `${prefix}_get_decision`, type: 'default' },
      { id: `e_${prefix}_judge`, source: `${prefix}_get_decision`, target: `${prefix}_by_worker`, type: 'default' },
      {
        id: `e_${prefix}_by_worker`, source: `${prefix}_by_worker`, target: again, type: again === step ? 'back' : 'conditional', label: 'The worker',
        condition: { dialect: 'cel', source: byThem(`vars.${decision}.actor_id == vars.${worker}.user`) },
      },
      {
        id: `e_${prefix}_by_other`, source: `${prefix}_by_worker`, target: counts, type: 'conditional', label: 'Somebody else',
        condition: { dialect: 'cel', source: `!(${byThem(`vars.${decision}.actor_id == vars.${worker}.user`)})` },
      },
    ],
  };
};
const afterFirst = unlessByTheWorker('approver_review', 'first', 'get_report', 'check_amount', 'finance_review');
const afterFinance = unlessByTheWorker('finance_review', 'finance', 'finance_review', 'mark_approved', 'finance_review');

const FINANCE_REVIEW: FlowNode = {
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
    // The owner and the worker too, whoever sent it: nobody approves their own.
    // Nor whoever decided first: two approvals come from two people.
    excludeUsersInFields: ['owner_id', 'filed_for_user', 'first_approver'],
    onEmptyApprovers: 'admin_rescue',
    behavior: 'first_response',
    lockRecord: true,
  },
};

/** The step that rejected, and what was written there, for the submitter to read on the report. */
const REJECTED_STEP = cel`has(vars.finance_review) && has(vars.finance_review.requestId) ? vars.finance_review.requestId : vars.approver_review.requestId`;
const REASON = cel`has(vars.rejection) && vars.rejection != null && has(vars.rejection.comment) ? vars.rejection.comment : null`;

/** Who took the first step, and where. */
const DECIDER = cel`vars.firstDecision.actor_id`;
const ORGANIZATION = cel`vars.firstDecision.organization_id`;
/** The worker's user once the first step is taken, read just before. "none" is nobody: an empty value fails the run. */
const WORKERS_USER = cel`has(vars.first_worker) && vars.first_worker != null && has(vars.first_worker.user) && vars.first_worker.user != null ? vars.first_worker.user : "none"`;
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
  description: `When an expense report is submitted: the submitter's manager decides, or the manager of the worker it is filed for (the Finance Managers when there is none), and a report totalling the amount the company set or more then goes to a Finance Manager, unless a Finance Manager took the first decision already.`,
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
      config: { objectName: 'sys_user', filter: { id: cel`coalesce(record.owner_id, "none")` }, outputVariable: 'ownerRecord' },
    },
    // The branches are on the edges, where the engine reads them.
    { id: 'for_worker', type: 'decision', label: 'For a Worker?' },
    {
      id: 'get_worker',
      type: 'get_record',
      label: 'Get the Worker',
      config: { objectName: 'hr_employee', filter: { id: cel`record.filed_for` }, outputVariable: 'workerRecord' },
    },
    {
      // Of a worker, the manager on the record, or the filer's when that is the filer.
      // A filter on no value fails the run, so nobody is asked for by an id nobody has.
      id: 'get_manager',
      type: 'get_record',
      label: 'Get the Manager',
      config: {
        objectName: 'sys_user',
        filter: { id: cel`coalesce(has(vars.workerRecord) && vars.workerRecord != null && vars.workerRecord.manager != record.owner_id ? vars.workerRecord.manager : (has(vars.ownerRecord) && vars.ownerRecord != null && has(vars.ownerRecord.manager_id) ? vars.ownerRecord.manager_id : null), "none")` },
        outputVariable: 'managerRecord',
      },
    },
    { id: 'check_manager', type: 'decision', label: 'Has a Manager?' },
    {
      id: 'stamp_approver',
      type: 'update_record',
      label: 'Stamp the Manager as Approver',
      config: { objectName: 'hr_expense_report', filter: { id: cel`record.id` }, fields: { approver: cel`vars.managerRecord.id` } },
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
        // The owner too, whoever sent it: nobody approves their own. The worker of a
        // report filed for one has no account yet, or it could not be sent; what they
        // approve once they have one does not count (`unlessByTheWorker`).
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
    { id: 'check_amount', type: 'decision', label: 'Does Finance Decide Too?' },
    ...afterFirst.nodes,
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
          $and: [{ user_id: { $ne: DECIDER } }, { user_id: { $ne: cel`coalesce(record.owner_id, "none")` } }, { user_id: { $ne: WORKERS_USER } }],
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
      id: 'stamp_first_approver', type: 'update_record', label: 'Keep Who Decided First',
      config: { objectName: 'hr_expense_report', filter: { id: cel`record.id` }, fields: { first_approver: DECIDER } },
    },
    FINANCE_REVIEW,
    ...afterFinance.nodes,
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
    { id: 'e_owner', source: 'get_owner', target: 'for_worker', type: 'default' },
    { id: 'e_own', source: 'for_worker', target: 'get_manager', type: 'conditional', label: 'Their own', condition: THEIR_OWN },
    { id: 'e_for_worker', source: 'for_worker', target: 'get_worker', type: 'conditional', label: 'For a worker', condition: FOR_A_WORKER },
    { id: 'e_worker', source: 'get_worker', target: 'get_manager', type: 'default' },
    { id: 'e_manager', source: 'get_manager', target: 'check_manager', type: 'default' },
    { id: 'e_has_manager', source: 'check_manager', target: 'stamp_approver', type: 'conditional', label: 'Has a manager', condition: HAS_MANAGER },
    { id: 'e_no_manager', source: 'check_manager', target: 'approver_review', type: 'conditional', label: 'No manager', condition: NO_MANAGER },
    { id: 'e_stamped', source: 'stamp_approver', target: 'approver_review', type: 'default' },
    { id: 'e_approve', source: 'approver_review', target: 'get_report', type: 'default', label: 'approve' },
    ...rejectEdges('approver_review', 'e_approver'),
    ...afterFirst.edges,
    // Re-read, not the trigger snapshot: the total the first approver saw is
    // the one locked since, and the two must partition every value.
    { id: 'e_large', source: 'check_amount', target: 'get_first_decision', type: 'conditional', label: 'Finance decides too', condition: { dialect: 'cel', source: FINANCE_DECIDES_TOO } },
    { id: 'e_small', source: 'check_amount', target: 'mark_approved', type: 'conditional', label: 'One approval is enough', condition: { dialect: 'cel', source: `!(${FINANCE_DECIDES_TOO})` } },
    { id: 'e_decision', source: 'get_first_decision', target: 'check_decider', type: 'default' },
    { id: 'e_decider_known', source: 'check_decider', target: 'get_decider_as_finance', type: 'conditional', label: 'A person', condition: DECIDER_KNOWN },
    { id: 'e_decider_unknown', source: 'check_decider', target: 'finance_review', type: 'conditional', label: 'Nobody on record', condition: DECIDER_UNKNOWN },
    { id: 'e_as_finance', source: 'get_decider_as_finance', target: 'get_other_finance', type: 'default' },
    { id: 'e_other_finance', source: 'get_other_finance', target: 'get_decider_as_admin', type: 'default' },
    { id: 'e_as_admin', source: 'get_decider_as_admin', target: 'check_finance', type: 'default' },
    { id: 'e_finance_decided', source: 'check_finance', target: 'mark_approved', type: 'conditional', label: 'Finance has decided', condition: FINANCE_HAS_DECIDED },
    { id: 'e_finance_decides', source: 'check_finance', target: 'stamp_first_approver', type: 'conditional', label: 'Finance still decides', condition: FINANCE_STILL_DECIDES },
    { id: 'e_first_stamped', source: 'stamp_first_approver', target: 'finance_review', type: 'default' },
    ...afterFinance.edges,
    ...rejectEdges('finance_review', 'e_finance'),
    { id: 'e_approved_end', source: 'mark_approved', target: 'end', type: 'default' },
    { id: 'e_rejection', source: 'get_rejection', target: 'mark_rejected', type: 'default' },
    { id: 'e_rejected_end', source: 'mark_rejected', target: 'end', type: 'default' },
    { id: 'e_draft_end', source: 'back_to_draft', target: 'end', type: 'default' },
  ],
};
