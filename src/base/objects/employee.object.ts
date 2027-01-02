// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { ObjectSchema, Field } from '@objectstack/spec/data';
import { P } from '@objectstack/spec';

/**
 * Employee: what the company knows about somebody who works for it, with or
 * without an account (docs/phases/02/design.md).
 *
 * - **Account** names the user, at most one record per user. While it is filled,
 *   Department and Manager are copies of the user's that the system alone writes
 *   (`./employee.hook.ts`, `../flows/employee-follows-user.flow.ts`), and no
 *   approval reads them. While it is empty they are HR's to enter.
 * - **The owner is the person**, and nobody when they have no account: that is
 *   how somebody reads their own record, and why a former HR person reads none
 *   of those they created.
 * - **Filer** is the one user who files the expenses of somebody without an
 *   account, and reads the record for it, for as long as they are named.
 * - **Planned Last Day, Keep Data Until and Data Reviewed On** are read and written by HR
 *   and administrators alone, and so are Updated At and Updated By: they would tell
 *   everybody else that something was changed which they cannot find
 *   (docs/phases/06/design.md, `./employee_dates.hook.ts`, `../security/permission-sets.ts`).
 * - What is private is on `hr_employee_private` and `hr_employee_bank_account`,
 *   because the platform gives a field to a person, not to a person on certain
 *   records: beside the address, every accountant would read every address.
 */
