// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { TranslationData } from '@objectstack/spec/system';
import { employee } from './employee.en';

/** English: the base package's own names. A module's rows are in the module. */
export const en: TranslationData = {
  ...employee,
  packages: {
    'app.objectstack.hothr': {
      name: 'HotHR',
      description: 'HR for small and mid-size companies, starting with travel and expenses: record what you spent, send it for approval, get paid back.',
    },
  },
  apps: {
    hr_hothr: {
      label: 'HR',
      description: 'Your record, what you spent for the company, the trips you ask for beforehand, and the reports that pay you back',
      navigation: {
        group_expenses: { label: 'Travel and Expenses' },
        group_leave: { label: 'Leave' },
        group_checklist: { label: 'Joining and Leaving' },
        nav_employees: { label: 'Employee Records' },
        nav_my_record: { label: 'Employee Records' },
        nav_settings: { label: 'HR Settings' },
      },
    },
  },
  positions: {
    hr_employee: { label: 'Employee', description: 'Anyone who works for the company: records their own expenses and trips, and approves what is sent to them as a manager.' },
    hr_finance_manager: { label: 'Finance Manager', description: 'Signs off expense reports from the amount your company set and those of people with no manager, and keeps the expense standards.' },
    hr_expense_accountant: { label: 'Expense Accountant', description: 'Pays employees back for approved expense reports, and keeps the expense standards.' },
    hr_specialist: { label: 'HR', description: 'Keeps the employee records, private details and bank accounts, and reads all of them in full. Not for somebody who also approves or pays expenses.' },
  },
  permissions: {
    hr_user: { label: 'HR User', description: 'Every member: records their own expenses and travel requests, and reads the expense standards.' },
    hr_employee: { label: 'Employee', description: 'Records, corrects and deletes their own expenses and travel requests, and attaches the receipts.' },
    hr_finance_manager: { label: 'Finance Manager', description: 'Reads every expense report and travel request, and keeps the expense standards.' },
    hr_expense_accountant: { label: 'Expense Accountant', description: 'Reads every expense report and travel request, and keeps the expense standards.' },
    hr_specialist: { label: 'HR', description: 'Keeps the employee records, private details and bank accounts, and reads all of them in full.' },
  },
  datasets: {
    hr_headcount: {
      label: 'Headcount that you can see',
      description: 'Employee records with the status Active, with or without an account, also of people who join on a later day, as far as the person who asks may see them. HR, finance and administrators see everybody. A manager sees themselves and their direct reports. Whoever files the expenses of workers without an account sees those workers too. Anybody else sees only themselves. To all who are not HR, finance or an administrator, a manager and a filer included, say that it is not the whole company.',
      dimensions: {
        department: { label: 'Department', description: 'The department the employee belongs to today, without the departments below it.' },
        employment_type: { label: 'Employment Type', description: 'Full-time, part-time, temporary or intern.' },
      },
      measures: {
        headcount: { label: 'Headcount that you can see', description: 'The number of employees with the status Active that the person who asks may see, also those who join on a later day. People with the status Left are not in it.' },
      },
    },
  },
  books: {
    hr_employee_manual: {
      label: 'HotHR Employee Records Manual',
      description: 'The employee record, private details and bank account: who sees and changes what, somebody who joins or leaves, a first list from Excel, and how many people work here.',
      groups: { employee: { label: 'Employee Records' } },
    },
  },
};
