// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import { P, cel } from '@objectstack/spec';
import type * as Automation from '@objectstack/spec/automation';

const FOUND = P`has(vars.employee) && vars.employee != null && has(vars.employee.id) && vars.employee.id != null`;
const NOT_FOUND = P`!has(vars.employee) || vars.employee == null || !has(vars.employee.id) || vars.employee.id == null`;

/**
 * An administrator changes the manager or the department of a user: the employee
 * record that names the user follows. The flow writes Account with the value it
 * has, and the record's hook (`../objects/employee.hook.ts`) takes both from the
 * user, so there is one place that copies.
 *
 * `runAs: 'system'`: who administers users need not be able to write the record.
 */
export const EmployeeFollowsUserFlow: Automation.Flow = {
  name: 'employee_follows_user',
  label: 'Employee Follows Their User',
  description: 'When the manager or department of a user changes, write it into the employee record that names the user.',
  type: 'record_change',
  status: 'active',
  runAs: 'system',
  variables: [],
  nodes: [
    {
      id: 'start', type: 'start', label: 'Start (manager or department of a user changed)',
      config: {
        objectName: 'sys_user',
        triggerType: 'record-after-update',
        condition: P`record.manager_id != previous.manager_id || record.primary_business_unit_id != previous.primary_business_unit_id`,
      },
    },
    { id: 'get_employee', type: 'get_record', label: 'Find the Employee', config: { objectName: 'hr_employee', filter: { user: cel`record.id` }, outputVariable: 'employee' } },
    { id: 'check_employee', type: 'decision', label: 'An Employee?' },
    { id: 'write_employee', type: 'update_record', label: 'Update the Employee', config: { objectName: 'hr_employee', filter: { id: cel`vars.employee.id` }, fields: { user: cel`record.id` } } },
    { id: 'end', type: 'end', label: 'End' },
  ],
  edges: [
    { id: 'e_start', source: 'start', target: 'get_employee', type: 'default' },
    { id: 'e_found', source: 'get_employee', target: 'check_employee', type: 'default' },
    { id: 'e_employee', source: 'check_employee', target: 'write_employee', type: 'conditional', label: 'An employee', condition: FOUND },
    { id: 'e_nobody', source: 'check_employee', target: 'end', type: 'conditional', label: 'Nobody', condition: NOT_FOUND },
    { id: 'e_end', source: 'write_employee', target: 'end', type: 'default' },
  ],
};
