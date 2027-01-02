// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { ObjectSchema, Field } from '@objectstack/spec/data';
import { F, P } from '@objectstack/spec';
import { EXPENSE_FINANCE_REVIEW_AMOUNT } from '../_thresholds';

/**
 * HR Settings: what a company sets once for HotHR, in one record for each organization
 * (#86). It is in the base package, so that every module can read it and add what it
 * needs. Without the record the values that HotHR starts with hold, so nothing is
 * seeded: a seed could set a value back at an update.
 *
 * Administrators read and change it, those of the organization as well as the platform's,
 * and so does HR, except the amount of the expense reports, which the hook keeps from HR.
 * The platform's own sets and that of HR reach it, and the row rules in
 * `../security/permission-sets.ts` say who reads the record and who changes it without
 * having created it. `public_read` leaves both to them;
 * `private`, or `access: private`, would shut out the administrators of the organization.
 * The hook (`./setting.hook.ts`) refuses a change by anybody else again, a second record,
 * and every deletion.
 *
 * Finance Decides From: each expense report keeps the amount it was sent with
 * (`src/expense/objects/expense_report.hook.ts`), and the Finance Managers are told of a
 * change (`../flows/finance-amount-notice.flow.ts`).
 *
 * The three numbers of employment (docs/phases/06/design.md): an empty number of days
 * counts as the one HotHR starts with, as in a record that is older than the field.
 */
export const Setting = ObjectSchema.create({
  name: 'hr_setting',
  label: 'HR Setting',
  pluralLabel: 'HR Settings',
  icon: 'sliders-horizontal',
  color: 'green',
  description: 'What the company sets once for HotHR: one record, kept by HR and the administrators',

  sharingModel: 'public_read',
  userActions: { delete: false, import: false, exportCsv: false, transfer: false },
  nameField: 'title',

  fieldGroups: [
    { key: 'expenses', label: 'Expense Reports', icon: 'wallet' },
    { key: 'employment', label: 'Employment', icon: 'briefcase' },
  ],

  fields: {
    title: Field.formula({ label: 'Title', hidden: true, returnType: 'text', expression: F`string(record.expense_finance_review_amount)` }),

    expense_finance_review_amount: Field.currency({
      label: 'Finance Decides From',
      group: 'expenses',
      required: true,
      min: 0,
      defaultValue: EXPENSE_FINANCE_REVIEW_AMOUNT,
      trackHistory: true,
      description: 'An expense report with this total or more goes to a Finance Manager too. 0 sends every report there. Reports already submitted keep the amount they were sent with. Only an administrator changes it.',
    }),
    contract_notice_days: Field.number({
      label: 'Days Before a Contract Ends',
      group: 'employment',
      scale: 0,
      min: 0,
      max: 90,
      defaultValue: 60,
      trackHistory: true,
      description: 'When HR and the manager get the first notice: 8 to 90 days before. The second comes 7 days before. 0 sends only the second. Empty counts as 60.',
    }),
    probation_notice_days: Field.number({
      label: 'Days Before a Probation Ends',
      group: 'employment',
      scale: 0,
      min: 0,
      max: 90,
      defaultValue: 30,
      trackHistory: true,
      description: 'When HR and the manager get the first notice: 8 to 90 days before. The second comes 7 days before. 0 sends only the second. Empty counts as 30.',
    }),
    keep_data_months: Field.number({
      label: 'Keep Data for (Months)',
      group: 'employment',
      scale: 0,
      min: 1,
      max: 600,
      trackHistory: true,
      description: 'How long you keep the data of somebody who left, counted from the last day. Ask what the law of your country says. Then HR is told when the time is over. Nothing is deleted by itself.',
    }),

    // The same value in every record, written by the hook, so that the index below lets one in.
    only_one: Field.text({ label: 'Only One', readonly: true, hidden: true, maxLength: 10 }),
  },

  validations: [
    // As on the amount of an expense, which is compared with this one.
    {
      name: 'setting_finance_amount_decimals',
      type: 'cross_field',
      severity: 'error',
      message: 'The amount can have at most two decimals.',
      fields: ['expense_finance_review_amount'],
      condition: P`record.expense_finance_review_amount != null
        && abs(record.expense_finance_review_amount - round(record.expense_finance_review_amount * 100.0) / 100.0) > 0.00000001`,
    },
    {
      name: 'setting_contract_notice_days',
      type: 'cross_field',
      severity: 'error',
      message: 'Enter 8 to 90 days, or 0 for no first notice.',
      fields: ['contract_notice_days'],
      condition: P`record.contract_notice_days != null && record.contract_notice_days != 0 && record.contract_notice_days < 8`,
    },
    {
      name: 'setting_probation_notice_days',
      type: 'cross_field',
      severity: 'error',
      message: 'Enter 8 to 90 days, or 0 for no first notice.',
      fields: ['probation_notice_days'],
      condition: P`record.probation_notice_days != null && record.probation_notice_days != 0 && record.probation_notice_days < 8`,
    },
  ],

  indexes: [{ fields: ['only_one'], unique: 'organization' }],

  enable: {
    trackHistory: true,
    files: false,
    feeds: false,
    apiEnabled: true,
    // Delete is let through to the hook, whose refusal says what to do instead.
    apiMethods: ['get', 'list', 'create', 'update', 'delete'],
  },
});
