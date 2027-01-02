// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

/**
 * The expense module's flows (hotcrm#2559): the approval of an expense report
 * (the submitter's manager), replacing the per-expense approval hotcrm#2556
 * shipped, and of a travel request (the traveler's manager, hotcrm#2578). A
 * reassign of the first step of either writes the new approver back
 * (hotcrm#2972). Two notices tell the employee of a payment, and of one taken back (#59).
 * A submitted record that nobody was asked to approve goes back to Draft (#38).
 */
export { ExpenseReportApprovalFlow } from './expense-report-approval.flow';
export { ExpenseRequestApprovalFlow } from './expense-request-approval.flow';
export { ExpenseApproverReassignFlow } from './expense-approver-reassign.flow';
export { ExpenseReportPaidNoticeFlow, ExpenseReportUnpaidNoticeFlow } from './payment-notice.flow';
export { ExpenseReportNotAskedFlow, ExpenseRequestNotAskedFlow } from './expense-not-asked.flow';
export { expenseNoticeTemplates } from './notice-templates';
