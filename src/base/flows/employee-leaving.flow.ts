// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type * as Automation from '@objectstack/spec/automation';
import { chain, day, raw } from './_who';

const ENTERED = `(record.status == "active" && record.planned_last_day != null && (previous == null || previous.planned_last_day == null || isoDate(date(record.planned_last_day)) != isoDate(date(previous.planned_last_day))))`;
const LEFT = `(record.status == "left" && previous != null && previous.status == "active")`;

/**
 * HR enters or changes a planned last day, or sets somebody to Left: who depends on them
 * (`./employee-dependents-notice.flow.ts`). HR is told at once. The administrators are
 * told seven days before the day, by the nightly run, and here when somebody is Left
 * already: of a day of which they heard before they hear nothing again.
 *
 * What the nightly run changes names no user, and has told the administrators itself.
 */
export const EmployeeLeavingFlow: Automation.Flow = {
  name: 'employee_leaving',
  label: 'Somebody Leaves: Who Depends on Them',
  description: 'When a planned last day is entered or changed, or somebody is set to Left, tell HR, and the administrators once they are Left, who depends on that person.',
  type: 'record_change',
  status: 'active',
  runAs: 'system',
  variables: [],
  nodes: [
    {
      id: 'start', type: 'start', label: 'Start (Planned Last Day or Left)',
      config: { objectName: 'hr_employee', triggerType: 'record-after-write', condition: raw(`current_user != null && (${ENTERED} || ${LEFT})`) },
    },
    {
      id: 'tell', type: 'subflow', label: 'Tell Who Depends on Them',
      config: {
        flowName: 'employee_dependents_notice',
        input: {
          employee_id: raw('record.id'),
          day: raw(`record.status == "left" ? ${day('record.last_day').source} : ${day('record.planned_last_day').source}`),
          // Who entered a planned day before told HR then.
          to_hr: raw('record.status == "active" || previous.planned_last_day == null'),
          to_admins: raw('record.status == "left"'),
        },
      },
    },
    { id: 'end', type: 'end', label: 'End' },
  ] as Automation.Flow['nodes'],
  edges: chain('start', 'tell', 'end'),
};
