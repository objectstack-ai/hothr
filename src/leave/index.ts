// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { defineStack, P, type ObjectStackDefinition } from '@objectstack/spec';
import { LeaveDocument, LeaveBalance, LeaveRequest, LeaveType } from './objects';
import { typeHooks, documentHooks, balanceHooks, requestHooks } from './hooks';
import { leaveActions } from './actions';
import { leaveFlows } from './flows';
import { LeaveBalanceViews, LeaveRequestViews, LeaveTypeViews } from './views';
export { leaveFlows };
const HR = P`"hr_specialist" in current_user.positions`;
const NOT_HR = P`!("hr_specialist" in current_user.positions)`;
const share = (name: string, field: string) => ({ name, label: name, object: 'hr_leave_request', type: 'criteria' as const, condition: P`record.status != "draft"`, accessLevel: 'read' as const, sharedWith: { type: 'field' as const, value: field } });
export const leaveStack: ObjectStackDefinition = defineStack({
  manifest: { id: 'app.objectstack.hothr.leave', name: 'HotHR Leave', namespace: 'hr', version: '0.1.0', type: 'module', description: 'Leave', engines: { protocol: '^19.0.0' }, dependencies: { 'app.objectstack.hothr': '^0.1.0' },
    navigationContributions: [{ app: 'hr_hothr', group: 'group_leave', items: [
      { id: 'nav_leave', type: 'object', objectName: 'hr_leave_request', viewName: 'my_leave', label: 'Leave Requests', icon: 'calendar-off', visible: NOT_HR },
      { id: 'nav_leave_hr', type: 'object', objectName: 'hr_leave_request', viewName: 'all_leave', label: 'Leave Requests', icon: 'calendar-off', visible: HR },
      { id: 'nav_balance', type: 'object', objectName: 'hr_leave_balance', viewName: 'my_balances', label: 'Leave Balances', icon: 'scale', visible: NOT_HR },
      { id: 'nav_balance_hr', type: 'object', objectName: 'hr_leave_balance', viewName: 'all_balances', label: 'Leave Balances', icon: 'scale', visible: HR },
      { id: 'nav_leave_types', type: 'object', objectName: 'hr_leave_type', label: 'Leave Types', icon: 'tags', visible: HR },
    ] }] },
  requires: ['automation', 'triggers', 'approvals', 'sharing'],
  objects: [LeaveType, LeaveBalance, LeaveRequest, LeaveDocument], hooks: [...typeHooks, ...requestHooks, ...balanceHooks, ...documentHooks],
  views: [LeaveRequestViews, LeaveBalanceViews, LeaveTypeViews], actions: leaveActions, flows: leaveFlows,
  sharingRules: [share('leave_approver_read', 'approver'), share('leave_manager_read', 'manager')],
});
