// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type * as Automation from '@objectstack/spec/automation';
import { chain, raw } from '../../base/flows/_who';

/**
 * Somebody became Left: HR is told how many open tasks they have (`./leaver-tasks-notice.flow.ts`). Whom the nightly
 * run sets to Left, and what fails, is told by `./checklist-nightly.flow.ts`.
 */
export const ChecklistLeaverFlow: Automation.Flow = {
  name: 'checklist_leaver',
  label: 'Somebody Left: Their Own Tasks',
  description: 'When an employee is set to Left, tell HR how many open tasks they have.',
  type: 'record_change',
  status: 'active',
  runAs: 'system',
  variables: [],
  nodes: [
    { id: 'start', type: 'start', label: 'Start (set to Left)', config: { objectName: 'hr_employee', triggerType: 'record-after-update', condition: raw('current_user != null && record.status == "left" && previous.status != "left"') } },
    { id: 'tell_hr', type: 'subflow', label: 'Tell HR of Their Tasks', config: { flowName: 'checklist_leaver_notice', input: { employee_id: raw('record.id') } } },
    { id: 'end', type: 'end', label: 'End' },
  ] as Automation.Flow['nodes'],
  edges: chain('start', 'tell_hr', 'end'),
};
