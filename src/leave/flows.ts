// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { P, cel } from '@objectstack/spec';
import type * as Automation from '@objectstack/spec/automation';
const HAS = P`has(vars.managerRecord) && vars.managerRecord != null && has(vars.managerRecord.id) && vars.managerRecord.id != null && (!has(vars.managerRecord.banned) || vars.managerRecord.banned != true)`;
const NONE = P`!has(vars.managerRecord) || vars.managerRecord == null || !has(vars.managerRecord.id) || vars.managerRecord.id == null || (has(vars.managerRecord.banned) && vars.managerRecord.banned == true)`;
const RECALLED = P`has(vars.approver_review) && has(vars.approver_review.decision) && vars.approver_review.decision == "recall"`;
const NOT_RECALLED = P`!has(vars.approver_review) || !has(vars.approver_review.decision) || vars.approver_review.decision != "recall"`;
const set = (id: string, label: string, status: string) => ({ id, type: 'update_record', label, config: { objectName: 'hr_leave_request', filter: { id: cel`record.id` }, fields: { status } } });
export const LeaveApprovalFlow: Automation.Flow = {
  name: 'leave_request_approval', label: 'Leave Request Approval', description: 'The manager decides; HR when there is none.', type: 'record_change', status: 'active', runAs: 'system', variables: [],
  nodes: [
    { id: 'start', type: 'start', label: 'Start', config: { objectName: 'hr_leave_request', triggerType: 'record-after-update', condition: P`record.status == "submitted" && previous.status != "submitted"` } },
    { id: 'get_employee', type: 'get_record', label: 'Get the Employee', config: { objectName: 'hr_employee', filter: { id: cel`record.employee` }, outputVariable: 'employee' } },
    { id: 'get_user', type: 'get_record', label: 'Get Their User', config: { objectName: 'sys_user', filter: { id: cel`coalesce(vars.employee.user, "none")` }, outputVariable: 'ownerRecord' } },
    { id: 'get_sender', type: 'get_record', label: 'Get the Sender', config: { objectName: 'sys_user', filter: { id: cel`coalesce(record.submitted_by, "none")` }, outputVariable: 'sender' } },
    { id: 'get_manager', type: 'get_record', label: 'Get the Manager', config: { objectName: 'sys_user', outputVariable: 'managerRecord', filter: { id: cel`coalesce((vars.employee.user != null ? (has(vars.ownerRecord) && vars.ownerRecord != null ? vars.ownerRecord.manager_id : null) : vars.employee.manager) != record.submitted_by ? (vars.employee.user != null ? vars.ownerRecord.manager_id : vars.employee.manager) : vars.sender.manager_id, "none")` } } },
    { id: 'check_manager', type: 'decision', label: 'Has a Manager?' },
    { id: 'stamp', type: 'update_record', label: 'Stamp the Approver', config: { objectName: 'hr_leave_request', filter: { id: cel`record.id` }, fields: { approver: cel`vars.managerRecord.id` } } },
    { id: 'approver_review', type: 'approval', label: 'Manager Review', config: { restorePriorValues: false, approvers: [{ type: 'field', value: 'approver' }], excludeSubmitter: true, excludeUsersInFields: ['owner_id', 'submitted_by'], onEmptyApprovers: 'fallback', fallbackApprovers: [{ type: 'position', value: 'hr_specialist' }], behavior: 'first_response', lockRecord: true } },
    set('mark_approved', 'Mark Approved', 'approved'), set('mark_rejected', 'Mark Rejected', 'rejected'), set('back_to_draft', 'Back to Draft', 'draft'),
    { id: 'get_reports', type: 'get_record', label: 'Does Anybody Report to Them?', config: { objectName: 'sys_user', filter: { manager_id: cel`coalesce(vars.employee.user, "none")` }, outputVariable: 'report' } },
    { id: 'check_reports', type: 'decision', label: 'A Manager?' },
    { id: 'remind', type: 'notify', label: 'Name a Substitute', config: { recipients: [cel`vars.employee.user`], title: 'Name who approves while you are away', message: 'Your leave is approved and people report to you. Set a substitute under Account, Out of Office.', sourceObject: 'hr_leave_request', sourceId: cel`record.id` } },
    { id: 'end', type: 'end', label: 'End' },
  ] as Automation.Flow['nodes'],
  edges: [
    { id: 'a', source: 'start', target: 'get_employee', type: 'default' }, { id: 'b', source: 'get_employee', target: 'get_user', type: 'default' },
    { id: 'c', source: 'get_user', target: 'get_sender', type: 'default' }, { id: 'd', source: 'get_sender', target: 'get_manager', type: 'default' },
    { id: 'e', source: 'get_manager', target: 'check_manager', type: 'default' },
    { id: 'f', source: 'check_manager', target: 'stamp', type: 'conditional', label: 'Yes', condition: HAS }, { id: 'g', source: 'check_manager', target: 'approver_review', type: 'conditional', label: 'No', condition: NONE },
    { id: 'h', source: 'stamp', target: 'approver_review', type: 'default' },
    { id: 'i', source: 'approver_review', target: 'mark_approved', type: 'default', label: 'approve' },
    { id: 'j', source: 'approver_review', target: 'mark_rejected', type: 'conditional', label: 'reject', condition: NOT_RECALLED },
    { id: 'k', source: 'approver_review', target: 'back_to_draft', type: 'conditional', label: 'reject', condition: RECALLED },
    { id: 'l', source: 'mark_approved', target: 'get_reports', type: 'default' }, { id: 'm', source: 'get_reports', target: 'check_reports', type: 'default' },
    { id: 'n', source: 'check_reports', target: 'remind', type: 'conditional', label: 'Yes', condition: P`has(vars.report) && vars.report != null && has(vars.report.id)` },
    { id: 'o', source: 'check_reports', target: 'end', type: 'conditional', label: 'No', condition: P`!has(vars.report) || vars.report == null || !has(vars.report.id)` },
    { id: 'p', source: 'remind', target: 'end', type: 'default' }, { id: 'q', source: 'mark_rejected', target: 'end', type: 'default' }, { id: 'r', source: 'back_to_draft', target: 'end', type: 'default' },
  ],
};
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
export const leaveFlows = [LeaveApprovalFlow, LeaveFollowsEmployeeFlow];
