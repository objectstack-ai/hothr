// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

/** The checklist module's list views. */
import { defineView } from '@objectstack/spec/ui';

const of = (object: string) => ({ provider: 'object' as const, object });
const TASKS = of('hr_checklist_task');
const LISTS = of('hr_checklist');
const SOONEST = [{ field: 'due_on', order: 'asc' as const }];
const MINE = { field: 'owner_id', operator: 'equals' as const, value: '{current_user_id}' };
const OPEN = { field: 'status', operator: 'equals' as const, value: 'open' };
const OF_A_TASK = ['what', 'due_on', 'employee_name', 'status'];
const OF_ALL = ['what', 'due_on', 'employee_name', 'assigned_to', 'status'];
const LIST_COLS = ['name', 'kind', 'day', 'open_tasks', 'all_tasks', 'status'];
const KEEPERS = ['hr_list_checklist_tasks'];

export const ChecklistTaskViews = defineView({
  list: { type: 'grid', name: 'my_tasks', label: 'My Tasks', data: TASKS, columns: OF_A_TASK, filter: [MINE, OPEN], sort: SOONEST, emptyState: { title: 'You have no open tasks', message: 'HR gives you one when somebody joins or leaves, and you get a notice.' } },
  listViews: {
    my_finished_tasks: { type: 'grid', name: 'my_finished_tasks', label: 'My Finished Tasks', data: TASKS, columns: [...OF_A_TASK, 'done_on'], filter: [MINE, { field: 'status', operator: 'not_equals', value: 'open' }], sort: [{ field: 'done_on', order: 'desc' }] },
    all_tasks: { type: 'grid', name: 'all_tasks', label: 'All Tasks', data: TASKS, columns: OF_ALL, sort: SOONEST, requiredPermissions: KEEPERS },
    late_tasks: { type: 'grid', name: 'late_tasks', label: 'Late Tasks', data: TASKS, columns: OF_ALL, filter: [OPEN, { field: 'owner_id', operator: 'is_not_null' }, { field: 'due_on', operator: 'less_than', value: '{today}' }], sort: SOONEST, requiredPermissions: KEEPERS },
  },
});

export const ChecklistViews = defineView({
  list: { type: 'grid', name: 'unfinished', label: 'Not Finished', data: LISTS, columns: LIST_COLS, filter: [{ field: 'status', operator: 'in', value: ['preparing', 'under_way'] }], sort: [{ field: 'day', order: 'asc' }] },
  listViews: { all_checklists: { type: 'grid', name: 'all_checklists', label: 'All', data: LISTS, columns: LIST_COLS, sort: [{ field: 'day', order: 'desc' }] } },
});

export const ChecklistTemplateViews = defineView({ list: { type: 'grid', name: 'all_checklist_templates', label: 'All', data: of('hr_checklist_template'), columns: ['name', 'kind', 'note', 'active'], sort: [{ field: 'name', order: 'asc' }] } });

/** The tab on a template lists its tasks by this view: in the order of their days. */
export const ChecklistTemplateTaskViews = defineView({ list: { type: 'grid', name: 'all_checklist_template_tasks', label: 'All', data: of('hr_checklist_template_task'), columns: ['what', 'template', 'who', 'person', 'days'], sort: [{ field: 'days', order: 'asc' }] } });
