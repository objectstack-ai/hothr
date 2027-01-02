// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import { defineView } from '@objectstack/spec/ui';

const DATA = { provider: 'object' as const, object: 'hr_employee' };
/** Offered to who may export, which is HR (`../security/permission-sets.ts`). */
const EXPORT = { formats: ['xlsx' as const, 'csv' as const] };
const BY_NUMBER = [{ field: 'employee_number', order: 'asc' as const }];
const ACTIVE = { field: 'status', operator: 'equals' as const, value: 'active' };
/** A click on the name opens the record. A phone draws the first few columns only, so what a list is about stands early. */
const columns = (...fields: string[]) => fields.map((field) => (field === 'name' ? { field, link: true } : { field }));
const COLUMNS = columns('employee_number', 'name', 'department', 'job_title', 'manager', 'user', 'hire_date', 'status');

/**
 * The lists of Employee Records. The switcher shows every view to everybody, except
 * Contracts Ending, which is HR's. A view lists only what its reader may see, so
 * each one that is empty for most people says why.
 */
export const EmployeeViews = defineView({
  list: { type: 'grid', name: 'all_employees', label: 'All Employees', data: DATA, exportOptions: EXPORT, columns: COLUMNS, sort: BY_NUMBER },
  listViews: {
    active_employees: { type: 'grid', name: 'active_employees', label: 'Active Employees', data: DATA, exportOptions: EXPORT, columns: columns('employee_number', 'name', 'department', 'job_title', 'manager', 'user', 'hire_date'), filter: [ACTIVE], sort: BY_NUMBER },
    my_team: {
      type: 'grid',
      name: 'my_team',
      label: 'My Team',
      data: DATA, exportOptions: EXPORT,
      columns: columns('employee_number', 'name', 'contract_end_date', 'department', 'job_title', 'hire_date'),
      filter: [{ field: 'manager', operator: 'equals', value: '{current_user_id}' }, ACTIVE],
      sort: BY_NUMBER,
      emptyState: { title: 'Nobody reports to you', message: 'People whose manager you are appear here.' },
    },
    i_file_for: {
      type: 'grid',
      name: 'i_file_for',
      label: 'Workers I File For',
      data: DATA, exportOptions: EXPORT,
      columns: columns('employee_number', 'name', 'job_title', 'department', 'manager', 'status'),
      filter: [{ field: 'expense_filer', operator: 'equals', value: '{current_user_id}' }],
      sort: BY_NUMBER,
      emptyState: { title: 'You file for nobody', message: 'HR names who files the expenses of a worker without an account.' },
    },
    my_record: {
      type: 'grid',
      name: 'my_record',
      label: 'My Record',
      data: DATA, exportOptions: EXPORT,
      columns: columns('employee_number', 'name', 'department', 'job_title', 'manager', 'hire_date'),
      filter: [{ field: 'user', operator: 'equals', value: '{current_user_id}' }],
      emptyState: { title: 'There is no record of you yet', message: 'HR creates it and names your account on it.' },
    },
    contracts_ending: {
      type: 'grid',
      name: 'contracts_ending',
      label: 'Contracts Ending',
      // Finance may not read the date, so the list would only refuse them; a manager has the date in My Team.
      requiredPermissions: ['hr_list_contracts_ending'],
      data: DATA, exportOptions: EXPORT,
      columns: columns('employee_number', 'name', 'contract_end_date', 'department', 'manager'),
      filter: [ACTIVE, { field: 'contract_end_date', operator: 'less_than_or_equal', value: '{90_days_from_now}' }],
      sort: [{ field: 'contract_end_date', order: 'asc' }],
      emptyState: { title: 'No contract ends soon', message: 'Active employees whose contract ends within 90 days, or has ended, appear here.' },
    },
  },
});
