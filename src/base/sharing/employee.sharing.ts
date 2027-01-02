// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import { P } from '@objectstack/spec';

/** A manager reads the record of each direct report, and nothing that is private. */
export const EmployeeManagerSharingRule = {
  name: 'employee_manager_read',
  label: 'Employees: Their Manager',
  description: 'The manager named on an employee record reads the record.',
  object: 'hr_employee',
  type: 'criteria' as const,
  condition: P`record.manager != null`,
  accessLevel: 'read' as const,
  sharedWith: { type: 'field' as const, value: 'manager' },
};

/** The filer reads the record of each worker they file for, for as long as they are named. */
export const EmployeeFilerSharingRule = {
  name: 'employee_filer_read',
  label: 'Employees: Their Filer',
  description: 'The filer named on an employee record reads the record.',
  object: 'hr_employee',
  type: 'criteria' as const,
  condition: P`record.expense_filer != null`,
  accessLevel: 'read' as const,
  sharedWith: { type: 'field' as const, value: 'expense_filer' },
};
