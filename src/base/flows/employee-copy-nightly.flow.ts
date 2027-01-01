// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import { P, cel } from '@objectstack/spec';
import type * as Automation from '@objectstack/spec/automation';

const WRONG = P`has(vars.account) && vars.account != null && (employee.manager != vars.account.manager_id || employee.department != vars.account.primary_business_unit_id)`;

/**
 * A failed run of `./employee-follows-user.flow.ts` is not repeated, and leaves an
 * old manager or department on an employee record. Each night every active record is
 * compared with its user, and only a record that differs is written.
 *
 * It writes the owner, which the record's hook (`../objects/employee.hook.ts`) replaces
 * by the user that Account names at that moment, and takes both from that user, as on
 * every write. ⛔ It does not write Account: emptied since the list was read, it
 * would be filled again. Manager itself is locked beside an Account, for the system too.
 *
 * One record that is refused does not end the run; the next night tries it again.
 *
 * PLATFORM-GAP objectstack-ai/objectstack#48091: with about 28,000 employees who have an
 * account the records are still corrected, and the run is then reported as failed.
 * 100,000 is the most a loop may go through; employees above it would not be compared.
 */
export const EmployeeCopyNightlyFlow: Automation.Flow = {
  name: 'employee_copy_nightly',
  label: 'Nightly Check of Manager and Department',
  description: 'Each night, correct the manager and department of an active employee that differ from those of their user.',
  type: 'schedule',
  status: 'active',
  runAs: 'system',
  variables: [],
  nodes: [
    {
      id: 'start', type: 'start', label: 'Start (every night)',
      // 20:00 UTC is night in China, Japan and Spain.
      config: { schedule: { type: 'cron', expression: '0 20 * * *', timezone: 'UTC' } },
    },
    {
      id: 'get_employees', type: 'get_record', label: 'Find the Active Employees With an Account',
      config: {
        objectName: 'hr_employee', filter: { status: 'active', user: { $ne: null } }, fields: ['id', 'user', 'manager', 'department'],
        limit: 100_000, outputVariable: 'employees',
      },
    },
    {
      id: 'each', type: 'loop', label: 'Each Employee',
      config: {
        collection: cel`vars.employees`,
        iteratorVariable: 'employee',
        body: {
          nodes: [{
            id: 'one', type: 'try_catch', label: 'One Employee',
            config: {
              try: {
                nodes: [
                  { id: 'get_user', type: 'get_record', label: 'Find Their User', config: { objectName: 'sys_user', filter: { id: cel`employee.user` }, outputVariable: 'account' } },
                  { id: 'compare', type: 'decision', label: 'Different?' },
                  {
                    id: 'correct', type: 'update_record', label: 'Correct the Employee',
                    config: { objectName: 'hr_employee', filter: { id: cel`employee.id` }, fields: { owner_id: cel`employee.user` } },
                  },
                  { id: 'same', type: 'assignment', label: 'Done', config: { assignments: { checked: true } } },
                ],
                edges: [
                  { id: 'e_user', source: 'get_user', target: 'compare', type: 'default' },
                  { id: 'e_different', source: 'compare', target: 'correct', type: 'conditional', label: 'Different', condition: WRONG },
                  { id: 'e_same', source: 'compare', target: 'same', type: 'default', isDefault: true, label: 'The same' },
                  { id: 'e_corrected', source: 'correct', target: 'same', type: 'default' },
                ],
              },
              catch: { nodes: [{ id: 'refused', type: 'assignment', label: 'Left for the Next Night', config: { assignments: { checked: false } } }], edges: [] },
            },
          }],
          edges: [],
        },
      },
    },
    { id: 'end', type: 'end', label: 'End' },
  ],
  edges: [
    { id: 'e_start', source: 'start', target: 'get_employees', type: 'default' },
    { id: 'e_employees', source: 'get_employees', target: 'each', type: 'default' },
    { id: 'e_end', source: 'each', target: 'end', type: 'default' },
  ],
};
