// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import { P } from '@objectstack/spec';

/**
 * Expense record sharing (hotcrm#2556). An expense is `private` to its
 * spender; this RECORD-RELATIVE rule (`type: 'field'`, objectstack#14103) opens it to
 * the approver of the report it is on, copied onto the expense when the
 * report's approval names one (hotcrm#2559, `../objects/expense_report.hook.ts`):
 * the submitter's manager, or whoever that step is reassigned to
 * (`../flows/expense-approver-reassign.flow.ts`, hotcrm#2972). It re-materialises when that write changes the column; an empty
 * column shares with nobody. **To read, not to edit**: the approver decides
 * under Approvals on the home page, and what was spent is the spender's to write. The rules keep their
 * `_edit` names, which a deployment stores. The column is emptied when the
 * report goes back to Draft (`../objects/expense_report.hook.ts`), so an
 * approver reads only what is before them or was decided by them. An expense
 * approved on its own before hotcrm#2559 keeps the approver its approval stamped.
 *
 * Moved here from Project Delivery with the object, name unchanged. The
 * condition matches every row: `record.id != ""` holds for every expense, and
 * the recipient column is what narrows the rule.
 */
export const ExpenseApproverEditSharingRule = {
  name: 'expense_approver_edit',
  label: 'Expenses — Approver',
  object: 'hr_expense',
  type: 'criteria' as const,
  condition: P`record.id != ""`,
  accessLevel: 'read' as const,
  sharedWith: { type: 'field' as const, value: 'approver' },
};

/**
 * Expense report sharing (hotcrm#2559). A report is `private` to its
 * submitter; this rule opens it to the approver its approval stamps when it
 * is submitted, or writes when that step is reassigned, as
 * `expense_approver_edit` does for each expense on it.
 */
export const ExpenseReportApproverEditSharingRule = {
  name: 'expense_report_approver_edit',
  label: 'Expense Reports — Approver',
  object: 'hr_expense_report',
  type: 'criteria' as const,
  condition: P`record.id != ""`,
  accessLevel: 'read' as const,
  sharedWith: { type: 'field' as const, value: 'approver' },
};

/**
 * Travel request record sharing (hotcrm#2578), the same shape as
 * {@link ExpenseApproverEditSharingRule}: a request is `private` to its
 * traveler, and this rule opens it to the approver its approval stamps when it
 * is submitted, the traveler's manager (`../flows/expense-request-approval.flow.ts`),
 * or writes when that step is reassigned.
 */
export const ExpenseRequestApproverEditSharingRule = {
  name: 'expense_request_approver_edit',
  label: 'Travel Requests — Approver',
  object: 'hr_expense_request',
  type: 'criteria' as const,
  condition: P`record.id != ""`,
  accessLevel: 'read' as const,
  sharedWith: { type: 'field' as const, value: 'approver' },
};
