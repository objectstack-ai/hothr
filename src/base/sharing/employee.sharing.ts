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
