// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { ObjectSchema, Field } from '@objectstack/spec/data';
import { F, P } from '@objectstack/spec';

/**
 * Time off that somebody asks for (docs/phases/04/design.md). `counted` is what the platform counts at any
 * moment; `days` is what was counted when the request was sent, and stands (`./leave_request.hook.ts`).
 * `employee_name` is the title in the calendar.
 * PLATFORM-GAP objectstack-ai/objectstack#47981: a subscribed calendar shows a lookup as an id.
 */
const SENT = P`has(record.status) && record.status != "draft"`;
/** End Early writes the end of an approved leave, and a read-only field is closed to actions too. The hook refuses everybody else. */
const END_FIXED = P`has(record.status) && record.status != "draft" && record.status != "approved"`;
export const LeaveRequest = ObjectSchema.create({
  name: 'hr_leave_request', label: 'Leave Request', pluralLabel: 'Leave Requests', icon: 'calendar-off', color: 'teal',
  description: 'Time off that somebody asks for', sharingModel: 'private', access: { default: 'private' },
  userActions: { transfer: false }, nameField: 'name',
  highlightFields: ['employee', 'leave_type', 'start_date', 'end_date', 'days', 'status'],
  relatedLists: [{ list: 'hr_leave_document', label: 'Documents', columns: ['name', 'file', 'note'] }],
  actionLayout: { record: { pinned: ['submit_leave_request', 'reopen_leave_request'] } },
  fieldGroups: [{ key: 'leave', label: 'Leave', icon: 'calendar-off' }, { key: 'review', label: 'Approval', icon: 'clipboard-check' }],
  fields: {
    // On no form and no record page, but not `hidden`: the chip above *My ...* lists would then read `owner_id` and the id of the person (#172).
    owner_id: Field.lookup('sys_user', { label: 'Owner', system: true, readonly: false, required: false, visibleWhen: P`false` }),
    name: Field.text({ label: 'Title', readonly: true, maxLength: 320, hidden: true }),
    employee_name: Field.text({ label: 'Employee Name', hidden: true, readonly: true, maxLength: 255 }),
    employee: Field.lookup('hr_employee', { label: 'Employee', group: 'leave', deleteBehavior: 'restrict', referenceNameVisible: true, readonlyWhen: SENT, description: 'You, unless HR enters it for somebody else.' }),
    leave_type: Field.lookup('hr_leave_type', { label: 'Leave Type', group: 'leave', required: true, deleteBehavior: 'restrict', readonlyWhen: SENT, lookupFilters: [{ field: 'active', operator: 'eq', value: true }] }),
    start_date: Field.date({ label: 'First Day', group: 'leave', required: true, readonlyWhen: SENT }),
    starts_midday: Field.boolean({ label: 'Starts at Midday', group: 'leave', defaultValue: false, readonlyWhen: SENT }),
    end_date: Field.date({ label: 'Last Day', group: 'leave', required: true, readonlyWhen: END_FIXED }),
    ends_midday: Field.boolean({ label: 'Ends at Midday', group: 'leave', defaultValue: false, readonlyWhen: END_FIXED }),
    takes_balance: Field.boolean({ label: 'Takes from a Balance', hidden: true, readonly: true }),
    count_by: Field.text({ label: 'Counted In', hidden: true, readonly: true }),
    counted: Field.number({
      label: 'Counted', hidden: true, scale: 1,
      expression: F`record.count_by == "calendar" ? daysBetween(record.start_date, record.end_date) + 1.0 : 1.0 * workingDaysBetween(isoDate(addDays(record.start_date, -1)), record.end_date) - (record.starts_midday == true ? 0.5 * workingDaysBetween(isoDate(addDays(record.start_date, -1)), record.start_date) : 0.0) - (record.ends_midday == true ? 0.5 * workingDaysBetween(isoDate(addDays(record.end_date, -1)), record.end_date) : 0.0)`,
    }),
    // Today in the company's time zone, for the hook: it decides whether a leave has started.
    company_today: Field.formula({ label: 'Today', hidden: true, returnType: 'text', expression: F`isoDate(today())` }),
    // The end and the days after End Early, written with the days. Its change sends the notice.
    ended_as: Field.text({ label: 'Ended Early As', hidden: true, readonly: true, maxLength: 40 }),
    days: Field.number({ label: 'Days', group: 'leave', scale: 1, readonly: true, description: 'Without weekends and holidays, by the calendar of the company.' }),
    reason: Field.textarea({ label: 'Note', group: 'leave', readonlyWhen: SENT }),
    balance: Field.lookup('hr_leave_balance', { label: 'Balance', group: 'leave', readonly: true, visibleWhen: SENT, deleteBehavior: 'restrict' }),
    status: Field.select({ label: 'Status', group: 'review', required: true, trackHistory: true, visibleWhen: SENT, options: [
      { value: 'draft', label: 'Draft', color: 'gray', default: true }, { value: 'submitted', label: 'Submitted', color: 'blue' },
      { value: 'approved', label: 'Approved', color: 'green' }, { value: 'rejected', label: 'Rejected', color: 'red' }, { value: 'cancelled', label: 'Cancelled', color: 'gray' }] }),
    // What the approver wrote when rejecting, written by the approval and emptied when the request is sent again.
    rejection_reason: Field.textarea({
      label: 'Reason for Rejection', group: 'review', readonly: true, description: 'What the person who rejected it wrote.',
      visibleWhen: P`has(record.rejection_reason) && record.rejection_reason != null && record.rejection_reason != ""`,
    }),
    submitted_by: Field.lookup('sys_user', { label: 'Submitted By', group: 'review', visibleWhen: SENT, readonly: true }),
    approver: Field.lookup('sys_user', { label: 'Approver', group: 'review', visibleWhen: SENT, readonly: true }),
    manager: Field.lookup('sys_user', { label: 'Manager', group: 'review', visibleWhen: SENT, readonly: true }),
  },
  validations: [
    { name: 'leave_dates', type: 'script', severity: 'error', message: 'Last Day must be on or after First Day.', condition: P`record.end_date < record.start_date` },
  ],
  indexes: [{ fields: ['employee'] }, { fields: ['owner_id'] }, { fields: ['manager'] }, { fields: ['status'] }, { fields: ['balance'] }],
  enable: { trackHistory: true, files: false, feeds: false, apiEnabled: true },
});
