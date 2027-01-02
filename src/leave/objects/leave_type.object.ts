// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { ObjectSchema, Field } from '@objectstack/spec/data';

/**
 * A kind of leave, and whether it takes from a balance (docs/phases/04/design.md).
 * Everybody reads the types; HR keeps them. *Takes from a Balance* and *Counted In*
 * stand once a request of the type was sent (`./leave_type.hook.ts`).
 */
export const LeaveType = ObjectSchema.create({
  name: 'hr_leave_type',
  label: 'Leave Type',
  pluralLabel: 'Leave Types',
  icon: 'tags',
  color: 'teal',
  description: 'A kind of leave, and whether it takes from a balance',
  sharingModel: 'public_read',
  userActions: { transfer: false },
  nameField: 'name',
  highlightFields: ['uses_balance', 'count_by', 'active'],
  fields: {
    name: Field.text({ label: 'Name', required: true, maxLength: 100, unique: 'organization' }),
    uses_balance: Field.boolean({ label: 'Takes from a Balance', defaultValue: true, description: 'Cannot be changed once leave of this type was asked for.' }),
    count_by: Field.select({
      label: 'Counted In',
      required: true,
      options: [{ value: 'working', label: 'Working Days', default: true }, { value: 'calendar', label: 'Calendar Days' }],
      description: 'Cannot be changed once leave of this type was asked for.',
    }),
    instructions: Field.textarea({ label: 'What to Know', description: 'Shown to whoever asks for this leave, such as when a medical note is needed.' }),
    active: Field.boolean({ label: 'Active', defaultValue: true, description: 'Switch off a type that is no longer used.' }),
  },
  enable: { trackHistory: true, files: false, feeds: false, apiEnabled: true },
});
