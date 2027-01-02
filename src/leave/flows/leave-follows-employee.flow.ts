// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { P, cel } from '@objectstack/spec';
import type * as Automation from '@objectstack/spec/automation';

const OF_THEM = { employee: cel`record.id` };
const TODAY = cel`isoDate(today())`;
const toOwner = (id: string, label: string, objectName: string) => ({
  id, type: 'update_record', label, config: { objectName, filter: OF_THEM, fields: { owner_id: cel`record.user` }, multi: true },
});

/**
 * When Account or the manager on an employee record changes, the leave follows: everything belongs to the new user, and
 * the new manager reads the requests that are not over. What was over by then stays with the former manager.
 * A run that fails is not repeated; `./leave-nightly.flow.ts` corrects what it left.
 */
export const LeaveFollowsEmployeeFlow: Automation.Flow = {
  name: 'leave_follows_employee',
  label: 'Leave Follows the Employee',
  description: 'When the account or the manager of an employee changes, hand over their requests, documents and balances.',
  type: 'record_change',
  status: 'active',
  runAs: 'system',
  variables: [],
  nodes: [
    { id: 'start', type: 'start', label: 'Start (manager or account changed)', config: { objectName: 'hr_employee', triggerType: 'record-after-update', condition: P`record.manager != previous.manager || record.user != previous.user` } },
    toOwner('requests', 'Update the Requests', 'hr_leave_request'),
    { id: 'manager', type: 'update_record', label: 'Hand Over What Is Not Past', config: { objectName: 'hr_leave_request', filter: { ...OF_THEM, end_date: { $gte: TODAY } }, fields: { manager: cel`record.manager` }, multi: true } },
    toOwner('documents', 'Update the Documents', 'hr_leave_document'),
    toOwner('balances', 'Update the Balances', 'hr_leave_balance'),
    { id: 'end', type: 'end', label: 'End' },
  ],
  edges: [
    { id: 'e_start', source: 'start', target: 'requests', type: 'default' },
    { id: 'e_requests', source: 'requests', target: 'manager', type: 'default' },
    { id: 'e_manager', source: 'manager', target: 'documents', type: 'default' },
    { id: 'e_documents', source: 'documents', target: 'balances', type: 'default' },
    { id: 'e_end', source: 'balances', target: 'end', type: 'default' },
  ],
};
