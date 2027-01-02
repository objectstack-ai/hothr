// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { ObjectSchema, Field } from '@objectstack/spec/data';
import { KINDS } from './_kinds';

/**
 * What is done when somebody joins, or leaves (docs/phases/06/design.md). A company makes as many as it
 * needs, such as one per country. A checklist copies the tasks, so a later change of a template changes no checklist.
 */
export const ChecklistTemplate = ObjectSchema.create({
  name: 'hr_checklist_template',
  label: 'Checklist Template',
  pluralLabel: 'Checklist Templates',
  icon: 'clipboard-list',
  color: 'purple',
  description: 'What is done when somebody joins, or leaves',
  sharingModel: 'private',
  access: { default: 'private' },
  userActions: { transfer: false },
  nameField: 'name',
  highlightFields: ['kind', 'active'],
  relatedLists: [{ list: 'hr_checklist_template_task', label: 'Tasks', columns: ['what', 'who', 'person', 'days', 'how'] }],
  fields: {
    owner_id: Field.lookup('sys_user', { label: 'Owner', system: true, readonly: false, required: false, hidden: true }),
    name: Field.text({ label: 'Name', required: true, maxLength: 200, unique: 'organization' }),
    kind: Field.select({ label: 'For', required: true, options: KINDS }),
    note: Field.textarea({ label: 'When to Use It', description: 'Such as for which country, or for interns.' }),
    active: Field.boolean({ label: 'Active', defaultValue: true, description: 'Switch off a template that is no longer used.' }),
  },
  enable: { trackHistory: true, files: false, feeds: false, apiEnabled: true, searchable: false },
});
