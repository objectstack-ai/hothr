// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { P, cel } from '@objectstack/spec';
import type * as Automation from '@objectstack/spec/automation';

const TODAY = cel`isoDate(today())`;
type Ref = 'user' | 'manager';
const SAYS = { user: cel`employee.user`, manager: cel`employee.manager` };

/** Empty is a difference too, and a filter on no value fails the run: so one write for who is there, and one for nobody. */
const correct = (id: string, label: string, objectName: string, field: string, ref: Ref, there: boolean, more: Record<string, unknown> = {}) => ({
  id, type: 'update_record', label,
  config: {
    objectName, multi: true, fields: { [field]: SAYS[ref] },
    filter: { employee: cel`employee.id`, ...more, ...(there ? { $or: [{ [field]: null }, { [field]: { $ne: SAYS[ref] } }] } : { [field]: { $ne: null } }) },
  },
});
const owner = (suffix: string, there: boolean) => [
  correct(`requests${suffix}`, 'Correct the Requests', 'hr_leave_request', 'owner_id', 'user', there),
  correct(`documents${suffix}`, 'Correct the Documents', 'hr_leave_document', 'owner_id', 'user', there),
  correct(`balances${suffix}`, 'Correct the Balances', 'hr_leave_balance', 'owner_id', 'user', there),
];
const NOT_OVER = { end_date: { $gte: TODAY } };
const chain = (ids: string[]) => ids.slice(1).map((target, i) => ({ id: `e_${ids[i]}_${target}`, source: ids[i]!, target, type: 'default' as const }));

/**
 * A failed run of `./leave-follows-employee.flow.ts` is not repeated, and a former manager or account would go on
 * reading. Each night the owner of all leave, and the manager of the requests that are not over, are compared with
 * every employee record, also without an account and of somebody who left. Only what differs is written.
 *
 * One record that is refused does not end the run; the next night tries it again.
 *
 * PLATFORM-GAP objectstack-ai/objectstack#48091: with very many employees everything is still corrected, and the run is
 * then reported as failed.
 */
export const LeaveNightlyFlow: Automation.Flow = {
  name: 'leave_nightly',
  label: 'Nightly Check of Who Reads Leave',
  description: 'Each night, correct the owner and the manager of leave that differ from those of the employee record.',
  type: 'schedule',
  status: 'active',
  runAs: 'system',
  variables: [],
  nodes: [
    // After the nightly check of the employee records, whose managers this one reads.
    { id: 'start', type: 'start', label: 'Start (every night)', config: { schedule: { type: 'cron', expression: '0 21 * * *', timezone: 'UTC' } } },
    { id: 'get_employees', type: 'get_record', label: 'Find the Employees', config: { objectName: 'hr_employee', fields: ['id', 'user', 'manager'], limit: 100_000, outputVariable: 'employees' } },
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
                  { id: 'check_user', type: 'decision', label: 'Has an Account?' },
                  ...owner('', true),
                  ...owner('_nobody', false),
                  { id: 'check_manager', type: 'decision', label: 'Has a Manager?' },
                  correct('manager', 'Correct the Manager', 'hr_leave_request', 'manager', 'manager', true, NOT_OVER),
                  correct('manager_nobody', 'Correct the Manager', 'hr_leave_request', 'manager', 'manager', false, NOT_OVER),
                  { id: 'done', type: 'assignment', label: 'Done', config: { assignments: { checked: true } } },
                ],
                edges: [
                  { id: 'e_user', source: 'check_user', target: 'requests', type: 'conditional', label: 'Yes', condition: P`employee.user != null` },
                  { id: 'e_no_user', source: 'check_user', target: 'requests_nobody', type: 'default', isDefault: true, label: 'No' },
                  ...chain(['requests', 'documents', 'balances', 'check_manager']),
                  ...chain(['requests_nobody', 'documents_nobody', 'balances_nobody', 'check_manager']),
                  { id: 'e_manager', source: 'check_manager', target: 'manager', type: 'conditional', label: 'Yes', condition: P`employee.manager != null` },
                  { id: 'e_no_manager', source: 'check_manager', target: 'manager_nobody', type: 'default', isDefault: true, label: 'No' },
                  ...chain(['manager', 'done']),
                  ...chain(['manager_nobody', 'done']),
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
