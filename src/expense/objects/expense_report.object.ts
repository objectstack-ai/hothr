// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { ObjectSchema, Field } from '@objectstack/spec/data';
import { F, P } from '@objectstack/spec';
import { EXPENSE_REPORT_STATUS_OPTIONS } from './_expense-picklists';

/** A report that cites no travel request shows none of the trip's fields (hotcrm#2580). */
const CITES_A_REQUEST = P`has(record.hr_expense_request) && record.hr_expense_request != null && record.hr_expense_request != ""`;

/** Only a report whose trip was cancelled says so (#119). */
const TRIP_WAS_CANCELLED = P`has(record.request_cancelled) && record.request_cancelled == true`;

/** Only a report that was rejected with a comment shows the reason. */
const REJECTED_FOR_A_REASON = P`has(record.rejection_reason) && record.rejection_reason != null && record.rejection_reason != ""`;

/**
 * Expense Report — the expenses a person sends to be paid back, decided and
 * paid as one (REQ-0011, hotcrm#2559). An approver judges a trip as a whole
 * and the expense accountant pays per report, so submission, approval and payment live
 * here, and each expense on it follows it (`expense_report.hook.ts`).
 *
 * A report is made by **Submit for Reimbursement** on one or several of the
 * person's expenses (`../actions/expense.actions.ts`), which also submits it:
 * reporting a single expense takes no extra step.
 *
 * Every report goes to the submitter's manager, or to the manager of the worker
 * it is filed for (`../flows/expense-report-approval.flow.ts`), and from
 * the amount that the company set (on the report's total) to a Finance
 * Manager as well, unless one of them decided already. The project path left with Project Delivery
 * (hotcrm#3214).
 *
 * **Mark as Paid** records that the employee was paid back: a date and a
 * reference. It moves no money and posts nothing.
 *
 * `private` to its submitter (the owner). The approver reaches it through
 * `expense_report_approver_edit`; finance reads every report through its
 * permission sets, and the Expense Accountant marks it paid.
 *
 * Amounts are in the organization's currency, as every amount here is
 * (REQ-0012: multi-currency is not started).
 */
