// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import { P, cel } from '@objectstack/spec';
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
 * Approvals on the home page. A report totalling EXPENSE_FINANCE_REVIEW_AMOUNT or more
 * then goes to a Finance Manager as well. Each expense on the report follows its status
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
 * user is read again and written into `filed_for_user`, which every step leaves
 * out, and an approval the worker gave does not count: finance is asked again.
 *
 * ## No manager
 *
 * A submitter with no manager on their user record (or whose manager is
 * themselves, since nobody approves their own, or is switched off) is approved by
 * the Finance Managers instead (`onEmptyApprovers: 'fallback'`); with nobody holding
 * that position either, an administrator (`admin_rescue` on the finance
 * tier). A large report still goes to the finance tier after the fallback,
 * so finance may be asked twice; the first to decide at each tier decides.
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
  finance_again: P`has(vars.finance_again) && has(vars.finance_again.decision) && vars.finance_again.decision == "recall"`,
};
const NOT_RECALLED = {
  approver_review: P`!has(vars.approver_review) || !has(vars.approver_review.decision) || vars.approver_review.decision != "recall"`,
  finance_review: P`!has(vars.finance_review) || !has(vars.finance_review.decision) || vars.finance_review.decision != "recall"`,
  finance_again: P`!has(vars.finance_again) || !has(vars.finance_again.decision) || vars.finance_again.decision != "recall"`,
};

const rejectEdges = (node: keyof typeof RECALLED, prefix: string): FlowEdge[] => [
  { id: `${prefix}_reject`, source: node, target: 'mark_rejected', type: 'conditional', label: 'reject', condition: NOT_RECALLED[node] },
  { id: `${prefix}_recall`, source: node, target: 'back_to_draft', type: 'conditional', label: 'reject', condition: RECALLED[node] },
];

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
 * `again` the step that asks finance once more.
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
        id: `e_${prefix}_by_worker`, source: `${prefix}_by_worker`, target: again, type: 'conditional', label: 'The worker',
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
const afterFinance = unlessByTheWorker('finance_review', 'finance', 'finance_review', 'mark_approved', 'finance_again');

/** Finance decides; the second time only when the worker gave the first approval. */
const financeStep = (id: string, label: string): FlowNode => ({
  id,
  type: 'approval',
  label,
  config: {
    // hotcrm#3040 ruling A: no restore of the prior values on reject or recall.
    // The restore would put Draft back first, and the state machine then
    // refuses the Rejected status this flow writes (key since spec 19.1).
    restorePriorValues: false,
    approvers: [{ type: 'position', value: 'hr_finance_manager' }],
    excludeSubmitter: true,
    // The owner and the worker too, whoever sent it: nobody approves their own.
    excludeUsersInFields: ['owner_id', 'filed_for_user'],
    onEmptyApprovers: 'admin_rescue',
    behavior: 'first_response',
    lockRecord: true,
  },
});

export const ExpenseReportApprovalFlow: Flow = {
  name: 'expense_report_approval',
  label: 'Expense Report Approval',
  description: `When an expense report is submitted: the submitter's manager decides, or the manager of the worker it is filed for (the Finance Managers when there is none), and a report totalling ${EXPENSE_FINANCE_REVIEW_AMOUNT} or more then goes to a Finance Manager.`,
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
        // The owner and the worker too, whoever sent it: nobody approves their own.
        excludeUsersInFields: ['owner_id', 'filed_for_user'],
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
    ...afterFirst.nodes,
    financeStep('finance_review', 'Finance Manager Review'),
    ...afterFinance.nodes,
    financeStep('finance_again', 'Finance Manager Review, Again'),
    {
      id: 'mark_approved', type: 'update_record', label: 'Mark Approved',
      config: { objectName: 'hr_expense_report', filter: { id: cel`record.id` }, fields: { status: 'approved' } },
    },
    {
      id: 'mark_rejected', type: 'update_record', label: 'Mark Rejected',
      config: { objectName: 'hr_expense_report', filter: { id: cel`record.id` }, fields: { status: 'rejected' } },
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
    {
      id: 'e_large', source: 'check_amount', target: 'finance_review', type: 'conditional',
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
    ...afterFinance.edges,
    ...rejectEdges('finance_review', 'e_finance'),
    { id: 'e_again_approve', source: 'finance_again', target: 'mark_approved', type: 'default', label: 'approve' },
    ...rejectEdges('finance_again', 'e_again'),
    { id: 'e_approved_end', source: 'mark_approved', target: 'end', type: 'default' },
    { id: 'e_rejected_end', source: 'mark_rejected', target: 'end', type: 'default' },
    { id: 'e_draft_end', source: 'back_to_draft', target: 'end', type: 'default' },
  ],
};
