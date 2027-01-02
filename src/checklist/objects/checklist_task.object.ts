// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { ObjectSchema, Field } from '@objectstack/spec/data';
import { WHO } from './_kinds';

/**
 * One thing to do for somebody who joins or leaves (docs/phases/06/design.md).
 *
 * - **The owner is the person it is assigned to, once the list is started, and nobody before.** That
 *   is the whole right to read for everybody but HR and administrators (`../../base/security/permission-sets.ts`), so
 *   a task of a list that is prepared, or was cancelled before it began, is found by nobody else, and a task given to another
 *   is read by that person alone.
 * - Its person changes the status and the note, and the rest is locked for them there as well.
 * - It shows the name and the day of the employee, also to somebody who may not open the record.
 * - `at_cancel` is filled when the list is cancelled: `open` for what the cancelling closed, whose people are told.
 * - `given_key`, `given_at` and `given_by` are of a task that was added to a list under way, or given to somebody else there:
 *   what `../flows/task-given-notice.flow.ts` tells, and the nightly run again when it failed.
 */
export const ChecklistTask = ObjectSchema.create({
  name: 'hr_checklist_task',
  label: 'Task',
  pluralLabel: 'Tasks',
  icon: 'circle-check',
  color: 'purple',
  description: 'One thing to do for somebody who joins or leaves',
  sharingModel: 'private',
  access: { default: 'private' },
  userActions: { transfer: false },
  nameField: 'what',
  searchableFields: ['what', 'employee_name'],
  highlightFields: ['employee_name', 'due_on', 'assigned_to', 'status'],
  stageField: false,
  actionLayout: { record: { pinned: ['task_done', 'task_not_needed', 'task_open_again'] } },
  fields: {
    owner_id: Field.lookup('sys_user', { label: 'Owner', system: true, readonly: false, required: false, hidden: true }),
    checklist: Field.lookup('hr_checklist', { label: 'Checklist', required: true, deleteBehavior: 'cascade' }),
    sort: Field.number({ label: 'Position', scale: 0, system: true, readonly: true, hidden: true }),
    what: Field.text({ label: 'Task', required: true, maxLength: 200 }),
    how: Field.textarea({ label: 'How' }),
    employee_name: Field.text({ label: 'Employee', readonly: true, maxLength: 200 }),
    day: Field.date({ label: 'First or Last Day', readonly: true }),
    assigned_to: Field.lookup('sys_user', { label: 'Assigned To', deleteBehavior: 'set_null', description: 'One person, who reads the task once the checklist is started. Empty: whoever prepared the list.' }),
    who: Field.select({ label: 'Who', readonly: true, options: WHO.map(({ default: _, ...who }) => who), description: 'As the template says it.' }),
    due_on: Field.date({ label: 'Due On', required: true }),
    status: Field.select({
      label: 'Status',
      required: true,
      uiReadonly: true,
      options: [
        { value: 'open', label: 'Open', color: 'blue', default: true },
        { value: 'done', label: 'Done', color: 'green' },
        { value: 'not_needed', label: 'Not Needed', color: 'gray' },
      ],
    }),
    note: Field.textarea({ label: 'Note' }),
    done_by: Field.lookup('sys_user', { label: 'Finished By', readonly: true }),
    done_on: Field.datetime({ label: 'Finished On', readonly: true }),

    at_cancel: Field.text({ label: 'When the List Was Cancelled', system: true, readonly: true, hidden: true, maxLength: 20 }),
    given_key: Field.text({ label: 'Given Key', system: true, readonly: true, hidden: true, maxLength: 40 }),
    given_at: Field.datetime({ label: 'Given At', system: true, readonly: true, hidden: true }),
    given_by: Field.lookup('sys_user', { label: 'Given By', system: true, readonly: true, hidden: true }),
  },
  indexes: [{ fields: ['checklist'] }, { fields: ['owner_id'] }, { fields: ['status', 'due_on'] }],
  enable: { trackHistory: true, files: false, feeds: false, apiEnabled: true },
});
