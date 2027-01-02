// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { defineView } from '@objectstack/spec/ui';

/** Offered to who may export, which is finance (`../../base/security/permission-sets.ts`). */
const EXPORT = { formats: ['xlsx' as const, 'csv' as const] };

/**
 * Expense views (hotcrm#2556; moved here from Project Delivery with the
 * object, names unchanged, so a saved view or a bookmark keeps working).
 *
 *   • All Expenses — every expense the reader may see, newest first.
 *   • My Expenses — the reader's own, where they select expenses and Submit
 *     for Reimbursement (hotcrm#2559).
 *
 * Expenses to Approve retired with per-expense approval (hotcrm#2559): an
 * approver decides a report, from Approvals on the home page (hotcrm#3024).
 *
 * The Project column left with Project Delivery (hotcrm#3214), whose field
 * it showed.
 */

/**
 * The selection bar of My Expenses: one Submit for Reimbursement for the
 * whole selection (`execution: 'aggregate'`, one report), its
 * Submit for a Trip twin, and
 * Delete, which any authored bar entry would otherwise hide.
 */
const MY_EXPENSES_BAR = [
  { name: 'submit_for_reimbursement', operation: 'custom', execution: 'aggregate' },
  // The same, against one approved travel request picked in its dialog
  // (hotcrm#2580).
  { name: 'submit_trip_for_reimbursement', operation: 'custom', execution: 'aggregate' },
  {
    name: 'delete',
    label: 'Delete',
    icon: 'trash-2',
    variant: 'danger',
    operation: 'delete',
    confirmText: 'Delete {{count}} expense(s)? They go to the recycle bin, where an administrator can restore them.',
    confirmLabel: 'Delete',
  },
] as const;

export const ExpenseViews = defineView({
  list: {
    type: 'grid',
    name: 'all_expenses',
    label: 'All Expenses',
    userActions: { editInline: true },
    data: { provider: 'object', object: 'hr_expense' },
    exportOptions: EXPORT,
    columns: [
      { field: 'name', width: 240, link: true, pinned: 'left' },
      { field: 'owner_id', width: 160 },
      { field: 'filed_for', width: 150 },
      { field: 'expense_date', width: 120, sortable: true },
      { field: 'category', width: 120 },
      { field: 'amount', width: 130, align: 'right' },
      { field: 'original_amount', width: 130, align: 'right' },
      { field: 'original_currency', width: 110 },
      { field: 'paid_by', width: 110 },
      { field: 'is_billable', width: 100, align: 'center' },
      { field: 'receipt_number', width: 150 },
      { field: 'no_receipt', width: 110, align: 'center' },
      { field: 'receipt_number_repeated', width: 130, align: 'center' },
      { field: 'status', width: 110 },
      { field: 'hr_expense_report', width: 200 },
    ],
    sort: [{ field: 'expense_date', order: 'desc' }],
    pagination: { pageSize: 50 },
  },

  listViews: {
    my_expenses: {
      name: 'my_expenses',
      type: 'grid',
      label: 'My Expenses',
      bulkActionDefs: [...MY_EXPENSES_BAR],
      userActions: { editInline: true },
      data: { provider: 'object', object: 'hr_expense' },
      exportOptions: EXPORT,
      columns: ['name', 'filed_for', 'expense_date', 'category', 'amount', 'original_amount', 'original_currency', 'paid_by', 'no_receipt', 'receipt_number_repeated', 'status', 'hr_expense_report'],
      filter: [
        { field: 'owner_id', operator: 'equals', value: '{current_user_id}' },
      ],
      sort: [{ field: 'expense_date', order: 'desc' }],
      emptyState: {
        title: 'No expenses yet',
        message: 'Choose New Expense, enter what you spent and attach the receipt. Then choose Submit for Reimbursement on it.',
      },
    },
  },
});
