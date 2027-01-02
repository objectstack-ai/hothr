// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type * as Automation from '@objectstack/spec/automation';
import { HR, NIGHTLY, SOMEBODY, chain, eachOne, findHr, findReachable, idsOf, inDays, otherwise, raw, when } from './_who';

const OVER = 'isoDate(date(employee.planned_last_day)) < isoDate(today())';

/**
 * Each night, for who has a planned last day that is at most seven days away, or over:
 *
 * - the administrators hear who depends on them, once for a day;
 * - once the day is over in the company's time zone, however long ago, the status
 *   becomes Left. Last Day and Keep Data Until are filled by the hook
 *   (`../objects/employee_dates.hook.ts`), which refuses the write when HR has
 *   changed or emptied the planned day since the list was read;
 * - HR is told of everybody whom a run made Left in the last 30 days, once: the hook keeps
 *   that day in the same write, so a server that stops in between loses no notice;
 * - HR is told once for a planned day of somebody who cannot be set to Left.
 *
 * ⛔ The day is written in none of these notices, as in `./employee-dependents-notice.flow.ts`.
 */
export const EmployeeLeavingNightlyFlow: Automation.Flow = {
  name: 'employee_leaving_nightly',
  label: 'Nightly: Planned Last Day',
  description: 'Each night, tell the administrators who depends on somebody who leaves within seven days, set to Left whose planned last day is over, and tell HR.',
  type: 'schedule',
  status: 'active',
  runAs: 'system',
  variables: [],
  nodes: [
    NIGHTLY,
    {
      id: 'get_leaving', type: 'get_record', label: 'Find Who Leaves',
      config: {
        objectName: 'hr_employee', filter: { status: 'active', planned_last_day: { $lte: inDays(7) } }, fields: ['id', 'name', 'planned_last_day', 'dates_key', 'organization_id'],
        limit: 100_000, outputVariable: 'leaving',
      },
    },
    eachOne('each', 'leaving', 'Each of Them', [
      {
        id: 'tell_admins', type: 'subflow', label: 'Tell the Administrators Who Depends on Them',
        config: { flowName: 'employee_dependents_notice', input: { employee_id: raw('employee.id'), to_hr: false, to_admins: true } },
      },
      { id: 'check_over', type: 'decision', label: 'Is the Day Over?' },
      { id: 'set_left', type: 'update_record', label: 'Set to Left', config: { objectName: 'hr_employee', filter: { id: raw('employee.id') }, fields: { status: 'left', planned_last_day: raw('employee.planned_last_day') } } },
    ], [
      // A notice that cannot be sent keeps nobody Active.
      ...chain('tell_admins', 'check_over'),
      { id: 'e_not_told', source: 'tell_admins', target: 'check_over', type: 'fault', label: 'Not told' },
      when('check_over', 'set_left', 'Yes', OVER),
      otherwise('check_over', 'each_done', 'Not yet'),
      ...chain('set_left', 'each_done'),
    ], {
      // Not when HR has just moved or emptied the day, or set them to Left: then nothing is wrong.
      nodes: [
        { id: 'get_now', type: 'get_record', label: 'Read Them Again', config: { objectName: 'hr_employee', filter: { id: raw('employee.id'), status: 'active', planned_last_day: { $lt: inDays(0) }, dates_key: raw('employee.dates_key') }, fields: ['id'], outputVariable: 'still' } },
        { id: 'check_still', type: 'decision', label: 'Still Active, Though the Day Is Over?' },
        ...findHr('employee', 'get_hr_then'),
        findReachable(HR, 'people', 'get_people_then'),
        { id: 'check_hr_then', type: 'decision', label: 'HR?' },
        {
          id: 'tell_stuck', type: 'notify', label: 'Tell HR That It Failed',
          config: { recipients: [idsOf()], template: 'hr_employee_not_left', sourceObject: 'hr_employee', sourceId: raw('employee.id'), dedupKey: '{{ employee.id }} {{ employee.dates_key }}', templateData: { employee: raw('employee.name') } },
        },
      ],
      edges: [
        ...chain('get_now', 'check_still'),
        when('check_still', 'get_hr_then', 'Yes', 'vars.still != null'),
        otherwise('check_still', 'each_refused', 'No'),
        ...chain('get_hr_then', 'get_hr_then_sets', 'get_people_then', 'check_hr_then'),
        when('check_hr_then', 'tell_stuck', 'Yes', SOMEBODY),
        otherwise('check_hr_then', 'each_refused', 'Nobody'),
        ...chain('tell_stuck', 'each_refused'),
        { id: 'e_stuck_untold', source: 'tell_stuck', target: 'each_refused', type: 'fault', label: 'Not told' },
      ],
    }),
    {
      id: 'get_left', type: 'get_record', label: 'Find Whom a Run Made Left',
      config: { objectName: 'hr_employee', filter: { status: 'left', left_by_run: { $gte: inDays(-30) } }, fields: ['id', 'name', 'dates_key', 'organization_id'], limit: 100_000, outputVariable: 'left' },
    },
    eachOne('each_left', 'left', 'Each of Them', [
      ...findHr('employee'),
      findReachable(HR),
      { id: 'check_hr', type: 'decision', label: 'HR?' },
      {
        id: 'tell_hr', type: 'notify', label: 'Tell HR',
        config: { recipients: [idsOf()], template: 'hr_employee_left', sourceObject: 'hr_employee', sourceId: raw('employee.id'), dedupKey: '{{ employee.id }} {{ employee.dates_key }}', templateData: { employee: raw('employee.name') } },
      },
    ], [
      ...chain('get_hr', 'get_hr_sets', 'get_people', 'check_hr'),
      when('check_hr', 'tell_hr', 'Yes', SOMEBODY),
      otherwise('check_hr', 'each_left_done', 'Nobody'),
      ...chain('tell_hr', 'each_left_done'),
    ]),
    { id: 'end', type: 'end', label: 'End' },
  ] as Automation.Flow['nodes'],
  edges: chain('start', 'get_leaving', 'each', 'get_left', 'each_left', 'end'),
};
