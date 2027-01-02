// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type * as Automation from '@objectstack/spec/automation';
import { NIGHTLY, chain, eachOne, findReachable, inDays, raw } from '../../base/flows/_who';
import { MY_TASKS, eventOf } from './checklist-notice.flow';

const subflow = (id: string, label: string, flowName: string, input: Record<string, unknown>) => ({ id, type: 'subflow', label, config: { flowName, input } });

/**
 * What fails after a change, in a flow or in `../../base/objects/employee_checklists.hook.ts`, is not repeated by the platform. So each night:
 *
 * - every list under way follows its employee again. Who changed the record is not known then, and everybody is told.
 *   ⛔ Not one that is prepared: the platform's log of runs counts what each step read and wrote, and so would tell of it.
 *   *Start* compares that one (`../objects/checklist.hook.ts`);
 * - what was to be told in the last 30 days is told again. The platform remembers what was sent, so only what was lost goes out;
 * - HR is told of everybody who left in the last 60 days and has open tasks, once.
 *
 * One that fails does not end the run; the next night tries it again.
 */
export const ChecklistNightlyFlow: Automation.Flow = {
  name: 'checklist_nightly',
  label: 'Nightly Check of the Checklists',
  description: 'Each night, compare the checklists with the employee records, and send what was not told.',
  type: 'schedule',
  status: 'active',
  runAs: 'system',
  variables: [],
  nodes: [
    // An hour after the run that sets people to Left (`../../base/flows/employee-leaving-nightly.flow.ts`), so that HR hears of their tasks in the same night.
    { ...NIGHTLY, config: { schedule: { ...NIGHTLY.config.schedule, expression: '0 21 * * *' } } },
    { id: 'get_lists', type: 'get_record', label: 'Find the Checklists Under Way', config: { objectName: 'hr_checklist', filter: { status: 'under_way' }, fields: ['id'], limit: 100_000, outputVariable: 'lists' } },
    eachOne('follow', 'lists', 'Each Checklist', [
      { id: 'compare', type: 'update_record', label: 'Compare It With the Employee', config: { objectName: 'hr_checklist', filter: { id: raw('checklist.id') }, fields: { follow_by: null } } },
    ], chain('compare', 'follow_done'), undefined, { variable: 'checklist', label: 'One Checklist' }),
    { id: 'get_events', type: 'get_record', label: 'Find What Happened to Checklists', config: { objectName: 'hr_checklist', filter: { event_at: { $gte: inDays(-30) } }, fields: ['id', 'event', 'event_key', 'event_at', 'event_by'], limit: 100_000, outputVariable: 'events' } },
    eachOne('event', 'events', 'Each Checklist', [
      subflow('tell_event', 'Tell Everybody With an Open Task', 'checklist_notice', eventOf('checklist')),
    ], chain('tell_event', 'event_done'), undefined, { variable: 'checklist', label: 'One Checklist' }),
    { id: 'get_given', type: 'get_record', label: 'Find the Tasks That Were Given', config: { objectName: 'hr_checklist_task', filter: { status: 'open', given_key: { $ne: null }, given_at: { $gte: inDays(-30) } }, fields: ['id'], limit: 100_000, outputVariable: 'given' } },
    eachOne('give', 'given', 'Each Task', [
      subflow('tell_given', 'Tell Who Has the Task', 'checklist_task_given_notice', { task_id: raw('task.id') }),
    ], chain('tell_given', 'give_done'), undefined, { variable: 'task', label: 'One Task' }),
    { id: 'get_open', type: 'get_record', label: 'Find the Open Tasks', config: { objectName: 'hr_checklist_task', filter: { status: 'open', owner_id: { $ne: null } }, fields: ['id', 'owner_id'], limit: 100_000, outputVariable: 'open' } },
    { id: 'get_leavers', type: 'get_record', label: 'Find Who of Them Left', config: { objectName: 'hr_employee', filter: { status: 'left', last_day: { $gte: inDays(-60) }, user: { $in: raw('["none"] + vars.open.map(t, t.owner_id)') } }, fields: ['id'], limit: 100_000, outputVariable: 'leavers' } },
    eachOne('leaver', 'leavers', 'Each of Them', [
      subflow('tell_leaver', 'Tell HR of Their Tasks', 'checklist_leaver_notice', { employee_id: raw('employee.id') }),
    ], chain('tell_leaver', 'leaver_done')),
    { id: 'end', type: 'end', label: 'End' },
  ] as Automation.Flow['nodes'],
  edges: chain('start', 'get_lists', 'follow', 'get_events', 'event', 'get_given', 'give', 'get_open', 'get_leavers', 'leaver', 'end'),
};

const LEFT_DAYS = 'daysBetween(today(), date(t.due_on))';
const everybody = findReachable(`vars.due.filter(t, ${LEFT_DAYS} == 1 || ${LEFT_DAYS} % 7 == 0).map(t, t.owner_id)`);

/**
 * On the day before a task is due, and every seven days once it is late: one reminder per person and day, however many tasks.
 * It names nobody. It is a flow of its own, so that a fault in the check above keeps no reminder back.
 */
export const ChecklistRemindersFlow: Automation.Flow = {
  name: 'checklist_reminders',
  label: 'Nightly: Reminders of Tasks',
  description: 'Each night, remind everybody of their tasks that are due tomorrow, and every seven days of those that are late.',
  type: 'schedule',
  status: 'active',
  runAs: 'system',
  variables: [],
  nodes: [
    NIGHTLY,
    {
      id: 'get_due', type: 'get_record', label: 'Find the Tasks Due Tomorrow, or Late',
      config: { objectName: 'hr_checklist_task', filter: { status: 'open', owner_id: { $ne: null }, $or: [{ due_on: { $gte: inDays(1), $lte: inDays(1) } }, { due_on: { $lt: inDays(0) } }] }, fields: ['id', 'owner_id', 'due_on'], limit: 100_000, outputVariable: 'due' },
    },
    { id: 'set_today', type: 'assignment', label: 'The Day of This Run', config: { assignments: { today: inDays(0) } } },
    { ...everybody, config: { ...everybody.config, limit: 100_000 } },
    eachOne('each', 'people', 'Each Person', [
      {
        id: 'remind', type: 'notify', label: 'Remind Them',
        config: {
          recipients: [raw('person.id')], template: 'hr_tasks_due', sourceObject: 'hr_checklist_task', sourceId: raw('vars.due.filter(t, t.owner_id == person.id)[0].id'), actionUrl: MY_TASKS,
          dedupKey: '{{ person.id }} {{ today }}',
        },
      },
    ], chain('remind', 'each_done'), undefined, { variable: 'person', label: 'One Person' }),
    { id: 'end', type: 'end', label: 'End' },
  ] as Automation.Flow['nodes'],
  edges: chain('start', 'get_due', 'set_today', 'get_people', 'each', 'end'),
};