export const Employee = ObjectSchema.create({
  name: 'hr_employee',
  label: 'Employee',
  pluralLabel: 'Employees',
  icon: 'id-card',
  color: 'blue',
  description: 'Someone who works for the company, with or without an account',

  sharingModel: 'private',
  access: { default: 'private' },
  userActions: { transfer: false },
  nameField: 'name',
  searchableFields: ['name', 'employee_number'],
  highlightFields: ['employee_number', 'department', 'job_title', 'status'],
  // Active or Left is no stage: without this the page takes Status for one, and asks "Change stage?".
  stageField: false,

  fieldGroups: [
    { key: 'basic', label: 'Employee', icon: 'id-card' },
    { key: 'place', label: 'Department and Manager', icon: 'network' },
    { key: 'work', label: 'Employment', icon: 'briefcase' },
  ],

  relatedLists: [
    { list: 'hr_employee_bank_account', label: 'Bank Account', columns: ['account_holder', 'bank_name', 'account_number'] },
    { list: 'hr_employee_private', label: 'Private Details', columns: ['id_type', 'id_number', 'home_address', 'personal_phone'] },
    // Of the checklist and the expense module. The page leaves them out where the module is switched off.
    { list: 'hr_checklist', label: 'Checklists', columns: ['name', 'kind', 'day', 'open_tasks', 'all_tasks', 'status'] },
    { list: 'hr_expense', label: 'Filed Expenses', columns: ['name', 'expense_date', 'category', 'amount', 'paid_by', 'status', 'hr_expense_report'] },
    { list: 'hr_expense_report', label: 'Filed Reports', columns: ['report_number', 'name', 'reimbursable_amount', 'status', 'submitted_date', 'payment_date'] },
  ],

  fields: {
    // The user named by Account, written by the hook.
    // PLATFORM-GAP objectstack-ai/objectstack#48021: the edit form draws it although it is hidden.
    owner_id: Field.lookup('sys_user', { label: 'Owner', system: true, readonly: false, required: false, hidden: true }),

    employee_number: Field.text({ label: 'Employee Number', group: 'basic', required: true, maxLength: 30 }),
    name: Field.text({ label: 'Name', group: 'basic', required: true, searchable: true, maxLength: 200 }),
    user: Field.lookup('sys_user', {
      label: 'Account',
      group: 'basic',
      deleteBehavior: 'set_null',
      description: 'The user this person signs in as; empty for somebody without an account. Set the manager and department of the user first: they replace the ones entered here.',
    }),

    department: Field.lookup('sys_business_unit', {
      label: 'Department',
      group: 'place',
      readonlyWhen: P`has(record.user) && record.user != null`,
      description: 'Of somebody with an account, an administrator sets it on the user.',
    }),
    manager: Field.lookup('sys_user', {
      label: 'Manager',
      group: 'place',
      readonlyWhen: P`has(record.user) && record.user != null`,
      description: 'Of somebody with an account, an administrator sets it on the user.',
    }),
    expense_filer: Field.lookup('sys_user', {
      label: 'Filer',
      group: 'place',
      visibleWhen: P`!has(record.user) || record.user == null`,
      description: 'Who enters this person\'s expenses, as they have no account. Not somebody in HR.',
    }),

    employment_type: Field.select({
      label: 'Employment Type',
      group: 'work',
      required: true,
      options: [
        { value: 'full_time', label: 'Full-time', default: true },
        { value: 'part_time', label: 'Part-time' },
        { value: 'temporary', label: 'Temporary' },
        { value: 'intern', label: 'Intern' },
      ],
    }),
    job_title: Field.text({ label: 'Job Title', group: 'work', maxLength: 100 }),
    hire_date: Field.date({ label: 'Joined On', group: 'work', required: true }),
    contract_end_date: Field.date({
      label: 'Contract Ends On',
      group: 'work',
      description: 'Empty for a contract without an end. The person, their manager, their filer and HR can read it.',
    }),
    probation_end_date: Field.date({
      label: 'Probation Ends On',
      group: 'work',
      description: 'Empty without a probation. The person, their manager, their filer and HR can read it.',
    }),
    planned_last_day: Field.date({
      label: 'Planned Last Day',
      group: 'work',
      visibleWhen: P`!has(record.status) || record.status != "left"`,
      description: 'Only HR and administrators can read it. Once the day is over, the status becomes Left by itself. Empty it when the person stays.',
    }),
    status: Field.select({
      label: 'Status',
      group: 'work',
      required: true,
      options: [
        { value: 'active', label: 'Active', color: 'green', default: true },
        { value: 'left', label: 'Left', color: 'gray' },
      ],
      description: 'Left does not switch off the account; an administrator does that on the user.',
    }),
    last_day: Field.date({
      label: 'Last Day',
      group: 'work',
      visibleWhen: P`has(record.status) && record.status == "left"`,
      requiredWhen: P`has(record.status) && record.status == "left"`,
    }),
    keep_data_until: Field.date({
      label: 'Keep Data Until',
      group: 'work',
      visibleWhen: P`has(record.status) && record.status == "left"`,
      description: 'Filled from HR Settings. HR can change it for this person. Nothing is deleted by itself.',
    }),
    data_reviewed_on: Field.date({
      label: 'Data Reviewed On',
      group: 'work',
      visibleWhen: P`has(record.status) && record.status == "left"`,
      description: 'The day on which HR deleted what need not be kept any longer.',
    }),

    // Written by the system alone, for `../flows/`. Hidden, read-only and system together keep them
    // out of the history, and `../security/permission-sets.ts` from everybody but HR and administrators.
    // Another value for another planned day, and for another Keep Data Until: what a notice was sent
    // for, in place of the day, so that the platform's log of notices does not hold the day itself.
    dates_key: Field.text({ label: 'Dates Key', system: true, readonly: true, hidden: true, maxLength: 40 }),
    data_key: Field.text({ label: 'Data Key', system: true, readonly: true, hidden: true, maxLength: 40 }),
    // The day on which the nightly run made them Left.
    left_by_run: Field.date({ label: 'Left by the Nightly Run On', system: true, readonly: true, hidden: true }),
    // The day on which the date was entered: one entered late is told all the same.
    contract_entered: Field.date({ label: 'Contract End Entered On', system: true, readonly: true, hidden: true }),
    probation_entered: Field.date({ label: 'Probation End Entered On', system: true, readonly: true, hidden: true }),
  },

  validations: [
    {
      name: 'employee_last_day_after_joining',
      type: 'script',
      severity: 'error',
      message: 'Last Day must be on or after Joined On.',
      condition: P`has(record.last_day) && record.last_day != null && has(record.hire_date) && record.hire_date != null && record.last_day < record.hire_date`,
    },
    {
      name: 'employee_contract_end_after_joining',
      type: 'script',
      severity: 'error',
      message: 'Contract Ends On must be on or after Joined On.',
      condition: P`has(record.contract_end_date) && record.contract_end_date != null && has(record.hire_date) && record.hire_date != null && record.contract_end_date < record.hire_date`,
    },
    // Those of the probation and the planned last day are in `./employee_dates.hook.ts`: a rule here
    // answers everybody who may edit, and so would tell a date to who may not read it.
  ],

  indexes: [
    { fields: ['user'], unique: 'organization' },
    { fields: ['employee_number'], unique: 'organization' },
    { fields: ['manager'] },
    { fields: ['expense_filer'] },
    { fields: ['status'] },
  ],

  // No comments: the person, their manager and finance would read what HR writes.
  // PLATFORM-GAP objectstack-ai/objectstack#48421: the search over everything sorts each
  // object by Updated At, and stops as a whole, for every object, when its reader may not read
  // that field here. So employees are not in it; the search of each list still finds them.
  enable: { trackHistory: true, files: false, feeds: false, apiEnabled: true, searchable: false },
});
