// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import type { NavigationContribution } from '@objectstack/spec/ui';
import { P } from '@objectstack/spec';

/**
 * What the expense module adds to the menu of HotHR: one entry per object.
 *
 * Expense Reports is two items with one label, of which each person is shown
 * one: who pays employees back opens on what is to be paid, everybody else on
 * their own. No entry carries Reports to Approve or Requests to Approve (hotcrm#3024,
 * the maintainer's option G, 2026-12-28): an approver finds and decides what
 * waits on them under Approvals on the home page, which also lists a step that
 * waits on the Finance Manager position and leaves Approver blank. The two
 * views stay and still open from their address.
 */
export const expenseNavigation: NavigationContribution[] = [{
  app: 'hr_hothr',
  group: 'group_expenses',
  items: [
    { id: 'nav_expenses', type: 'object', objectName: 'hr_expense', viewName: 'my_expenses', label: 'Expenses', icon: 'receipt' },
    { id: 'nav_expense_reports', type: 'object', objectName: 'hr_expense_report', viewName: 'my_expense_reports', label: 'Expense Reports', icon: 'wallet', visible: P`!("hr_finance_manager" in current_user.positions || "hr_expense_accountant" in current_user.positions)` },
    { id: 'nav_expense_reports_to_pay', type: 'object', objectName: 'hr_expense_report', viewName: 'expense_reports_to_pay', label: 'Expense Reports', icon: 'wallet', visible: P`"hr_finance_manager" in current_user.positions || "hr_expense_accountant" in current_user.positions` },
    { id: 'nav_travel_requests', type: 'object', objectName: 'hr_expense_request', viewName: 'my_travel_requests', label: 'Travel Requests', icon: 'plane' },
    { id: 'nav_expense_standards', type: 'object', objectName: 'hr_expense_standard', label: 'Expense Standards', icon: 'scale' },
  ],
}];
