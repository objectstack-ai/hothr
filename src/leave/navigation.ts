// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { NavigationContribution } from '@objectstack/spec/ui';
import { P } from '@objectstack/spec';

const HR = P`"hr_specialist" in current_user.positions`;
const NOT_HR = P`!("hr_specialist" in current_user.positions)`;

/**
 * What the leave module adds to the menu of HotHR, in the group Leave. Requests
 * and balances are two items with one label each, of which a person is shown one:
 * HR opens on everybody's, all others on their own.
 */
export const leaveNavigation: NavigationContribution[] = [{
  app: 'hr_hothr',
  group: 'group_leave',
  items: [
    { id: 'nav_leave', type: 'object', objectName: 'hr_leave_request', viewName: 'my_leave', label: 'Leave Requests', icon: 'calendar-off', visible: NOT_HR },
    { id: 'nav_leave_hr', type: 'object', objectName: 'hr_leave_request', viewName: 'all_leave', label: 'Leave Requests', icon: 'calendar-off', visible: HR },
    { id: 'nav_balance', type: 'object', objectName: 'hr_leave_balance', viewName: 'my_balances', label: 'Leave Balances', icon: 'scale', visible: NOT_HR },
    { id: 'nav_balance_hr', type: 'object', objectName: 'hr_leave_balance', viewName: 'all_balances', label: 'Leave Balances', icon: 'scale', visible: HR },
    { id: 'nav_leave_types', type: 'object', objectName: 'hr_leave_type', label: 'Leave Types', icon: 'tags', visible: HR },
  ],
}];
