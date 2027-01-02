// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { ObjectSchema, Field } from '@objectstack/spec/data';
import { P } from '@objectstack/spec';
import { WHO } from './_kinds';

/** One task of a template. A named person may be from outside the company; without one, whoever prepares a list gets the task. */
export const ChecklistTemplateTask = ObjectSchema.create({
  name: 'hr_checklist_template_task',
  label: 'Template Task',
  pluralLabel: 'Template Tasks',
  icon: 'list-todo',
  color: 'purple',
  description: 'One task of a checklist template',
  sharingModel: 'controlled_by_parent',
  nameField: 'what',
  fields: {
    template: Field.masterDetail('hr_checklist_template', { label: 'Template', required: true }),
    what: Field.text({ label: 'Task', required: true, maxLength: 200 }),
    how: Field.textarea({ label: 'How', description: 'Explains the task to whoever does it.' }),
    who: Field.select({ label: 'Who', required: true, options: WHO }),
    person: Field.lookup('sys_user', {
      label: 'Person',
      visibleWhen: P`record.who == "person"`,
      deleteBehavior: 'set_null',
      description: 'Their account must be switched on. Without a person, whoever prepares the list gets the task.',
    }),
    days: Field.number({ label: 'Days', required: true, scale: 0, min: -366, max: 366, description: 'From the first or last day, in calendar days: -3 is three days before, 0 the day itself, 30 is thirty days after.' }),
  },
  enable: { trackHistory: true, files: false, feeds: false, apiEnabled: true, searchable: false },
});
