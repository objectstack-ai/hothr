// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { P, cel } from '@objectstack/spec';
import type * as Automation from '@objectstack/spec/automation';

/** As long as in the hook of the request, where a person's Back to Draft waits for it. */
const QUIET = cel`now() - duration("5m")`;

/**
 * A submitted leave request that nobody is asked to approve goes back to Draft, and who sent it is told. Why, and what
 * it leaves alone, is at `../../expense/flows/expense-not-asked.flow.ts`, which does the same for expenses (#38).
 */
export const LeaveRequestNotAskedFlow: Automation.Flow = {
  name: 'leave_request_not_asked',
  label: 'Nobody Is Asked: Leave Request',
  description: 'Every five minutes, move a submitted leave request whose approval is not under way back to Draft, and tell who sent it.',
  type: 'schedule',
  status: 'active',
  runAs: 'system',
  variables: [],
  nodes: [
    { id: 'start', type: 'start', label: 'Start (every five minutes)', config: { schedule: { type: 'cron', expression: '*/5 * * * *', timezone: 'UTC' } } },
    {
      id: 'get_submitted', type: 'get_record', label: 'Find the Submitted Requests',
      config: {
        objectName: 'hr_leave_request', filter: { status: 'submitted', updated_at: { $lt: QUIET } }, fields: ['id', 'submitted_by', 'employee_name', 'start_date', 'end_date'],
        limit: 100_000, outputVariable: 'submitted',
      },
    },
    {
      id: 'each', type: 'loop', label: 'Each Request',
      config: {
        collection: cel`vars.submitted`,
        iteratorVariable: 'sent',
        body: {
          nodes: [{
            id: 'one', type: 'try_catch', label: 'One Request',
            config: {
              try: {
                nodes: [
                  {
                    id: 'get_approval', type: 'get_record', label: 'Find Its Approval',
                    config: {
                      objectName: 'sys_approval_request',
                      filter: { object_name: 'hr_leave_request', record_id: cel`sent.id`, $or: [{ status: 'pending' }, { updated_at: { $gte: QUIET } }] },
                      fields: ['id'],
                      outputVariable: 'approval',
                    },
                  },
                  { id: 'check_approval', type: 'decision', label: 'Nobody Asked?' },
                  {
                    id: 'back_to_draft', type: 'update_record', label: 'Back to Draft',
                    // Not one that was moved and sent again since the list was read. `multi`: only then is more than the id judged.
                    config: { objectName: 'hr_leave_request', filter: { id: cel`sent.id`, status: 'submitted', updated_at: { $lt: QUIET } }, fields: { status: 'draft' }, multi: true },
                  },
                  {
                    id: 'tell', type: 'notify', label: 'Tell Who Sent It',
                    config: {
                      recipients: [cel`sent.submitted_by`], template: 'hr_leave_back_to_draft', sourceObject: 'hr_leave_request', sourceId: cel`sent.id`,
                      templateData: { employee: cel`sent.employee_name`, from: cel`sent.start_date`, until: cel`sent.end_date` },
                    },
                  },
                  { id: 'done', type: 'assignment', label: 'Done', config: { assignments: { checked: true } } },
                ],
                edges: [
                  { id: 'e_approval', source: 'get_approval', target: 'check_approval', type: 'default' },
                  { id: 'e_nobody', source: 'check_approval', target: 'back_to_draft', type: 'conditional', label: 'Nobody', condition: P`!has(vars.approval) || vars.approval == null` },
                  { id: 'e_somebody', source: 'check_approval', target: 'done', type: 'default', isDefault: true, label: 'Somebody' },
                  { id: 'e_tell', source: 'back_to_draft', target: 'tell', type: 'conditional', label: 'Moved', condition: P`vars.back_to_draft.result == 1` },
                  { id: 'e_moved_on', source: 'back_to_draft', target: 'done', type: 'default', isDefault: true, label: 'Sent again meanwhile' },
                  { id: 'e_told', source: 'tell', target: 'done', type: 'default' },
                ],
              },
              catch: { nodes: [{ id: 'refused', type: 'assignment', label: 'Left for the Next Run', config: { assignments: { checked: false } } }], edges: [] },
            },
          }],
          edges: [],
        },
      },
    },
    { id: 'end', type: 'end', label: 'End' },
  ],
  edges: [
    { id: 'e_start', source: 'start', target: 'get_submitted', type: 'default' },
    { id: 'e_submitted', source: 'get_submitted', target: 'each', type: 'default' },
    { id: 'e_end', source: 'each', target: 'end', type: 'default' },
  ],
};
