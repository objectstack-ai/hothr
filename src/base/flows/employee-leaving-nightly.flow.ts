// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type * as Automation from '@objectstack/spec/automation';
import { HR, NIGHTLY, SOMEBODY, chain, day, eachOne, findHr, findReachable, idsOf, inDays, otherwise, raw, when } from './_who';

/**
 * Each night, for who has a planned last day that is at most seven days away, or over:
 *
 * - the administrators hear who depends on them, once for a day;
 * - once the day is over in the company's time zone, however long ago, the status
 *   becomes Left. Last Day and Keep Data Until are filled by the hook
 *   (`../objects/employee_dates.hook.ts`), which refuses the write when HR has
 *   changed or emptied the planned day since the list was read. HR is told.
 */
export const EmployeeLeavingNightlyFlow: Automation.Flow = {
  name: 'employee_leaving_nightly',
  label: 'Nightly: Planned Last Day',
  description: 'Each night, tell the administrators who depends on somebody who leaves within seven days, and set to Left whose planned last day is over.',
  type: 'schedule',
  status: 'active',
  runAs: 'system',
  variables: [],
  nodes: [
    NIGHTLY,
    {
      id: 'get_leaving', type: 'get_record', label: 'Find Who Leaves',
      config: {
        objectName: 'hr_employee', filter: { status: 'active', planned_last_day: { $lte: inDays(7) } }, fields: ['id', 'name', 'planned_last_day', 'organization_id'],
        limit: 100_000, outputVariable: 'leaving',
      },
    },
    eachOne('each', 'leaving', 'Each of Them', [
      {
        id: 'tell_admins', type: 'subflow', label: 'Tell the Administrators Who Depends on Them',
        config: { flowName: 'employee_dependents_notice', input: { employee_id: raw('employee.id'), day: day('employee.planned_last_day'), to_hr: false, to_admins: true } },
      },
      { id: 'check_over', type: 'decision', label: 'Is the Day Over?' },
      { id: 'set_left', type: 'update_record', label: 'Set to Left', config: { objectName: 'hr_employee', filter: { id: raw('employee.id') }, fields: { status: 'left', planned_last_day: raw('employee.planned_last_day') } } },
      ...findHr('employee'),
      findReachable(HR),
      { id: 'check_hr', type: 'decision', label: 'HR?' },
      {
        id: 'tell_hr', type: 'notify', label: 'Tell HR',
        config: { recipients: [idsOf()], template: 'hr_employee_left', sourceObject: 'hr_employee', sourceId: raw('employee.id'), templateData: { employee: raw('employee.name'), day: day('employee.planned_last_day') } },
      },
    ], [
      // A notice that cannot be sent keeps nobody Active.
      ...chain('tell_admins', 'check_over'),
      { id: 'e_not_told', source: 'tell_admins', target: 'check_over', type: 'fault', label: 'Not told' },
      when('check_over', 'set_left', 'Yes', 'isoDate(date(employee.planned_last_day)) < isoDate(today())'),
      otherwise('check_over', 'done', 'Not yet'),
      ...chain('set_left', 'get_hr', 'get_hr_sets', 'get_people', 'check_hr'),
      when('check_hr', 'tell_hr', 'Yes', SOMEBODY),
      otherwise('check_hr', 'done', 'Nobody'),
      ...chain('tell_hr', 'done'),
    ]),
    { id: 'end', type: 'end', label: 'End' },
  ] as Automation.Flow['nodes'],
  edges: chain('start', 'get_leaving', 'each', 'end'),
};
