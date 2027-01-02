// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { cel } from '@objectstack/spec';
import type * as Automation from '@objectstack/spec/automation';
import { HR, NIGHTLY, SOMEBODY, chain, day, eachOne, findHr, findReachable, idsOf, inDays, otherwise, raw, when } from './_who';

/**
 * How long the data of people who left are kept (docs/phases/06/design.md): who left and
 * has no Keep Data Until gets one, once the company has set the months. The run writes the
 * owner, which `../objects/employee.hook.ts` replaces, and the date is filled by
 * `../objects/employee_dates.hook.ts` from what is stored at that moment: a date that HR
 * enters meanwhile stays.
 */
export const EmployeeKeepDataNightlyFlow: Automation.Flow = {
  name: 'employee_keep_data_nightly',
  label: 'Nightly: Keep Data Until',
  description: 'Each night, fill Keep Data Until of people who left and have none, when the company has set the months.',
  type: 'schedule',
  status: 'active',
  runAs: 'system',
  variables: [],
  nodes: [
    NIGHTLY,
    {
      id: 'get_open', type: 'get_record', label: 'Find Who Has No Date',
      config: { objectName: 'hr_employee', filter: { status: 'left', keep_data_until: null, last_day: { $ne: null } }, fields: ['id', 'user', 'organization_id'], limit: 100_000, outputVariable: 'open' },
    },
    eachOne('each', 'open', 'Each of Them', [
      { id: 'get_setting', type: 'get_record', label: 'Read the HR Settings', config: { objectName: 'hr_setting', filter: { organization_id: raw('employee.organization_id') }, outputVariable: 'setting' } },
      { id: 'check_months', type: 'decision', label: 'Are the Months Set?' },
      { id: 'fill', type: 'update_record', label: 'Fill the Date', config: { objectName: 'hr_employee', filter: { id: raw('employee.id') }, fields: { owner_id: raw('employee.user') } } },
    ], [
      ...chain('get_setting', 'check_months'),
      when('check_months', 'fill', 'Yes', 'vars.setting != null && vars.setting.keep_data_months != null'),
      otherwise('check_months', 'done', 'No'),
      ...chain('fill', 'done'),
    ]),
    { id: 'end', type: 'end', label: 'End' },
  ] as Automation.Flow['nodes'],
  edges: chain('start', 'get_open', 'each', 'end'),
};

/**
 * Once that day is over HR is told, and again when the platform has forgotten the notice,
 * after about 90 days, until Data Reviewed On is filled. ⛔ Nothing is deleted by itself.
 */
export const EmployeeDataReviewNoticeFlow: Automation.Flow = {
  name: 'employee_data_review_notice',
  label: 'Nightly: Data to Review',
  description: 'Each night, tell HR when the time to keep the data of somebody who left is over and nobody has reviewed them.',
  type: 'schedule',
  status: 'active',
  runAs: 'system',
  variables: [],
  nodes: [
    NIGHTLY,
    {
      id: 'get_over', type: 'get_record', label: 'Find Whose Day Is Over',
      config: { objectName: 'hr_employee', filter: { status: 'left', keep_data_until: { $lt: inDays(0) }, data_reviewed_on: null }, fields: ['id', 'name', 'keep_data_until', 'organization_id'], limit: 100_000, outputVariable: 'over' },
    },
    eachOne('each', 'over', 'Each of Them', [
      ...findHr('employee'),
      findReachable(HR),
      { id: 'check_hr', type: 'decision', label: 'HR?' },
      {
        id: 'tell', type: 'notify', label: 'Tell HR',
        config: {
          recipients: [idsOf()], template: 'hr_employee_data_review', sourceObject: 'hr_employee', sourceId: cel`employee.id`,
          dedupKey: '{{ employee.id }} {{ employee.keep_data_until | date:iso }}',
          templateData: { employee: cel`employee.name`, day: day('employee.keep_data_until') },
        },
      },
    ], [
      ...chain('get_hr', 'get_hr_sets', 'get_people', 'check_hr'),
      when('check_hr', 'tell', 'Yes', SOMEBODY),
      otherwise('check_hr', 'done', 'Nobody'),
      ...chain('tell', 'done'),
    ]),
    { id: 'end', type: 'end', label: 'End' },
  ] as Automation.Flow['nodes'],
  edges: chain('start', 'get_over', 'each', 'end'),
};
