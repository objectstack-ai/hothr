// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { NavigationContribution } from '@objectstack/spec/ui';
import { P } from '@objectstack/spec';

/**
 * What the expense module adds to the menu of HotHR: one entry per object.
 *
 * Expense Reports is two items with one label, of which each person is shown
 * one: the Expense Accountant, who pays employees back, opens on what is to be
 * paid, everybody else on their own. A Finance Manager reads every report and
 * may switch to that list (#23). No entry carries Reports to Approve or Requests to Approve (hotcrm#3024,
 * the maintainer's option G, 2026-12-28): an approver finds and decides what
 * waits on them under Approvals on the home page, which also lists a step that
 * waits on the Finance Manager position and leaves Approver blank. The two
 * views stay and still open from their address.
 *
 * HR Settings is an object of the base package, which administrators alone may read
 * (#86). Its one field is about expense reports, so the entry comes and goes with this
 * module, until another module adds a field.
 */
export const expenseNavigation: NavigationContribution[] = [{
  app: 'hr_hothr',
  group: 'group_expenses',
  items: [
    { id: 'nav_expenses', type: 'object', objectName: 'hr_expense', viewName: 'my_expenses', label: 'Expenses', icon: 'receipt' },
    { id: 'nav_expense_reports', type: 'object', objectName: 'hr_expense_report', viewName: 'my_expense_reports', label: 'Expense Reports', icon: 'wallet', visible: P`!("hr_expense_accountant" in current_user.positions)` },
    { id: 'nav_expense_reports_to_pay', type: 'object', objectName: 'hr_expense_report', viewName: 'expense_reports_to_pay', label: 'Expense Reports', icon: 'wallet', visible: P`"hr_expense_accountant" in current_user.positions` },
    { id: 'nav_travel_requests', type: 'object', objectName: 'hr_expense_request', viewName: 'my_travel_requests', label: 'Travel Requests', icon: 'plane' },
    { id: 'nav_expense_standards', type: 'object', objectName: 'hr_expense_standard', label: 'Expense Standards', icon: 'scale' },
    {
      id: 'nav_settings', type: 'object', objectName: 'hr_setting', viewName: 'hr_settings', label: 'HR Settings', icon: 'sliders-horizontal',
      visible: P`"platform_admin" in current_user.positions || "org_owner" in current_user.positions || "org_admin" in current_user.positions`,
    },
  ],
}];
