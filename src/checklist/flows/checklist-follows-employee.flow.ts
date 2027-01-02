// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type * as Automation from '@objectstack/spec/automation';
import { chain, otherwise, raw, when } from '../../base/flows/_who';

const CHANGED = ['name', 'user', 'hire_date', 'planned_last_day', 'last_day', 'status'].map((f) => `record.${f} != previous.${f}`).join(' || ');

/**
 * The name, the account, the first or the last day, or the status of an employee changed: their lists that are not finished follow. This flow only says
 * who changed the record; what follows from it is decided by the hook of the list, which reads the employee again
 * (`../objects/checklist.hook.ts`). What a failed run leaves is made good by `./checklist-nightly.flow.ts`.
 *
 * ⛔ One step for each kind, and no loop over the lists that were found: the platform's log of runs counts the turns of a loop, and would show that there is
 * a list that is being prepared.
 */
const follow = (kind: 'joining' | 'leaving', label: string) => ({
  id: kind, type: 'update_record', label,
  config: { objectName: 'hr_checklist', filter: { employee: raw('record.id'), kind, status: { $in: ['preparing', 'under_way'] } }, fields: { follow_by: raw('record.updated_by') }, multi: true },
});

export const ChecklistFollowsEmployeeFlow: Automation.Flow = {
  name: 'checklist_follows_employee',
  label: 'Checklists Follow the Employee',
  description: 'When the name, the account, the first or last day or the status of an employee changes, move, hand over or cancel their checklists that are not finished, and tell HR which tasks somebody has who left.',
  type: 'record_change',
  status: 'active',
  runAs: 'system',
  variables: [],
  nodes: [
    { id: 'start', type: 'start', label: 'Start (name, account, days or status changed)', config: { objectName: 'hr_employee', triggerType: 'record-after-update', condition: raw(CHANGED) } },
    follow('joining', 'The List for Joining'),
    follow('leaving', 'The List for Leaving'),
    { id: 'check_left', type: 'decision', label: 'Have They Left?' },
    { id: 'tell_hr', type: 'subflow', label: 'Tell HR of Their Own Tasks', config: { flowName: 'checklist_leaver_notice', input: { employee_id: raw('record.id') } } },
    { id: 'end', type: 'end', label: 'End' },
  ] as Automation.Flow['nodes'],
  edges: [
    ...chain('start', 'joining', 'leaving', 'check_left'),
    // One list that cannot follow does not stop the rest.
    { id: 'e_joining_failed', source: 'joining', target: 'leaving', type: 'fault', label: 'Left for the night' },
    { id: 'e_leaving_failed', source: 'leaving', target: 'check_left', type: 'fault', label: 'Left for the night' },
    when('check_left', 'tell_hr', 'Yes', 'record.status == "left" && previous.status != "left"'),
    otherwise('check_left', 'end', 'No'),
    ...chain('tell_hr', 'end'),
  ] as Automation.Flow['edges'],
};