export const ExpenseReport = ObjectSchema.create({
  name: 'hr_expense_report',
  label: 'Expense Report',
  pluralLabel: 'Expense Reports',
  icon: 'wallet',
  color: 'green',
  // The record header draws one button (hotcrm#2720 item 3): the step the report's
  // status moves on by. Each is offered on its own status only, so the header
  // shows one of them at a time; every other action is in ⋯.
  actionLayout: { record: { pinned: ['submit_expense_report', 'reopen_expense_report', 'mark_expense_report_paid'] } },
  description: 'Expenses sent together to be approved and paid back',

  sharingModel: 'private',
  // No Change Owner (hotcrm#2697): the owner is who Submitted the report, by rule,
  // not a holder of work to hand on.
  userActions: { transfer: false },
  nameField: 'name',
  searchableFields: ['name', 'report_number', 'payment_reference'],
  highlightFields: ['report_number', 'total_amount', 'reimbursable_amount', 'status'],

  fieldGroups: [
    { key: 'basic', label: 'Expense Report', icon: 'wallet' },
    // PLATFORM-GAP objectstack-ai/objectstack#48061: the list of expenses goes here, by a group with
    // `relatedList: 'hr_expense'`, so that the approval page shows it (#54).
    { key: 'trip', label: 'Travel Request', icon: 'plane', visibleWhen: CITES_A_REQUEST },
    { key: 'payment', label: 'Payment', icon: 'banknote' },
  ],

  relatedLists: [
    { list: 'hr_expense', columns: ['name', 'expense_date', 'category', 'amount', 'original_amount', 'original_currency', 'no_receipt', 'receipt_number_repeated', 'paid_by', 'merchant', 'status', 'review_notes'] },
    '*',
  ],

  fields: {
    owner_id: Field.lookup('sys_user', {
      label: 'Submitted By',
      group: 'basic',
      system: true,
      readonly: false,
      trackHistory: true,
    }),

    // The worker without an account whose money it was (docs/phases/03/design.md).
    // Written by Submit for Reimbursement, which makes one report per person.
    filed_for: Field.lookup('hr_employee', {
      label: 'For',
      group: 'basic',
      readonly: true,
      deleteBehavior: 'restrict',
      referenceNameVisible: true,
      visibleWhen: P`has(record.filed_for) && record.filed_for != null`,
      description: 'The worker who spent the money, when somebody else files it.',
    }),

    // Whom finance pays: the worker, or who submitted it. A copy of the name,
    // taken once by the report's hook, so a later rename does not change it.
    pay_to: Field.text({ label: 'Pay To', group: 'basic', readonly: true, maxLength: 200 }),

    // Whose bank account Mark as Paid shows: the worker's employee record, or the user who submitted it.
    payee_id: Field.formula({ label: 'Payee ID', hidden: true, returnType: 'text', expression: F`has(record.filed_for) && record.filed_for != null ? record.filed_for : record.owner_id` }),

    // Whom that window names: Pay To, or who submitted it, as on a report approved before Pay To existed.
    payee_name: Field.formula({
      label: 'Payee', hidden: true, returnType: 'text',
      expression: F`has(record.pay_to) && record.pay_to != null && record.pay_to != "" ? record.pay_to : record.owner_id.?name.orValue("")`,
    }),

    // The worker's user, when they got one while the report waits. The approval
    // writes it, to leave them out of the decision on their own money.
    filed_for_user: Field.lookup('sys_user', { label: 'Worker Account', readonly: true, hidden: true }),

    report_number: Field.autonumber({
      label: 'Report Number',
      group: 'basic',
      format: 'ER-{0000}',
    }),

    name: Field.text({
      label: 'Title',
      group: 'basic',
      required: true,
      searchable: true,
      maxLength: 200,
    }),

    // Text: an app cannot yet look up another app's customer (objectstack#25805).
    customer: Field.text({
      label: 'Customer',
      maxLength: 200,
      group: 'basic',
      description: 'The customer the spend was for, when there is one.',
    }),

    // Every expense on the report, and the part the employee paid out of
    // their own pocket, which is what is paid back. A company-paid
    // expense (a ticket bought on the company's account) is on the report so
    // the approver sees the whole trip, and is not paid back.
    // The approved travel request this report is the spending of (F3c,
    // hotcrm#2580). Chosen when the expenses are submitted
    // (`../actions/expense.actions.ts`) and never afterwards: a report is
    // born Submitted and an approved one is frozen. Optional, and at most one;
    // a request may have several reports.
    hr_expense_request: Field.lookup('hr_expense_request', {
      label: 'Travel Request',
      group: 'trip',
      readonly: true,
      visibleWhen: CITES_A_REQUEST,
      description: 'The approved travel request these expenses were spent on.',
      // A Closed one still takes a late report (#56); a Cancelled one takes none.
      lookupFilters: [
        { field: 'owner_id', operator: 'eq', value: '{current_user_id}' },
        { field: 'status', operator: 'in', value: ['approved', 'closed'] },
      ],
      // A line of the list shows the title and the two columns after it: the status tells
      // an open trip from a closed one, the date one trip from another (#83).
      // PLATFORM-GAP objectstack-ai/objectstack#48156: the order of the list cannot be set.
      lookupColumns: ['name', 'status', 'start_date', 'end_date', 'destination'],
      // A request is filed and approved on its own page first; the picker
      // offers no "Create new".
      allowCreate: false,
    }),

    // The request read from the report, for its approver (hotcrm#2580):
    // what was estimated, and what its reports in review, approved or paid
    // add up to, this one included once submitted. Stored copies, written with
    // the submission and kept by `expense_report_request_totals`, because the approver of a report is
    // not always someone who may open the request (a report on a project
    // goes to the project's manager; the request may have gone to the
    // traveler's manager). Empty on a report with no request.
    request_estimated_amount: Field.currency({
      label: 'Trip Estimate',
      group: 'trip',
      readonly: true,
      visibleWhen: CITES_A_REQUEST,
      description: 'The estimated amount on the travel request.',
    }),

    request_reported_amount: Field.currency({
      label: 'Reported for the Trip',
      group: 'trip',
      readonly: true,
      visibleWhen: CITES_A_REQUEST,
      description: 'The totals of the travel request\'s submitted, approved and paid reports.',
    }),

    // A sign, never a block (REQ-0011 F3c, AGENTS.md rule 8): an approver
    // can approve a report over the estimate.
    request_over_estimate: Field.formula({
      label: 'Over the Trip Estimate',
      group: 'trip',
      visibleWhen: CITES_A_REQUEST,
      returnType: 'boolean',
      // Empty, not "No", on a report with no request, so the detail page
      // folds it away with the other empty fields.
      expression: F`has(record.hr_expense_request) && record.hr_expense_request != null && record.hr_expense_request != "" ? coalesce(record.request_reported_amount, 0) > coalesce(record.request_estimated_amount, 0) : null`,
    }),

    total_amount: Field.summary({
      label: 'Total',
      group: 'basic',
      scale: 2,
      readonly: true,
      currencyConfig: { currencyMode: 'dynamic' },
      summaryOperations: {
        object: 'hr_expense',
        field: 'amount',
        function: 'sum',
        relationshipField: 'hr_expense_report',
      },
    }),

    reimbursable_amount: Field.summary({
      label: 'To Pay Back',
      group: 'basic',
      scale: 2,
      readonly: true,
      description: 'The expenses the employee paid themselves.',
      currencyConfig: { currencyMode: 'dynamic' },
      summaryOperations: {
        object: 'hr_expense',
        field: 'amount',
        function: 'sum',
        relationshipField: 'hr_expense_report',
        filter: { paid_by: 'employee' },
      },
    }),

    // A sign, never a block (#119): a cancelled trip can have cost money, and whoever decides
    // or pays the report reads that it was called off. A stored copy, as the amounts below are:
    // written with the submission (`expense_report_rules`) and when the trip is cancelled
    // (`expense_request_cancelled_sign`). Empty on every other report. Here, right after the
    // amounts and not with the trip: whoever approves reads the total, and may not scroll (#149).
    request_cancelled: Field.boolean({
      label: 'Trip Cancelled',
      group: 'basic',
      readonly: true,
      visibleWhen: TRIP_WAS_CANCELLED,
      description: 'Whether the traveler cancelled the trip. None of its reports was paid when it was cancelled.',
    }),

    // The signs of its expenses (#58), counted here because the approval page shows the
    // fields of the report and not its expenses.
    expenses_without_receipt: Field.summary({
      label: 'Without Receipt',
      group: 'basic',
      readonly: true,
      description: 'How many expenses have nothing attached.',
      summaryOperations: {
        object: 'hr_expense',
        field: 'id',
        function: 'count',
        relationshipField: 'hr_expense_report',
        filter: { no_receipt: true },
      },
    }),

    expenses_with_repeated_number: Field.summary({
      label: 'Number Reused',
      group: 'basic',
      readonly: true,
      description: 'How many expenses have a receipt number that is on another expense too.',
      summaryOperations: {
        object: 'hr_expense',
        field: 'id',
        function: 'count',
        relationshipField: 'hr_expense_report',
        filter: { receipt_number_repeated: true },
      },
    }),

    // Moved by the buttons and the approval, never picked from a list.
    status: Field.select({
      label: 'Status',
      group: 'basic',
      uiReadonly: true,
      required: true,
      trackHistory: true,
      options: EXPENSE_REPORT_STATUS_OPTIONS.map((o) => (o.value === 'draft' ? { ...o, default: true } : o)),
    }),

    // Stamped by the approval when the report is submitted: the submitter's
    // manager, or the manager of the worker it is filed for.
    approver: Field.lookup('sys_user', {
      label: 'Approver',
      group: 'basic',
      readonly: true,
    }),

    // Who gave the first of two approvals, written by the approval. The second
    // step leaves this person out (`../flows/expense-report-approval.flow.ts`).
    first_approver: Field.lookup('sys_user', {
      label: 'First Approver',
      group: 'basic',
      readonly: true,
      hidden: true,
    }),

    // The comment of the person who rejected it, written by the approval and
    // emptied when the report is sent again. Its history keeps the old words.
    rejection_reason: Field.textarea({
      label: 'Reason for Rejection',
      group: 'basic',
      readonly: true,
      visibleWhen: REJECTED_FOR_A_REASON,
      description: 'What the person who rejected it wrote.',
    }),

    // The company's amount at the moment the report was sent, written by the hook; the
    // approval compares with this one, so a change does not touch a report that waits (#86).
    finance_review_amount: Field.currency({
      label: 'Finance Decides From',
      group: 'basic',
      readonly: true,
      description: 'With this total or more, a Finance Manager decides too. Taken from the company\'s setting when the report was submitted.',
    }),

    submitted_date: Field.datetime({ label: 'Submitted On', group: 'basic', readonly: true }),
    approved_date: Field.datetime({ label: 'Approved On', group: 'basic', readonly: true }),

    description: Field.textarea({ label: 'Remarks', group: 'basic' }),

    // Where an agent or a rule writes what it found (a missing receipt, a
    // duplicate, a meal over the usual amount) and the approver reads it
    // before deciding. The product writes nothing here itself
    // (REQ-0011: agents check, the app provides the place).
    review_notes: Field.textarea({
      label: 'Review Notes',
      group: 'basic',
      description: 'What a check found, for the approver to read.',
    }),

    // Written by Mark as Paid, never by hand.
    // The history keeps what Undo Mark as Paid empties.
    payment_date: Field.date({ label: 'Paid On', group: 'payment', readonly: true }),
    payment_reference: Field.text({ label: 'Payment Reference', group: 'payment', maxLength: 100, readonly: true }),

    // PLATFORM-GAP objectstack-ai/objectstack#48143: Mark as Paid starts with today, and an action's
    // parameter starts with the value of a field only. Today is the company's, by its time zone.
    // Text, as a date formula gives an instant, which a date parameter refuses.
    pay_today: Field.formula({ label: 'Today', hidden: true, returnType: 'text', expression: F`isoDate(today())` }),
  },

  validations: [
    {
      name: 'expense_report_status_progression',
      type: 'state_machine',
      severity: 'error',
      message: 'This status change is not allowed. A report moves Draft → Submitted → Approved → Paid; a submitted report can be recalled to Draft, and a rejected one goes back to Draft to be corrected.',
      field: 'status',
      // Protocol 19 asks for an entry contract (`state-machine-no-initial-states`). Every state is listed: a
      // record (an import or an integration included) may still be created in any of them, as on 18.6.
      // Narrowing this to the first state is a product decision of its own, not part of the upgrade.
      initialStates: ['draft', 'submitted', 'approved', 'paid', 'rejected'],
      transitions: {
        draft: ['submitted'],
        submitted: ['approved', 'rejected', 'draft'],
        approved: ['paid'],
        // Undo Mark as Paid alone makes this move: `expense_report_rules` refuses it to
        // every person (#59).
        paid: ['approved'],
        rejected: ['draft'],
      },
    },
  ],

  indexes: [
    { fields: ['owner_id'] },
    { fields: ['status'] },
    { fields: ['approver'] },
    { fields: ['filed_for'] },
    { fields: ['hr_expense_request'] },
  ],

  enable: {
    trackHistory: true,
    files: true,
    apiEnabled: true,
    apiMethods: ['get', 'list', 'create', 'update', 'delete'],
  },
});
