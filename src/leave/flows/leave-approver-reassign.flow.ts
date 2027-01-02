// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { P, cel } from '@objectstack/spec';
import type * as Automation from '@objectstack/spec/automation';

/**
 * An approval that is handed to another person moves *Approver* with it, as for expenses
 * (`../../expense/flows/expense-approver-reassign.flow.ts`): the request opens for who is named there.
 * A step that is handed to a position or an address no user has keeps the approver as it was.
 */
const A_PERSON = P`has(vars.newApprover) && vars.newApprover != null && has(vars.newApprover.id) && vars.newApprover.id != null`;
const NO_PERSON = P`!has(vars.newApprover) || vars.newApprover == null || !has(vars.newApprover.id) || vars.newApprover.id == null`;

export const LeaveApproverReassignFlow: Automation.Flow = {
  name: 'leave_approver_reassign',
  label: 'Leave Approver Follows a Reassign',
  description: 'When the approval of a leave request is handed to another person, write that person into its Approver, so that they can open it.',
  type: 'record_change',
  status: 'active',
  runAs: 'system',
  variables: [],
  nodes: [
    {
      id: 'start', type: 'start', label: 'Start (approval handed over)',
      config: {
        objectName: 'sys_approval_action', triggerType: 'record-after-create',
        condition: P`has(record.action) && record.action == "reassign" && has(record.object_name) && record.object_name == "hr_leave_request"
          && has(record.record_id) && record.record_id != null && record.record_id != ""
          && has(record.reassign_to) && record.reassign_to != null && record.reassign_to != ""`,
      },
    },
    { id: 'get_new_approver', type: 'get_record', label: 'Find the New Approver', config: { objectName: 'sys_user', filter: { id: cel`record.reassign_to` }, outputVariable: 'newApprover' } },
    { id: 'check_person', type: 'decision', label: 'A Person?' },
    { id: 'write_approver', type: 'update_record', label: 'Write the Approver', config: { objectName: 'hr_leave_request', filter: { id: cel`record.record_id` }, fields: { approver: cel`vars.newApprover.id` } } },
    { id: 'end', type: 'end', label: 'End' },
  ],
  edges: [
    { id: 'e_start', source: 'start', target: 'get_new_approver', type: 'default' },
    { id: 'e_found', source: 'get_new_approver', target: 'check_person', type: 'default' },
    { id: 'e_person', source: 'check_person', target: 'write_approver', type: 'conditional', label: 'A person', condition: A_PERSON },
    { id: 'e_no_person', source: 'check_person', target: 'end', type: 'conditional', label: 'No person', condition: NO_PERSON },
    { id: 'e_written', source: 'write_approver', target: 'end', type: 'default' },
  ],
};
