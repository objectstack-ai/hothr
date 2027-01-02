// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { P, cel } from '@objectstack/spec';
import type * as Automation from '@objectstack/spec/automation';

/**
 * An approved leave that is cancelled or ended early is told to the employee and their manager, but not to the one
 * of them who did it. It names the person and the days, ⛔ never the kind of leave.
 *
 * Ended early is seen by `ended_as`, which the hook writes once, after the days are counted again.
 */
const notice = (name: string, label: string, description: string, from: string, condition: ReturnType<typeof P>, template: string, data: Record<string, ReturnType<typeof cel>>): Automation.Flow => ({
  name,
  label,
  description,
  type: 'record_change',
  status: 'active',
  runAs: 'system',
  variables: [],
  nodes: [
    { id: 'start', type: 'start', label: from, config: { objectName: 'hr_leave_request', triggerType: 'record-after-update', condition } },
    {
      id: 'tell', type: 'notify', label: 'Tell the Employee and the Manager',
      config: {
        recipients: [cel`[record.owner_id, record.manager].filter(u, u != null && u != record.updated_by)`],
        template, sourceObject: 'hr_leave_request', sourceId: cel`record.id`,
        templateData: { employee: cel`record.employee_name`, from: cel`record.start_date`, until: cel`record.end_date`, ...data },
      },
    },
    { id: 'end', type: 'end', label: 'End' },
  ],
  edges: [
    { id: 'e_start', source: 'start', target: 'tell', type: 'default' },
    { id: 'e_end', source: 'tell', target: 'end', type: 'default' },
  ],
});

export const LeaveCancelledNoticeFlow = notice(
  'leave_cancelled_notice', 'Notice: Leave Cancelled', 'Tell the employee and the manager that an approved leave was cancelled.', 'Start (leave cancelled)',
  P`previous.status == "approved" && record.status == "cancelled"`, 'hr_leave_cancelled', {},
);
export const LeaveEndedEarlyNoticeFlow = notice(
  'leave_ended_early_notice', 'Notice: Leave Ended Early', 'Tell the employee and the manager that the end or the days of an approved leave changed.', 'Start (end or days of an approved leave changed)',
  P`previous.status == "approved" && record.status == "approved" && has(record.ended_as) && record.ended_as != null
    && (!has(previous.ended_as) || record.ended_as != previous.ended_as)`, 'hr_leave_ended_early', { days: cel`record.days` },
);
