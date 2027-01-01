// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import { defineBook } from '@objectstack/spec';

/** The manual of the employee record, from `src/docs/`, where the app package's pages live, under All documentation as the one of the expense module is. */
export const HrEmployeeManual = defineBook({
  name: 'hr_employee_manual',
  label: 'HotHR Employee Records Manual',
  description: 'The employee record, private details and bank account: who sees and changes what, somebody who joins or leaves, a first list from Excel, and how many people work here.',
  icon: 'id-card',
  order: 6,
  groups: [
    { key: 'employee', label: 'Employee Records', order: 1, include: 'hr_employee_*' },
  ],
});
