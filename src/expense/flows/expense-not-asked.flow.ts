// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { P, cel } from '@objectstack/spec';
import type * as Automation from '@objectstack/spec/automation';

/** As long as in the hooks of the two objects, where a person's Back to Draft waits for it. */
const QUIET = cel`now() - duration("5m")`;

/**
 * A submitted report or travel request that nobody is asked to approve goes back to Draft, and its owner is told (#38).
 *
 * The approval starts once the submission is saved. The platform says so: when the server stops in
 * between, the record is stored and the flow did not run (its guide of flows, "When an after-trigger
 * flow runs"). Nothing starts it later, and the record would wait for nobody.
 *
 * Nobody is asked when the record has no pending approval, and neither the record nor an approval of it has
 * changed for five minutes: an approval that is opening, or going from one step to the next, is left alone.
 *
 * So does one whose approval stopped after a decision, before the next step or the end: its first approver decided, and
 * nobody is asked now. The notice says of both that the approval did not finish.
 *
 * PLATFORM-GAP objectstack-ai/objectstack#48173: when the server stops just after the approval was opened, it is pending
 * and cannot be decided. It looks like one that waits, so it is left alone here, and the owner or an administrator recalls it.
 *
 * ⛔ The approval is not started from here. A request that a schedule opens has no submitter, so the owner could
 * not recall it and would not hear how it ended. They submit again.
 *
 * One record that is refused does not end the run; the next run tries it again.
 */
const notAsked = (name: string, objectName: string, label: string, plural: string, number: string, itsNumber: ReturnType<typeof cel>, template: string): Automation.Flow => ({
  name,
  label: `Nobody Is Asked: ${label}`,
  description: `Every five minutes, move a submitted ${label.toLowerCase()} whose approval is not under way back to Draft, and tell its owner.`,
  type: 'schedule',
  status: 'active',
  runAs: 'system',
  variables: [],
  nodes: [
    { id: 'start', type: 'start', label: 'Start (every five minutes)', config: { schedule: { type: 'cron', expression: '*/5 * * * *', timezone: 'UTC' } } },
    {
      id: 'get_submitted', type: 'get_record', label: `Find the Submitted ${plural}`,
      config: {
        objectName, filter: { status: 'submitted', updated_at: { $lt: QUIET } }, fields: ['id', 'owner_id', number],
        limit: 100_000, outputVariable: 'submitted',
      },
    },
    {
      id: 'each', type: 'loop', label: `Each ${label}`,
      config: {
        collection: cel`vars.submitted`,
        iteratorVariable: 'sent',
        body: {
          nodes: [{
            id: 'one', type: 'try_catch', label: `One ${label}`,
            config: {
              try: {
                nodes: [
                  {
                    id: 'get_approval', type: 'get_record', label: 'Find Its Approval',
                    config: {
                      objectName: 'sys_approval_request',
                      filter: { object_name: objectName, record_id: cel`sent.id`, $or: [{ status: 'pending' }, { updated_at: { $gte: QUIET } }] },
                      fields: ['id'],
                      outputVariable: 'approval',
                    },
                  },
                  { id: 'check_approval', type: 'decision', label: 'Nobody Asked?' },
                  {
                    id: 'back_to_draft', type: 'update_record', label: 'Back to Draft',
                    // Not one that was moved and sent again since the list was read. `multi`: only then is more than the id judged.
                    config: { objectName, filter: { id: cel`sent.id`, status: 'submitted', updated_at: { $lt: QUIET } }, fields: { status: 'draft' }, multi: true },
                  },
                  {
                    id: 'tell', type: 'notify', label: 'Tell the Owner',
                    config: {
                      recipients: [cel`sent.owner_id`], template, sourceObject: objectName, sourceId: cel`sent.id`,
                      templateData: { number: itsNumber },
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
});

export const ExpenseReportNotAskedFlow = notAsked(
  'expense_report_not_asked', 'hr_expense_report', 'Expense Report', 'Expense Reports', 'report_number', cel`sent.report_number`, 'hr_expense_report_back_to_draft',
);
export const ExpenseRequestNotAskedFlow = notAsked(
  'expense_request_not_asked', 'hr_expense_request', 'Travel Request', 'Travel Requests', 'request_number', cel`sent.request_number`, 'hr_expense_request_back_to_draft',
);
