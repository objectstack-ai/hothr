// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { P } from '@objectstack/spec';
import { App } from '@objectstack/spec/ui';
import { HOTHR_ICON } from '../icon';

/**
 * The one app of HotHR. Every module adds its entries through
 * `manifest.navigationContributions`; switched off, it takes them with it.
 *
 * - Its label says what it is for. HotHR is the name of the product: an
 *   employee whose company runs several of our apps would see a row of Hot-names.
 * - One entry per object. Its other lists are views, switched at the top of the
 *   list, and a child object is reached from its parent's page.
 * - No entry for approvals (the home page has them, for everybody) and none for
 *   the manual: on a computer, the question mark at the top of a list has it; a
 *   phone shows no question mark, and opens the manual only at `/_console/docs`.
 * - The groups are declared here, in the order of the menu: the app opens on the
 *   first entry of its own navigation, and a group that a module brings along
 *   comes after all of these.
 */
export const HotHrApp = App.create({
  name: 'hr_hothr',
  label: 'HR',
  description: 'Your record, what you spent for the company, the trips you ask for beforehand, and the reports that pay you back',
  icon: 'id-card',
  defaultAgent: 'ask',
  branding: {
    primaryColor: '#0F766E',
    favicon: HOTHR_ICON,
  },
  navigation: [
    { id: 'group_expenses', type: 'group', label: 'Travel and Expenses', icon: 'receipt', expanded: true, children: [] },
    { id: 'group_leave', type: 'group', label: 'Leave', icon: 'calendar-off', expanded: true, children: [] },
    { id: 'group_checklist', type: 'group', label: 'Joining and Leaving', icon: 'list-checks', expanded: true, children: [] },
    // One entry, two items: who keeps or pays employees opens on all of them,
    // everybody else on their own record.
    {
      id: 'nav_employees', type: 'object', objectName: 'hr_employee', viewName: 'active_employees', label: 'Employee Records', icon: 'id-card',
      visible: P`"hr_specialist" in current_user.positions || "hr_finance_manager" in current_user.positions || "hr_expense_accountant" in current_user.positions`,
    },
    {
      id: 'nav_my_record', type: 'object', objectName: 'hr_employee', viewName: 'my_record', label: 'Employee Records', icon: 'id-card',
      visible: P`!("hr_specialist" in current_user.positions || "hr_finance_manager" in current_user.positions || "hr_expense_accountant" in current_user.positions)`,
    },
    {
      id: 'nav_settings', type: 'object', objectName: 'hr_setting', viewName: 'hr_settings', label: 'HR Settings', icon: 'sliders-horizontal',
      visible: P`"hr_specialist" in current_user.positions || "platform_admin" in current_user.positions || "org_owner" in current_user.positions || "org_admin" in current_user.positions`,
    },
  ],
});
