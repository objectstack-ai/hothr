// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { ObjectSchema, Field } from '@objectstack/spec/data';
import { KINDS } from './_kinds';

/**
 * What is done for one person who joins or leaves (docs/phases/06/design.md), for HR and administrators
 * alone. Whoever has a task reads the task, and not this.
 *
 * - **Nobody else learns of it before *Start***: until then its tasks have no owner
 *   (`./checklist_task.object.ts`), and no notice or flow speaks of it.
 * - *Day* is the first or the last day on the employee record, and is never entered here. `./checklist.hook.ts` takes it over.
 * - `event`, `event_key`, `event_at` and `event_by` are what the people with a task are told last: the list was
 *   started, moved or cancelled. They are written in the same moment as the thing itself, so the nightly
 *   run finds what was not told (`../flows/checklist-notice.flow.ts`). Each event has a key of its own: a day
 *   that is moved and moved back is told twice.
 * - `follow_by` is written when the employee record changes, with who changed it (`../../base/objects/employee_checklists.hook.ts`). Writing it makes the
 *   hook compare the list with the employee.
 */
export const Checklist = ObjectSchema.create({
  name: 'hr_checklist',
  label: 'Checklist',
  pluralLabel: 'Checklists',
  icon: 'list-checks',
  color: 'purple',
  description: 'What is done for one person who joins or leaves',
  sharingModel: 'private',
  access: { default: 'private' },
  userActions: { transfer: false },
  nameField: 'name',
  highlightFields: ['employee', 'kind', 'day', 'open_tasks', 'status'],
  // Start and Cancel move it, with what each of them says. A bar of stages would offer the others.
  stageField: false,
  actionLayout: { record: { pinned: ['start_checklist'] } },
  relatedLists: [{ list: 'hr_checklist_task', label: 'Tasks', columns: ['what', 'assigned_to', 'due_on', 'status', 'note'] }],
  fields: {
    owner_id: Field.lookup('sys_user', { label: 'Owner', system: true, readonly: false, required: false, hidden: true }),
    name: Field.text({ label: 'Title', readonly: true, maxLength: 420 }),
    employee: Field.lookup('hr_employee', { label: 'Employee', required: true, deleteBehavior: 'cascade' }),
    template: Field.lookup('hr_checklist_template', {
      label: 'Template', required: true, deleteBehavior: 'restrict', lookupFilters: [{ field: 'active', operator: 'eq', value: true }],
      description: 'Its tasks are copied. For a leaving, enter the planned last day on the employee record first.',
    }),
    kind: Field.select({ label: 'For', readonly: true, options: KINDS.map(({ default: _, ...kind }) => kind) }),
    day: Field.date({ label: 'First or Last Day', readonly: true, description: 'From the employee record. When it changes there, the open tasks move along.' }),
    all_tasks: Field.summary({ label: 'Tasks', readonly: true, summaryOperations: { object: 'hr_checklist_task', field: 'id', function: 'count', relationshipField: 'checklist' } }),
    open_tasks: Field.summary({ label: 'Open Tasks', readonly: true, summaryOperations: { object: 'hr_checklist_task', field: 'id', function: 'count', relationshipField: 'checklist', filter: { status: 'open' } } }),
    status: Field.select({
      label: 'Status',
      required: true,
      uiReadonly: true,
      options: [
        { value: 'preparing', label: 'Preparing', color: 'gray', default: true },
        { value: 'under_way', label: 'Under Way', color: 'blue' },
        { value: 'completed', label: 'Completed', color: 'green' },
        { value: 'cancelled', label: 'Cancelled', color: 'gray' },
      ],
    }),
    prepared_by: Field.lookup('sys_user', { label: 'Prepared By', readonly: true }),
    started_by: Field.lookup('sys_user', { label: 'Started By', readonly: true }),
    started_at: Field.datetime({ label: 'Started On', readonly: true }),

    event: Field.text({ label: 'Last Event', system: true, readonly: true, hidden: true, maxLength: 20 }),
    event_key: Field.text({ label: 'Last Event Key', system: true, readonly: true, hidden: true, maxLength: 40 }),
    event_at: Field.datetime({ label: 'Last Event At', system: true, readonly: true, hidden: true }),
    event_by: Field.lookup('sys_user', { label: 'Last Event By', system: true, readonly: true, hidden: true }),
    follow_by: Field.lookup('sys_user', { label: 'Employee Changed By', system: true, readonly: true, hidden: true }),
  },
  indexes: [{ fields: ['employee'] }, { fields: ['status'] }],
  enable: { trackHistory: true, files: false, feeds: false, apiEnabled: true, searchable: false },
});
