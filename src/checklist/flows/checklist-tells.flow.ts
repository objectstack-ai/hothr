// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type * as Automation from '@objectstack/spec/automation';
import { chain, raw } from '../../base/flows/_who';
import { eventOf } from './checklist-notice.flow';

/**
 * At once, when a hook has written the key of something to tell. ⛔ Before *Start* there is no key, and so no run in the
 * platform's log. Not for what the nightly run writes: that names no user, and tells it itself.
 */
const tells = (name: string, label: string, description: string, objectName: string, field: string, from: string, flowName: string, step: string, input: Record<string, unknown>): Automation.Flow => ({
  name,
  label,
  description,
  type: 'record_change',
  status: 'active',
  runAs: 'system',
  variables: [],
  nodes: [
    { id: 'start', type: 'start', label: from, config: { objectName, triggerType: 'record-after-write', condition: raw(`current_user != null && record.${field} != null && (previous == null || record.${field} != previous.${field})`) } },
    { id: 'tell', type: 'subflow', label: step, config: { flowName, input } },
    { id: 'end', type: 'end', label: 'End' },
  ] as Automation.Flow['nodes'],
  edges: chain('start', 'tell', 'end'),
});

export const ChecklistTellsFlow = tells(
  'checklist_tells', 'Checklist Started, Moved or Cancelled', 'When a checklist is started, moved or cancelled, tell everybody with an open task.',
  'hr_checklist', 'event_key', 'Start (started, moved or cancelled)', 'checklist_notice', 'Tell Everybody With an Open Task', eventOf('record'),
);
export const TaskGivenTellsFlow = tells(
  'checklist_task_given', 'Task Given to Somebody', 'When a task of a checklist under way is added or given to another person, tell that person.',
  'hr_checklist_task', 'given_key', 'Start (task given)', 'checklist_task_given_notice', 'Tell Who Has the Task', { task_id: raw('record.id') },
);
