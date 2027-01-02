// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type * as Automation from '@objectstack/spec/automation';
import { SOMEBODY, chain, findReachable, idsOf, otherwise, raw, when } from '../../base/flows/_who';
import { MY_TASKS } from './checklist-notice.flow';

/**
 * A task that is added to a list under way, or given to somebody else there, is told to that person. Before *Start* a task has
 * no `given_key`, so nobody is told. Started and repeated as `./checklist-notice.flow.ts`, and as silent about what it is.
 */
export const TaskGivenNoticeFlow: Automation.Flow = {
  name: 'checklist_task_given_notice',
  label: 'Notice: You Have a New Task',
  description: 'Tell somebody, once, that they were given a task of a checklist under way.',
  type: 'autolaunched',
  status: 'active',
  runAs: 'system',
  variables: [{ name: 'task_id', type: 'text', isInput: true, objectName: 'hr_checklist_task' }],
  nodes: [
    { id: 'start', type: 'start', label: 'Start' },
    { id: 'get_task', type: 'get_record', label: 'Find the Task', config: { objectName: 'hr_checklist_task', filter: { id: raw('vars.task_id') }, fields: ['id', 'owner_id', 'status', 'employee_name', 'given_key', 'given_by'], outputVariable: 'task' } },
    { id: 'check_open', type: 'decision', label: 'Still Open, and Given by Somebody Else?' },
    findReachable('[vars.task.owner_id]'),
    { id: 'check_people', type: 'decision', label: 'Anybody to Tell?' },
    {
      id: 'tell', type: 'notify', label: 'Tell Who Has the Task',
      config: {
        recipients: [idsOf()], template: 'hr_task_given', sourceObject: 'hr_checklist_task', sourceId: raw('vars.task_id'), actionUrl: MY_TASKS,
        dedupKey: '{{ task.given_key }}', templateData: { employee: raw('vars.task.employee_name') },
      },
    },
    { id: 'end', type: 'end', label: 'End' },
  ] as Automation.Flow['nodes'],
  edges: [
    ...chain('start', 'get_task', 'check_open'),
    when('check_open', 'get_people', 'Yes', 'vars.task != null && vars.task.status == "open" && vars.task.given_key != null && vars.task.owner_id != null && vars.task.owner_id != vars.task.given_by'),
    otherwise('check_open', 'end', 'No'),
    ...chain('get_people', 'check_people'),
    when('check_people', 'tell', 'Yes', SOMEBODY),
    otherwise('check_people', 'end', 'Nobody'),
    ...chain('tell', 'end'),
  ] as Automation.Flow['edges'],
};
