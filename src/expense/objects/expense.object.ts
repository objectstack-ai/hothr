// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { ObjectSchema, Field } from '@objectstack/spec/data';
import { P } from '@objectstack/spec';
import {
  EXPENSE_CATEGORY_OPTIONS, EXPENSE_PAID_BY_OPTIONS, EXPENSE_SOURCE_OPTIONS, EXPENSE_STATUS_OPTIONS,
} from './_expense-picklists';

/**
 * Expense — a cost a person spent for the company, with its receipt attached
 * (REQ-0011, hotcrm#2556).
 *
 * An expense is sent, decided and paid back on an expense report
 * (`./expense_report.object.ts`, hotcrm#2559): Submit for Reimbursement puts
 * the selected expenses on a report and submits it, and each expense's status
 * follows its report's. An expense is no longer approved on its own.
 *
 * An expense names no project: project costs are HotPSA's.
 *
 * The amount is in the organization's currency, as every amount here is. What the
 * receipt says in another currency stands beside it (#87), and nothing adds it up.
 *
 * `private` to the person who spent it (the owner). Whoever approves its
 * report reaches it through `expense_approver_edit`, which shares it to the
 * `approver` copied from the report (`../sharing/expense.sharing.ts`).
 */
export const Expense = ObjectSchema.create({
  name: 'hr_expense',
  label: 'Expense',
  pluralLabel: 'Expenses',
  icon: 'receipt',
  color: 'green',
  // The record header draws one button (hotcrm#2720 item 3): Submit for
  // Reimbursement. Every other action of the expense is in the header's ⋯ menu.
  actionLayout: { record: { pinned: ['submit_for_reimbursement'] } },
  description: 'A cost a person spent for the company, with its receipt',

  sharingModel: 'private',

  // No "+ New" on a report's Expenses list, whatever the report's status. An
  // expense reaches a report only through Submit for Reimbursement: the
  // report field is read-only, so the platform drops a report a person names
  // and the new expense would land on no report at all. A related list's
  // create toolbar evaluates this against the HOST record, and only a report
  // carries a report number, so the project page's Expenses list keeps it. On an
  // employee's page (the host with an employee number) their filer alone has it.
  //
  // No Change Owner (hotcrm#2697): the owner is who Spent the money, by rule, not a
  // holder of work to hand on.
  userActions: {
    create: {
      visibleWhen: P`!has(record.report_number)
        && (!has(record.employee_number) || (has(record.expense_filer) && record.expense_filer == current_user.id))`,
    },
    transfer: false,
  },
  nameField: 'name',
  // `receipt_key` too: whoever types a number without its spaces finds every way it was written.
  searchableFields: ['name', 'merchant', 'receipt_number', 'receipt_key'],
  highlightFields: ['amount', 'expense_date', 'paid_by', 'status'],

  fieldGroups: [
    { key: 'basic', label: 'Expense', icon: 'receipt' },
  ],

  fields: {
    owner_id: Field.lookup('sys_user', {
      label: 'Recorded By',
      group: 'basic',
      system: true,
      readonly: false,
      trackHistory: true,
    }),

    name: Field.text({
      label: 'Description',
      group: 'basic',
      required: true,
      maxLength: 200,
    }),

    // The worker without an account who spent the money (docs/phases/03/design.md);
    // empty when the person who recorded it did. Set on create alone, by the
    // worker's filer (`./expense.hook.ts`), from the worker's page or an import.
    // The approver need not be able to open the employee, so the name is served.
    filed_for: Field.lookup('hr_employee', {
      label: 'For',
      group: 'basic',
      deleteBehavior: 'restrict',
      referenceNameVisible: true,
      allowCreate: false,
      lookupFilters: [{ field: 'expense_filer', operator: 'eq', value: '{current_user_id}' }],
      visibleWhen: P`has(record.filed_for) && record.filed_for != null`,
      description: 'The worker who spent the money, when somebody else files it.',
    }),

    expense_date: Field.date({
      label: 'Date',
      group: 'basic',
      required: true,
      description: 'The day the money was spent, such as the day a hotel was paid in advance. Not in the future.',
    }),

    category: Field.select({
      label: 'Category',
      group: 'basic',
      required: true,
      options: EXPENSE_CATEGORY_OPTIONS,
    }),

    amount: Field.currency({
      label: 'Amount',
      group: 'basic',
      required: true,
      min: 0,
    }),

    // What the receipt says, when it is in another currency (#87): for the person who checks it.
    // ⛔ No exchange rate and no amount at home: Amount is what is paid back, and the employee
    // types it. No figure and no total reads these two. `expense_original_currency` keeps them
    // together. The decimals are the currency's own, so 10.125 KWD is saved.
    original_amount: Field.currency({
      label: 'Original Amount',
      description: 'The amount on a receipt in another currency. Leave empty otherwise.',
      group: 'basic',
      min: 0,
      currencyConfig: { currencyMode: 'record', currencyField: 'original_currency' },
    }),
    original_currency: Field.text({
      label: 'Original Currency',
      description: 'The currency on the receipt, such as EUR. Kept only with an original amount.',
      group: 'basic',
      valueDomain: 'iso_4217_currency',
    }),

    // REQ-0011's first model: who paid, where, on which receipt, and how the
    // record arrived. Paid By is the one required of them: To Pay Back adds
    // only the expenses an employee paid, so one that names nobody would drop
    // out of it. An expense created without it is the employee's, the default,
    // so the form asks for nothing more.
    paid_by: Field.select({
      label: 'Paid By',
      group: 'basic',
      required: true,
      options: EXPENSE_PAID_BY_OPTIONS,
      description: 'The employee, who is paid back, or the company.',
    }),

    merchant: Field.text({
      label: 'Merchant',
      group: 'basic',
      maxLength: 200,
    }),

    receipt_number: Field.text({
      label: 'Receipt Number',
      group: 'basic',
      maxLength: 100,
    }),

    // Two signs for the approver and finance (#58), never a block: the expense has no
    // attachment, and its receipt number is on another expense, whoever filed that one.
    // The platform counts the attachments, whenever one is added or removed.
    receipt_count: Field.summary({
      label: 'Receipts',
      group: 'basic',
      readonly: true,
      hidden: true,
      description: 'How many files are attached.',
      summaryOperations: {
        object: 'sys_attachment',
        field: 'id',
        function: 'count',
        relationshipField: 'parent_id',
        filter: { parent_object: 'hr_expense' },
      },
    }),

    // Written by `expense_receipt_missing` from the count, a moment after it moves.
    no_receipt: Field.boolean({
      label: 'No Receipt',
      group: 'basic',
      readonly: true,
      defaultValue: true,
      description: 'Nothing is attached to this expense.',
    }),

    // Written by `expense_receipt_number`. It says only that the number is on another
    // expense, never whose.
    receipt_number_repeated: Field.boolean({
      label: 'Number Reused',
      group: 'basic',
      readonly: true,
      defaultValue: false,
      description: 'The receipt number is on another expense too.',
    }),

    // The receipt number without spaces and in capitals, which is what is compared.
    receipt_key: Field.text({
      label: 'Receipt Number, Compared',
      group: 'basic',
      readonly: true,
      hidden: true,
      maxLength: 100,
    }),

    source: Field.select({
      label: 'Source',
      group: 'basic',
      options: EXPENSE_SOURCE_OPTIONS,
      description: 'Typed by a person, written by an agent, or imported.',
    }),

    is_billable: Field.boolean({
      label: 'Billable',
      group: 'basic',
      defaultValue: false,
      description: 'Whether this expense is passed on to the customer.',
    }),

    // The report it was sent on (hotcrm#2559). Written by Submit for
    // Reimbursement, never by hand, so an expense cannot be slipped onto a
    // report already decided: the platform drops a person's value before any
    // hook runs, on create and on update alike (pinned in
    // `test/expense-module.test.ts`).
    hr_expense_report: Field.lookup('hr_expense_report', {
      label: 'Expense Report',
      group: 'basic',
      readonly: true,
    }),

    // Follows the report (`expense_report.hook.ts`): Submitted, Approved or
    // Rejected with it, and back to Draft when it is recalled or corrected.
    // Read-only to people since per-expense approval retired (hotcrm#2559).
    status: Field.select({
      label: 'Status',
      group: 'basic',
      required: true,
      readonly: true,
      trackHistory: true,
      options: EXPENSE_STATUS_OPTIONS.map((o) => (o.value === 'draft' ? { ...o, default: true } : o)),
    }),

    // The report's approver, copied onto each of its expenses when the
    // report's approval names one (`expense_report.hook.ts`), so the approver
    // can open the expenses they decide (`expense_approver_edit`).
    approver: Field.lookup('sys_user', {
      label: 'Approver',
      group: 'basic',
      readonly: true,
    }),

    notes: Field.textarea({ label: 'Notes', group: 'basic' }),

    // Where an assistant or a rule writes what it found on this one expense
    // (over a standard, a receipt number seen before, a missing receipt), and
    // the approver reads it in the report's expense list (hotcrm#2616, F4a).
    // The report and the travel request carry the same field. The product
    // writes nothing here itself, and nothing compares (REQ-0011: agents
    // check, the app provides the place). It locks with the expense's other
    // fields once the expense is on a sent report (`./expense.hook.ts`).
    review_notes: Field.textarea({
      label: 'Review Notes',
      group: 'basic',
      description: 'What a check found, for the approver to read.',
    }),
  },

  validations: [
    {
      name: 'expense_status_progression',
      type: 'state_machine',
      severity: 'error',
      message: 'This status change is not allowed. An expense follows its report: Draft → Submitted → Approved or Rejected, and back to Draft when the report is recalled or corrected.',
      field: 'status',
      // Protocol 19 asks for an entry contract (`state-machine-no-initial-states`). Every state is listed: a
      // record (an import or an integration included) may still be created in any of them, as on 18.6.
      // Narrowing this to the first state is a product decision of its own, not part of the upgrade.
      initialStates: ['draft', 'submitted', 'approved', 'rejected'],
      transitions: {
        draft: ['submitted'],
        submitted: ['approved', 'rejected', 'draft'],
        approved: [],
        rejected: ['draft'],
      },
    },
    // A currency field has no limit on its decimals on platform 19, so a rule
    // holds the amount to the cent. Judged only when the amount is written anew:
    // an older expense with more decimals can still be changed elsewhere, and
    // put on a report. The tolerance lets through an amount that a caller added
    // up (0.1 + 0.2 is 0.30000000000000004), far below any decimal one types.
    {
      name: 'expense_amount_decimals',
      type: 'cross_field',
      severity: 'error',
      message: 'Amount can have at most two decimals.',
      fields: ['amount'],
      condition: P`record.amount != null && (previous == null || record.amount != previous.amount)
        && abs(record.amount - round(record.amount * 100.0) / 100.0) > 0.00000001`,
    },
    // Nothing to pay back (#147), and the smallest amount is 0.01. Judged like the decimals, only when
    // the amount is written anew, and with their tolerance: what they let through as 0 is refused here.
    // Below 0 is the field's own `min`.
    {
      name: 'expense_amount_zero',
      type: 'cross_field',
      severity: 'error',
      message: 'Amount cannot be 0. Enter what was paid.',
      fields: ['amount'],
      condition: P`record.amount != null && (previous == null || record.amount != previous.amount)
        && record.amount >= 0.0 && record.amount <= 0.00000001`,
    },
    // The latest day taken is today in UTC+14, as for Paid On (`../actions/expense.actions.ts`): the
    // server does not know the caller's day. Judged only when the date is written anew (#147).
    {
      name: 'expense_date_future',
      type: 'cross_field',
      severity: 'error',
      message: 'Date cannot be in the future. Enter the day the money was spent, also when it was paid in advance.',
      fields: ['expense_date'],
      condition: P`record.expense_date != null && (previous == null || record.expense_date != previous.expense_date)
        && date(record.expense_date) > now() + duration("14h")`,
    },
  ],

  indexes: [
    { fields: ['owner_id'] },
    { fields: ['status'] },
    { fields: ['expense_date'] },
    { fields: ['hr_expense_report'] },
    { fields: ['filed_for'] },
    // A duplicate check by receipt number is one indexed query (hotcrm#2616).
    { fields: ['receipt_number'] },
    { fields: ['receipt_key'] },
  ],

  enable: {
    trackHistory: true,
    files: true,
    apiEnabled: true,
    apiMethods: ['get', 'list', 'create', 'update', 'delete'],
  },
});
