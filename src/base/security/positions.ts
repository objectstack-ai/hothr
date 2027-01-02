// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

/** What an administrator assigns to people; each hands out one permission set. */
export const HrPositions = [
  {
    name: 'hr_employee',
    label: 'Employee',
    description: 'Anyone who works for the company: records their own expenses and trips, and approves what is sent to them as a manager.',
    permissionSets: ['hr_employee'],
  },
  {
    name: 'hr_finance_manager',
    label: 'Finance Manager',
    description: 'Signs off expense reports from 2,000 and those of people with no manager, and keeps the expense standards.',
    permissionSets: ['hr_finance_manager'],
  },
  {
    name: 'hr_expense_accountant',
    label: 'Expense Accountant',
    description: 'Pays employees back for approved expense reports, and keeps the expense standards.',
    permissionSets: ['hr_expense_accountant'],
  },
  {
    name: 'hr_specialist',
    label: 'HR',
    description: 'Keeps the employee records, private details and bank accounts, and reads all of them in full. Not for somebody who also approves or pays expenses.',
    permissionSets: ['hr_specialist'],
  },
];
