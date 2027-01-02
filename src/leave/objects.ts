// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { ObjectSchema, Field } from '@objectstack/spec/data';
import { F, P } from '@objectstack/spec';

export const LeaveType = ObjectSchema.create({
  name: 'hr_leave_type', label: 'Leave Type', pluralLabel: 'Leave Types', icon: 'tags', color: 'teal',
  description: 'A kind of leave, and whether it takes from a balance', sharingModel: 'public_read', nameField: 'name',
  fields: {
    name: Field.text({ label: 'Name', required: true, maxLength: 100, unique: 'organization' }),
    uses_balance: Field.boolean({ label: 'Takes from a Balance', defaultValue: true }),
    count_by: Field.select({ label: 'Counted In', required: true, options: [{ value: 'working', label: 'Working Days', default: true }, { value: 'calendar', label: 'Calendar Days' }] }),
    instructions: Field.textarea({ label: 'What to Know', description: 'Shown to whoever asks for this leave, such as when a medical note is needed.' }),
    active: Field.boolean({ label: 'Active', defaultValue: true }),
  },
  enable: { trackHistory: true, files: false, feeds: false, apiEnabled: true },
});
const sumOf = (status: string, label: string) => Field.summary({
  label, readonly: true, scale: 1,
  summaryOperations: { object: 'hr_leave_request', field: 'days', function: 'sum', relationshipField: 'balance', filter: { status: { $in: [status] } } },
});
export const LeaveBalance = ObjectSchema.create({
  name: 'hr_leave_balance', label: 'Leave Balance', pluralLabel: 'Leave Balances', icon: 'scale', color: 'teal',
  description: 'How many days of one leave type somebody has in one year', sharingModel: 'private', access: { default: 'private' },
  userActions: { transfer: false }, nameField: 'name',
  highlightFields: ['employee', 'leave_type', 'starts_on', 'granted', 'taken', 'waiting', 'remaining'],
  fields: {
    owner_id: Field.lookup('sys_user', { label: 'Owner', system: true, readonly: false, required: false, hidden: true }),
    name: Field.text({ label: 'Title', readonly: true, maxLength: 320 }),
    employee: Field.lookup('hr_employee', { label: 'Employee', required: true, deleteBehavior: 'restrict', referenceNameVisible: true }),
    leave_type: Field.lookup('hr_leave_type', { label: 'Leave Type', required: true, deleteBehavior: 'restrict' }),
    starts_on: Field.date({ label: 'From', required: true }),
    ends_on: Field.date({ label: 'Until', required: true }),
    granted: Field.number({ label: 'Granted', min: 0, max: 366, scale: 2 }),
    carried: Field.number({ label: 'Carried Over', min: 0, max: 366, scale: 2 }),
    moved_on: Field.number({ label: 'Moved On', readonly: true, scale: 2, defaultValue: 0 }),
    taken: sumOf('approved', 'Approved'),
    waiting: sumOf('submitted', 'Waiting'),
    remaining: Field.formula({ label: 'Remaining', returnType: 'number', scale: 2, expression: F`coalesce(record.granted, 0) + coalesce(record.carried, 0) - coalesce(record.moved_on, 0) - coalesce(record.taken, 0) - coalesce(record.waiting, 0)` }),
    note: Field.text({ label: 'Note', maxLength: 255 }),
  },
  indexes: [{ fields: ['employee', 'leave_type', 'starts_on'], unique: 'organization' }],
  enable: { trackHistory: true, files: false, feeds: false, apiEnabled: true },
});
const SENT = P`has(record.status) && record.status != "draft"`;
export const LeaveRequest = ObjectSchema.create({
  name: 'hr_leave_request', label: 'Leave Request', pluralLabel: 'Leave Requests', icon: 'calendar-off', color: 'teal',
  description: 'Time off that somebody asks for', sharingModel: 'private', access: { default: 'private' },
  userActions: { transfer: false }, nameField: 'name',
  highlightFields: ['employee', 'leave_type', 'start_date', 'end_date', 'days', 'status'],
  relatedLists: [{ list: 'hr_leave_document', label: 'Documents', columns: ['name', 'file', 'note'] }],
  actionLayout: { record: { pinned: ['submit_leave_request', 'reopen_leave_request'] } },
  fieldGroups: [{ key: 'leave', label: 'Leave', icon: 'calendar-off' }, { key: 'review', label: 'Approval', icon: 'clipboard-check' }],
  fields: {
    owner_id: Field.lookup('sys_user', { label: 'Owner', system: true, readonly: false, required: false, hidden: true }),
    name: Field.text({ label: 'Title', readonly: true, maxLength: 320, hidden: true }),
    employee_name: Field.text({ label: 'Employee Name', hidden: true, readonly: true, maxLength: 255 }),
    employee: Field.lookup('hr_employee', { label: 'Employee', group: 'leave', deleteBehavior: 'restrict', referenceNameVisible: true, readonlyWhen: SENT, description: 'You, unless HR enters it for somebody else.' }),
    leave_type: Field.lookup('hr_leave_type', { label: 'Leave Type', group: 'leave', required: true, deleteBehavior: 'restrict', readonlyWhen: SENT, lookupFilters: [{ field: 'active', operator: 'eq', value: true }] }),
    start_date: Field.date({ label: 'First Day', group: 'leave', required: true, readonlyWhen: SENT }),
    starts_midday: Field.boolean({ label: 'Starts at Midday', group: 'leave', defaultValue: false, readonlyWhen: SENT }),
    end_date: Field.date({ label: 'Last Day', group: 'leave', required: true }),
    ends_midday: Field.boolean({ label: 'Ends at Midday', group: 'leave', defaultValue: false }),
    takes_balance: Field.boolean({ label: 'Takes from a Balance', hidden: true, readonly: true }),
    count_by: Field.text({ label: 'Counted In', hidden: true, readonly: true }),
    counted: Field.number({
      label: 'Counted', hidden: true, scale: 1,
      expression: F`record.count_by == "calendar" ? daysBetween(record.start_date, record.end_date) + 1.0 : 1.0 * workingDaysBetween(isoDate(addDays(record.start_date, -1)), record.end_date) - (record.starts_midday == true ? 0.5 * workingDaysBetween(isoDate(addDays(record.start_date, -1)), record.start_date) : 0.0) - (record.ends_midday == true ? 0.5 * workingDaysBetween(isoDate(addDays(record.end_date, -1)), record.end_date) : 0.0)`,
    }),
    days: Field.number({ label: 'Days', group: 'leave', scale: 1, readonly: true, description: 'Without weekends and holidays, by the calendar of the company.' }),
    reason: Field.textarea({ label: 'Note', group: 'leave' }),
    balance: Field.lookup('hr_leave_balance', { label: 'Balance', group: 'leave', readonly: true, visibleWhen: SENT, deleteBehavior: 'restrict' }),
    status: Field.select({ label: 'Status', group: 'review', required: true, trackHistory: true, visibleWhen: SENT, options: [
      { value: 'draft', label: 'Draft', color: 'gray', default: true }, { value: 'submitted', label: 'Submitted', color: 'blue' },
      { value: 'approved', label: 'Approved', color: 'green' }, { value: 'rejected', label: 'Rejected', color: 'red' }, { value: 'cancelled', label: 'Cancelled', color: 'gray' }] }),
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

/** Apart from the request, because a manager reads the request and not this. */
export const LeaveDocument = ObjectSchema.create({
  name: 'hr_leave_document', label: 'Leave Document', pluralLabel: 'Leave Documents', icon: 'file-lock', color: 'teal',
  description: 'A medical note or another paper, for the employee and HR', sharingModel: 'private', access: { default: 'private' },
  userActions: { transfer: false }, nameField: 'name',
  fields: {
    owner_id: Field.lookup('sys_user', { label: 'Owner', system: true, readonly: false, required: false, hidden: true }),
    name: Field.text({ label: 'What It Is', required: true, maxLength: 200 }),
    leave_request: Field.lookup('hr_leave_request', { label: 'Leave Request', required: true, deleteBehavior: 'cascade' }),
    employee: Field.lookup('hr_employee', { label: 'Employee', readonly: true, hidden: true, deleteBehavior: 'restrict' }),
    file: Field.file({ label: 'File' }),
    note: Field.textarea({ label: 'Note' }),
  },
  enable: { trackHistory: true, files: false, feeds: false, apiEnabled: true },
});
