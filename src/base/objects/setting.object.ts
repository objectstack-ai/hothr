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
 * Administrators alone read and change it, those of the organization as well as the
 * platform's: no permission set of HotHR grants this object, so only the platform's own
 * sets for administrators reach it. `public_read_write` opens the one record to whoever
 * of them did not create it; `private`, or `access: private`, would shut out the
 * administrators of the organization. The Viewer set gets no row, and nobody another organization's
 * (`../security/permission-sets.ts`), and the hook (`./setting.hook.ts`) refuses a change
 * by anybody else again, a second record, and every deletion.
 *
 * Finance Decides From: each expense report keeps the amount it was sent with
 * (`src/expense/objects/expense_report.hook.ts`), and the Finance Managers are told of a
 * change (`../flows/finance-amount-notice.flow.ts`).
 */
export const Setting = ObjectSchema.create({
  name: 'hr_setting',
  label: 'HR Setting',
  pluralLabel: 'HR Settings',
  icon: 'sliders-horizontal',
  color: 'green',
  description: 'What the company sets once for HotHR: one record, kept by an administrator',

  sharingModel: 'public_read_write',
  userActions: { delete: false, import: false, exportCsv: false, transfer: false },
  nameField: 'title',

  fieldGroups: [
    { key: 'expenses', label: 'Expense Reports', icon: 'wallet' },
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
      description: 'An expense report with this total or more goes to a Finance Manager too. 0 sends every report there. Reports already submitted keep the amount they were sent with.',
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
