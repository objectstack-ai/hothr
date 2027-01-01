// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import { defineView } from '@objectstack/spec/ui';

const DATA = { provider: 'object' as const, object: 'hr_employee' };
const BY_NUMBER = [{ field: 'employee_number', order: 'asc' as const }];
const ACTIVE = { field: 'status', operator: 'equals' as const, value: 'active' };
const COLUMNS = ['employee_number', 'name', 'department', 'job_title', 'manager', 'user', 'hire_date', 'status'];

/**
 * The lists of Employee Records. The switcher shows every view to everybody, and a
 * view lists only what its reader may see, so each one that is empty for most
 * people says why.
 */
export const EmployeeViews = defineView({
  list: { type: 'grid', name: 'all_employees', label: 'All Employees', data: DATA, columns: COLUMNS, sort: BY_NUMBER },
  listViews: {
    active_employees: { type: 'grid', name: 'active_employees', label: 'Active Employees', data: DATA, columns: COLUMNS, filter: [ACTIVE], sort: BY_NUMBER },
    my_team: {
      type: 'grid',
      name: 'my_team',
      label: 'My Team',
      data: DATA,
      columns: ['employee_number', 'name', 'department', 'job_title', 'hire_date', 'contract_end_date'],
      filter: [{ field: 'manager', operator: 'equals', value: '{current_user_id}' }, ACTIVE],
      sort: BY_NUMBER,
      emptyState: { title: 'Nobody reports to you', message: 'People whose manager you are appear here.' },
    },
    i_file_for: {
      type: 'grid',
      name: 'i_file_for',
      label: 'Workers I File For',
      data: DATA,
      columns: ['employee_number', 'name', 'department', 'job_title', 'manager', 'status'],
      filter: [{ field: 'expense_filer', operator: 'equals', value: '{current_user_id}' }],
      sort: BY_NUMBER,
      emptyState: { title: 'You file for nobody', message: 'HR names who files the expenses of a worker without an account.' },
    },
    my_record: {
      type: 'grid',
      name: 'my_record',
      label: 'My Record',
      data: DATA,
      columns: ['employee_number', 'name', 'department', 'job_title', 'manager', 'hire_date'],
      filter: [{ field: 'user', operator: 'equals', value: '{current_user_id}' }],
      emptyState: { title: 'There is no record of you yet', message: 'HR creates it and names your account on it.' },
    },
    contracts_ending: {
      type: 'grid',
      name: 'contracts_ending',
      label: 'Contracts Ending',
      data: DATA,
      columns: ['employee_number', 'name', 'department', 'manager', 'contract_end_date'],
      filter: [ACTIVE, { field: 'contract_end_date', operator: 'less_than_or_equal', value: '{90_days_from_now}' }],
      sort: [{ field: 'contract_end_date', order: 'asc' }],
      emptyState: { title: 'No contract ends soon', message: 'Active employees whose contract ends within 90 days, or has ended, appear here.' },
    },
  },
});
