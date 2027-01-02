// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { P, cel } from '@objectstack/spec';
import type * as Automation from '@objectstack/spec/automation';

export const LeaveFollowsEmployeeFlow: Automation.Flow = {
  name: 'leave_follows_employee', label: 'Leave Follows the Employee', description: 'Another manager or account: requests and balances follow.', type: 'record_change', status: 'active', runAs: 'system', variables: [],
  nodes: [
    { id: 'start', type: 'start', label: 'Start', config: { objectName: 'hr_employee', triggerType: 'record-after-update', condition: P`record.manager != previous.manager || record.user != previous.user` } },
    { id: 'requests', type: 'update_record', label: 'Update the Requests', config: { objectName: 'hr_leave_request', filter: { employee: cel`record.id` }, fields: { owner_id: cel`record.user` }, multi: true } },
    { id: 'manager', type: 'update_record', label: 'Hand Over What Is Not Past', config: { objectName: 'hr_leave_request', filter: { employee: cel`record.id`, end_date: { $gte: cel`isoDate(today())` } }, fields: { manager: cel`record.manager` }, multi: true } },
    { id: 'documents', type: 'update_record', label: 'Update the Documents', config: { objectName: 'hr_leave_document', filter: { employee: cel`record.id` }, fields: { owner_id: cel`record.user` }, multi: true } },
    { id: 'balances', type: 'update_record', label: 'Update the Balances', config: { objectName: 'hr_leave_balance', filter: { employee: cel`record.id` }, fields: { owner_id: cel`record.user` }, multi: true } },
    { id: 'end', type: 'end', label: 'End' },
  ] as Automation.Flow['nodes'],
  edges: [{ id: 'a', source: 'start', target: 'requests', type: 'default' }, { id: 'b', source: 'requests', target: 'manager', type: 'default' }, { id: 'b2', source: 'manager', target: 'documents', type: 'default' }, { id: 'b3', source: 'documents', target: 'balances', type: 'default' }, { id: 'c', source: 'balances', target: 'end', type: 'default' }],
};
