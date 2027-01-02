// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { TranslationData } from '@objectstack/spec/system';

/** English: the checklist module's names, messages and refusals. */
export const en: TranslationData = {
  packages: {
    'app.objectstack.hothr.checklist': {
      name: 'HotHR Joining and Leaving',
      description: 'HotHR joining and leaving module — checklists of what is done when somebody joins or leaves, and the tasks of each person.',
    },
  },
  objects: {
    hr_checklist_template: {
      label: 'Checklist Template',
      pluralLabel: 'Checklist Templates',
      description: 'What is done when somebody joins, or leaves',
      fields: {
        owner_id: { label: 'Owner' },
        name: { label: 'Name' },
        kind: { label: 'For', options: { joining: 'Joining', leaving: 'Leaving' } },
        note: { label: 'When to Use It', help: 'Such as for which country, or for interns.' },
        active: { label: 'Active', help: 'Switch off a template that is no longer used.' },
      },
      _relatedLists: { hr_checklist_template_task: { label: 'Tasks' } },
      _views: { all_checklist_templates: { label: 'All' } },
    },
    hr_checklist_template_task: {
      label: 'Template Task',
      pluralLabel: 'Template Tasks',
      description: 'One task of a checklist template',
      fields: {
        template: { label: 'Template' },
        what: { label: 'Task' },
        how: { label: 'How', help: 'Explains the task to whoever does it.' },
        who: { label: 'Who', options: { hr: 'HR, Whoever Prepares the List', manager: 'Their Manager', employee: 'The Employee', person: 'A Named Person' } },
        person: { label: 'Person', help: 'Their account must be switched on. Without a person, whoever prepares the list gets the task.' },
        days: { label: 'Days', help: 'From the first or last day, in calendar days: -3 is three days before, 0 the day itself, 30 is thirty days after.' },
      },
      _views: { all_checklist_template_tasks: { label: 'All' } },
    },
    hr_checklist: {
      label: 'Checklist',
      pluralLabel: 'Checklists',
      description: 'What is done for one person who joins or leaves',
      fields: {
        owner_id: { label: 'Owner' },
        name: { label: 'Title' },
        employee: { label: 'Employee' },
        template: { label: 'Template', help: 'Its tasks are copied. For a leaving, enter the planned last day on the employee record first.' },
        kind: { label: 'For', options: { joining: 'Joining', leaving: 'Leaving' } },
        day: { label: 'First or Last Day', help: 'From the employee record. When it changes there, the open tasks move along.' },
        all_tasks: { label: 'Tasks' },
        open_tasks: { label: 'Open Tasks' },
        status: { label: 'Status', options: { preparing: 'Preparing', under_way: 'Under Way', completed: 'Completed', cancelled: 'Cancelled' } },
        prepared_by: { label: 'Prepared By' },
        started_by: { label: 'Started By' },
        started_at: { label: 'Started On' },
        event: { label: 'Last Event' },
        event_key: { label: 'Last Event Key' },
        event_at: { label: 'Last Event At' },
        event_by: { label: 'Last Event By' },
        follow_by: { label: 'Employee Changed By' },
      },
      _relatedLists: { hr_checklist_task: { label: 'Tasks' } },
      _views: { unfinished: { label: 'Not Finished' }, all_checklists: { label: 'All' } },
      _actions: {
        start_checklist: { label: 'Start', confirmText: 'Start this checklist? Everybody with a task learns of it now.', successMessage: 'Started.' },
        cancel_checklist: {
          label: 'Cancel Checklist',
          confirmText: 'Cancel this checklist? Its open tasks become Not Needed, and it cannot be opened again. If it was started, whoever has an open task is told.',
        },
      },
    },
    hr_checklist_task: {
      label: 'Task',
      pluralLabel: 'Tasks',
      description: 'One thing to do for somebody who joins or leaves',
      fields: {
        owner_id: { label: 'Owner' },
        checklist: { label: 'Checklist' },
        what: { label: 'Task' },
        how: { label: 'How' },
        employee_name: { label: 'Employee' },
        day: { label: 'First or Last Day' },
        assigned_to: { label: 'Assigned To', help: 'One person, who reads the task once the checklist is started. Empty: whoever prepared the list.' },
        who: {
          label: 'Who',
          help: 'As the template says it.',
          options: { hr: 'HR, Whoever Prepares the List', manager: 'Their Manager', employee: 'The Employee', person: 'A Named Person' },
        },
        due_on: { label: 'Due On' },
        status: { label: 'Status', options: { open: 'Open', done: 'Done', not_needed: 'Not Needed' } },
        note: { label: 'Note' },
        done_by: { label: 'Finished By' },
        done_on: { label: 'Finished On' },
        at_cancel: { label: 'When the List Was Cancelled' },
        given_key: { label: 'Given Key' },
        given_at: { label: 'Given At' },
        given_by: { label: 'Given By' },
      },
      _views: {
        my_tasks: { label: 'My Tasks', emptyState: { title: 'You have no open tasks', message: 'HR gives you one when somebody joins or leaves, and you get a notice.' } },
        my_finished_tasks: { label: 'My Finished Tasks' },
        all_tasks: { label: 'All Tasks' },
        late_tasks: { label: 'Late Tasks' },
      },
      _actions: { task_done: { label: 'Done' }, task_not_needed: { label: 'Not Needed' }, task_open_again: { label: 'Open Again' } },
    },
  },
  apps: {
    hr_hothr: { label: 'HR', navigation: { nav_tasks: { label: 'Tasks' }, nav_checklists: { label: 'Checklists' }, nav_checklist_templates: { label: 'Checklist Templates' } } },
  },
  books: {
    hr_checklist_manual: {
      label: 'HotHR Joining and Leaving Manual',
      description: 'Your tasks when somebody joins or leaves; for HR the templates, preparing, starting and cancelling a checklist; and who reads what.',
      groups: { checklist: { label: 'Joining and Leaving' } },
    },
  },
};
