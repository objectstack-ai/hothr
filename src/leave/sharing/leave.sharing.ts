// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { P } from '@objectstack/spec';

const share = (name: string, label: string, field: string) => ({
  name, label, object: 'hr_leave_request', type: 'criteria' as const, condition: P`record.status != "draft"`,
  accessLevel: 'read' as const, sharedWith: { type: 'field' as const, value: field },
});

/** A request that was sent is read by who decides it, and by the manager of the person. Not a balance, and not a document. */
export const LeaveApproverReadSharingRule = share('leave_approver_read', 'Leave Requests: Read by Their Approver', 'approver');
export const LeaveManagerReadSharingRule = share('leave_manager_read', 'Leave Requests: Read by the Manager', 'manager');
