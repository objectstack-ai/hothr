// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import { defineBook } from '@objectstack/spec';

/**
 * The Expenses Manual (hotcrm#2556) — the module's own pages, from
 * `src/expense/docs/`. Built as the Order to Cash Manual is: a book of this
 * package, listed under All documentation (the question mark at the top of a
 * list, on a computer) and in no menu, so the book and its pages leave together when a tenant disables the module.
 */
export const HrExpenseManual = defineBook({
  name: 'hr_expense_manual',
  label: 'HotHR Expenses Manual',
  description: 'Recording an expense with its receipt, asking before a trip, sending expenses on a report, who approves them, their payment back, what each figure counts, and what an assistant does for you.',
  icon: 'receipt',
  order: 7,
  groups: [
    { key: 'expense', label: 'Expenses', order: 1, include: 'hr_expense_*' },
  ],
});
