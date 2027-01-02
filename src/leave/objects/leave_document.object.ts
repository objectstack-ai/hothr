// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { ObjectSchema, Field } from '@objectstack/spec/data';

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
