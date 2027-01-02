// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type * as Automation from '@objectstack/spec/automation';
import { HR, SOMEBODY, chain, findHr, findReachable, idsOf, otherwise, raw, when } from '../../base/flows/_who';

/**
 * Somebody left who still has open tasks, on whosever list: HR is told how many, once, and gives them to others.
 * Only those of lists that were started are counted: no other has an owner, and the number is in the platform's log of notices.
 */
export const LeaverTasksNoticeFlow: Automation.Flow = {
  name: 'checklist_leaver_notice',
  label: 'Notice: Who Left Still Has Tasks',
  description: 'Tell HR how many open tasks somebody has who left.',
  type: 'autolaunched',
  status: 'active',
  runAs: 'system',
  variables: [{ name: 'employee_id', type: 'text', isInput: true, objectName: 'hr_employee' }],
  nodes: [
    { id: 'start', type: 'start', label: 'Start' },
    { id: 'get_employee', type: 'get_record', label: 'Find the Employee', config: { objectName: 'hr_employee', filter: { id: raw('vars.employee_id') }, fields: ['id', 'name', 'user', 'status', 'dates_key', 'organization_id'], outputVariable: 'employee' } },
    { id: 'check_left', type: 'decision', label: 'Left, and Has an Account?' },
    { id: 'get_tasks', type: 'get_record', label: 'Find Their Open Tasks', config: { objectName: 'hr_checklist_task', filter: { owner_id: raw('vars.employee.user'), status: 'open' }, fields: ['id'], limit: 1000, outputVariable: 'tasks' } },
    { id: 'check_tasks', type: 'decision', label: 'Any?' },
    ...findHr('vars.employee'),
    findReachable(HR),
    { id: 'check_people', type: 'decision', label: 'HR?' },
    {
      id: 'tell', type: 'notify', label: 'Tell HR',
      config: {
        recipients: [idsOf()], template: 'hr_leaver_tasks', sourceObject: 'hr_employee', sourceId: raw('vars.employee_id'), actionUrl: '/apps/hr_hothr/hr_checklist_task',
        dedupKey: '{{ employee.id }} {{ employee.dates_key }}', templateData: { employee: raw('vars.employee.name'), open: raw('string(size(vars.tasks))') },
      },
    },
    { id: 'end', type: 'end', label: 'End' },
  ] as Automation.Flow['nodes'],
  edges: [
    ...chain('start', 'get_employee', 'check_left'),
    when('check_left', 'get_tasks', 'Yes', 'vars.employee != null && vars.employee.status == "left" && vars.employee.user != null'),
    otherwise('check_left', 'end', 'No'),
    ...chain('get_tasks', 'check_tasks'),
    when('check_tasks', 'get_hr', 'Yes', 'size(vars.tasks) > 0'),
    otherwise('check_tasks', 'end', 'None'),
    ...chain('get_hr', 'get_hr_sets', 'get_people', 'check_people'),
    when('check_people', 'tell', 'Yes', SOMEBODY),
    otherwise('check_people', 'end', 'Nobody'),
    ...chain('tell', 'end'),
  ] as Automation.Flow['edges'],
};
