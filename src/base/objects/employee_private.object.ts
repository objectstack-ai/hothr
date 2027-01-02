// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import { ObjectSchema, Field } from '@objectstack/spec/data';
import { F } from '@objectstack/spec';

/**
 * Private Details: one per employee, made empty together with the employee
 * (`./employee.hook.ts`), so that the person has something to fill in. They edit
 * their address, phone and emergency contact; HR edits everything, and an
 * administrator everything but the document number. Nobody else reads any of it.
 */
export const EmployeePrivate = ObjectSchema.create({
  name: 'hr_employee_private',
  label: 'Private Details',
  pluralLabel: 'Private Details',
  icon: 'lock',
  color: 'blue',
  description: 'What the company keeps private about an employee: identity, home, emergency contact',

  sharingModel: 'private',
  access: { default: 'private' },
  userActions: { exportCsv: false, transfer: false },
  nameField: 'title',

  fieldGroups: [
    { key: 'identity', label: 'Identity', icon: 'fingerprint' },
    { key: 'contact', label: 'Home and Emergency Contact', icon: 'house' },
    { key: 'leaving', label: 'Leaving', icon: 'door-open' },
  ],

  fields: {
    // The user named by the employee's Account, written by the hook.
    // PLATFORM-GAP objectstack-ai/objectstack#48021: the edit form draws it although it is hidden.
    owner_id: Field.lookup('sys_user', { label: 'Owner', system: true, readonly: false, required: false, hidden: true }),
    // Names the record where it is mentioned; a form would repeat Employee in a section of its own.
    title: Field.formula({ label: 'Title', hidden: true, returnType: 'text', expression: F`record.employee.?name.orValue('')` }),
    employee: Field.lookup('hr_employee', { label: 'Employee', group: 'identity', required: true, deleteBehavior: 'cascade' }),

    id_type: Field.select({
      label: 'Document Type',
      group: 'identity',
      options: [
        { value: 'national_id', label: 'National ID' },
        { value: 'passport', label: 'Passport' },
        { value: 'other', label: 'Other' },
      ],
    }),
    id_number: Field.text({
      label: 'Document Number',
      group: 'identity',
      maxLength: 50,
      requiredPermissions: ['hr_view_identity'],
      maskingRule: { keepHead: 0, keepTail: 4 },
    }),
    birth_date: Field.date({ label: 'Date of Birth', group: 'identity' }),

    home_address: Field.textarea({ label: 'Home Address', group: 'contact' }),
    personal_phone: Field.phone({ label: 'Personal Phone', group: 'contact' }),
    emergency_contact: Field.text({ label: 'Emergency Contact', group: 'contact', maxLength: 200 }),
    emergency_phone: Field.phone({ label: 'Emergency Phone', group: 'contact' }),

    // The employee does not read it (`../security/permission-sets.ts`).
    leave_reason: Field.textarea({ label: 'Reason for Leaving', group: 'leaving' }),
  },

  indexes: [{ fields: ['employee'], unique: 'organization' }],

  // No comments and no files. Export is refused because no permission set grants `allowExport`
  // (`../security/permission-sets.ts`); leaving it out of `apiMethods` refuses nothing.
  enable: {
    trackHistory: true,
    files: false,
    feeds: false,
    apiEnabled: true,
    apiMethods: ['get', 'list', 'create', 'update', 'delete'],
  },
});
