// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import type { TranslationData } from '@objectstack/spec/system';

/** English: the base package's own names. A module's rows are in the module. */
export const en: TranslationData = {
  packages: {
    'app.objectstack.hothr': {
      name: 'HotHR',
      description: 'HR for small and mid-size companies, starting with travel and expenses: record what you spent, send it for approval, get paid back.',
    },
  },
  apps: {
    hr_hothr: {
      label: 'HR',
      description: 'What you spent for the company, the trips you ask for beforehand, and the reports that pay you back',
      navigation: { group_expenses: { label: 'Travel and Expenses' } },
    },
  },
  positions: {
    hr_employee: { label: 'Employee', description: 'Anyone who works for the company: records their own expenses and trips, and approves what is sent to them as a manager.' },
    hr_finance_manager: { label: 'Finance Manager', description: 'Signs off expense reports from 2,000 and those of people with no manager, and keeps the expense standards.' },
    hr_expense_accountant: { label: 'Expense Accountant', description: 'Pays employees back for approved expense reports, and keeps the expense standards.' },
  },
  permissions: {
    hr_user: { label: 'HR User', description: 'Every member: records their own expenses and travel requests, and reads the expense standards.' },
    hr_employee: { label: 'Employee', description: 'Records, corrects and deletes their own expenses and travel requests, and attaches the receipts.' },
    hr_finance_manager: { label: 'Finance Manager', description: 'Reads every expense report and travel request, and keeps the expense standards.' },
    hr_expense_accountant: { label: 'Expense Accountant', description: 'Reads every expense report and travel request, and keeps the expense standards.' },
  },
};
