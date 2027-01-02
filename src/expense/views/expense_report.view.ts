// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { defineView } from '@objectstack/spec/ui';

/** Offered to who may export, which is finance (`../../base/security/permission-sets.ts`). */
const EXPORT = { formats: ['xlsx' as const, 'csv' as const] };

/**
 * The selection bar of Reports to Pay: one Mark as Paid for the whole selection (#59). No Delete,
 * as an approved report stays on record.
 */
const TO_PAY_BAR = [
  {
    name: 'mark_expense_reports_paid',
    operation: 'custom',
    execution: 'aggregate',
    confirmText: 'Mark {{count}} expense reports as paid, all with one date and one reference? If one of them cannot be marked, none is.',
  },
] as const;

/**
 * Expense report views (hotcrm#2559).
 *
 *   • All Expense Reports — every report the reader may see, newest first.
 *   • My Reports — the reader's own, with what each comes to and where it is.
 *   • Reports to Approve — submitted reports the reader is the approver of.
 *     In no menu since hotcrm#3024 (option G): approvers work from
 *     Approvals; the view stays and still opens from its address.
 *   • Reports to Pay — approved reports waiting for the expense accountant to mark them paid.
 *
 * The Project column left with Project Delivery (hotcrm#3214).
 */
export const ExpenseReportViews = defineView({
  list: {
    type: 'grid',
    name: 'all_expense_reports',
    label: 'All Expense Reports',
    data: { provider: 'object', object: 'hr_expense_report' },
    exportOptions: EXPORT,
    userActions: { editInline: true },
    columns: [
      { field: 'report_number', width: 120, link: true, pinned: 'left' },
      { field: 'name', width: 240, link: true },
      { field: 'owner_id', width: 160 },
      { field: 'total_amount', width: 130, align: 'right' },
      { field: 'reimbursable_amount', width: 130, align: 'right' },
      { field: 'status', width: 110 },
      { field: 'submitted_date', width: 150, sortable: true },
      { field: 'payment_date', width: 120 },
    ],
    sort: [{ field: 'submitted_date', order: 'desc' }],
    pagination: { pageSize: 50 },
  },

  listViews: {
    my_expense_reports: {
      name: 'my_expense_reports',
      type: 'grid',
      label: 'My Reports',
      data: { provider: 'object', object: 'hr_expense_report' },
      exportOptions: EXPORT,
      userActions: { editInline: true },
      columns: ['report_number', 'name', 'filed_for', 'total_amount', 'reimbursable_amount', 'status', 'approver', 'payment_date'],
      filter: [
        { field: 'owner_id', operator: 'equals', value: '{current_user_id}' },
      ],
      sort: [{ field: 'submitted_date', order: 'desc' }],
      emptyState: {
        title: 'No expense reports yet',
        message: 'Open Expenses and choose Submit for Reimbursement on what you spent. The report is made for you and appears here.',
      },
    },

    expense_reports_to_approve: {
      name: 'expense_reports_to_approve',
      type: 'grid',
      label: 'Reports to Approve',
      data: { provider: 'object', object: 'hr_expense_report' },
      exportOptions: EXPORT,
      userActions: { editInline: true },
      columns: ['report_number', 'name', 'owner_id', 'total_amount', 'submitted_date', 'review_notes'],
      filter: [
        { field: 'approver', operator: 'equals', value: '{current_user_id}' },
        { field: 'status', operator: 'equals', value: 'submitted' },
      ],
      sort: [{ field: 'submitted_date', order: 'asc' }],
      // Approvals can hold a decision this list does not, so the text never says all is decided.
      emptyState: {
        title: 'Nothing waiting for your approval here',
        message: 'Some approvals appear only under Approvals on the home page. Look there too.',
      },
    },

    expense_reports_to_pay: {
      name: 'expense_reports_to_pay',
      type: 'grid',
      label: 'Reports to Pay',
      data: { provider: 'object', object: 'hr_expense_report' },
      exportOptions: EXPORT,
      userActions: { editInline: true },
      columns: [
        { field: 'report_number' },
        { field: 'pay_to' },
        { field: 'reimbursable_amount', summary: 'sum' },
        { field: 'total_amount' },
        { field: 'name' },
        { field: 'owner_id' },
        { field: 'approved_date' },
        // The window for a whole selection names no report, so the list says it (#119).
        { field: 'request_cancelled' },
      ],
      bulkActionDefs: [...TO_PAY_BAR],
      filter: [
        { field: 'status', operator: 'equals', value: 'approved' },
      ],
      sort: [{ field: 'approved_date', order: 'asc' }],
    },
  },
});
