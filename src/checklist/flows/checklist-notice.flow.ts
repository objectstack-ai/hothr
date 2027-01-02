// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type * as Automation from '@objectstack/spec/automation';
import { SOMEBODY, chain, findReachable, idsOf, otherwise, raw, when } from '../../base/flows/_who';

/** All tasks of a person, also when one of them has gone to somebody else since. */
export const MY_TASKS = '/apps/hr_hothr/hr_checklist_task';

/**
 * A list was started, moved or cancelled: everybody with an open task is told once, however many tasks, but not who did it
 * (docs/phases/06/design.md). Of a cancelled list these are the people whose task was still open.
 *
 * Two flows start this one: `./checklist-tells.flow.ts` at once, and `./checklist-nightly.flow.ts` again, when that one failed. It
 * is a flow of its own so that both share one memory of what was told, which the platform keeps for each step.
 *
 * - ⛔ It names the employee and nothing else: an administrator of the organization, and whoever reads everything by a set of
 *   the platform, can read the platform's log of notices. Whether somebody joins or leaves, the day and the tasks are in no notice.
 * - Who was given a task later than the event is told of the task instead (`./task-given-notice.flow.ts`).
 */
export const ChecklistNoticeFlow: Automation.Flow = {
  name: 'checklist_notice',
  label: 'Notice: Checklist Started, Moved or Cancelled',
  description: 'Tell everybody with an open task, once, that a checklist was started, moved or cancelled.',
  type: 'autolaunched',
  status: 'active',
  runAs: 'system',
  variables: [
    { name: 'list', type: 'text', isInput: true, objectName: 'hr_checklist' },
    { name: 'event_by', type: 'text', isInput: true, objectName: 'sys_user' },
    ...['event', 'event_key', 'event_at'].map((name) => ({ name, type: 'text', isInput: true })),
  ],
  nodes: [
    { id: 'start', type: 'start', label: 'Start' },
    { id: 'get_list', type: 'get_record', label: 'Find the Checklist', config: { objectName: 'hr_checklist', filter: { id: raw('vars.list') }, fields: ['id', 'employee'], outputVariable: 'checklist' } },
    { id: 'get_employee', type: 'get_record', label: 'Find the Employee', config: { objectName: 'hr_employee', filter: { id: raw('vars.checklist.employee') }, fields: ['id', 'name'], outputVariable: 'employee' } },
    { id: 'check_event', type: 'decision', label: 'Was It Cancelled?' },
    {
      id: 'get_open', type: 'get_record', label: 'Find the Open Tasks',
      config: {
        objectName: 'hr_checklist_task', fields: ['id', 'owner_id'], limit: 1000, outputVariable: 'tasks',
        filter: { checklist: raw('vars.list'), status: 'open', $or: [{ given_at: null }, { given_at: { $lt: raw('vars.event_at') } }] },
      },
    },
    { id: 'get_closed', type: 'get_record', label: 'Find the Tasks It Closed', config: { objectName: 'hr_checklist_task', fields: ['id', 'owner_id'], limit: 1000, outputVariable: 'tasks', filter: { checklist: raw('vars.list'), at_cancel: 'open' } } },
    findReachable('vars.tasks.map(t, t.owner_id).filter(u, u != null && u != vars.event_by)'),
    { id: 'check_people', type: 'decision', label: 'Anybody to Tell?' },
    ...(['started', 'moved', 'cancelled'] as const).map((event) => ({
      id: `tell_${event}`, type: 'notify', label: { started: 'Tell That It Started', moved: 'Tell the New Days', cancelled: 'Tell That It Was Cancelled' }[event],
      config: {
        recipients: [idsOf()], template: `hr_tasks_${event}`, sourceObject: 'hr_checklist', sourceId: raw('vars.list'), actionUrl: MY_TASKS,
        dedupKey: '{{ event_key }}', templateData: { employee: raw('vars.employee.name') },
      },
    })),
    { id: 'end', type: 'end', label: 'End' },
  ] as Automation.Flow['nodes'],
  edges: [
    ...chain('start', 'get_list', 'get_employee', 'check_event'),
    when('check_event', 'get_closed', 'Yes', 'vars.event == "cancelled"'),
    otherwise('check_event', 'get_open', 'No'),
    ...chain('get_open', 'get_people', 'check_people'),
    ...chain('get_closed', 'get_people'),
    when('check_people', 'tell_started', 'Started', `${SOMEBODY} && vars.event == "started"`),
    when('check_people', 'tell_moved', 'Moved', `${SOMEBODY} && vars.event == "moved"`),
    when('check_people', 'tell_cancelled', 'Cancelled', `${SOMEBODY} && vars.event == "cancelled"`),
    otherwise('check_people', 'end', 'Nobody'),
    ...chain('tell_started', 'end'), ...chain('tell_moved', 'end'), ...chain('tell_cancelled', 'end'),
  ] as Automation.Flow['edges'],
};

/** What the notice is told of a list, from a variable that holds it. */
export const eventOf = (list: string) => ({ list: raw(`${list}.id`), ...Object.fromEntries(['event', 'event_key', 'event_at', 'event_by'].map((f) => [f, raw(`${list}.${f}`)])) });
