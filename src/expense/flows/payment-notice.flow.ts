// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { P, cel } from '@objectstack/spec';
import type * as Automation from '@objectstack/spec/automation';

/**
 * The employee is told that their expense report was paid, and when a wrong mark
 * was taken back (#59): the report's number, the amount to pay back and the date.
 * ⛔ Never the bank account, and nothing here reads one.
 *
 * A worker without an account has no inbox, so whoever filed the report is told
 * (docs/phases/03/design.md), in words of their own: the money went to the worker.
 */
const FOR_A_WORKER = P`has(record.filed_for) && record.filed_for != null`;
const FOR_THEMSELVES = P`!has(record.filed_for) || record.filed_for == null`;

const notice = (name: string, label: string, description: string, from: string, condition: ReturnType<typeof P>, template: string, date: ReturnType<typeof cel>): Automation.Flow => ({
  name,
  label,
  description,
  type: 'record_change',
  status: 'active',
  // Whoever marks it: an accountant, for one report or several, or an administrator.
  runAs: 'system',
  variables: [],
  nodes: [
    { id: 'start', type: 'start', label: from, config: { objectName: 'hr_expense_report', triggerType: 'record-after-update', condition } },
    {
      id: 'tell', type: 'notify', label: 'Tell the Employee',
      config: {
        recipients: [cel`record.owner_id`],
        template,
        sourceObject: 'hr_expense_report',
        sourceId: cel`record.id`,
        templateData: { number: cel`record.report_number`, amount: cel`record.reimbursable_amount`, date },
      },
    },
    {
      id: 'tell_filer', type: 'notify', label: 'Tell the Filer',
      config: {
        recipients: [cel`record.owner_id`],
        template: `${template}_worker`,
        sourceObject: 'hr_expense_report',
        sourceId: cel`record.id`,
        templateData: { number: cel`record.report_number`, amount: cel`record.reimbursable_amount`, date, worker: cel`record.pay_to` },
      },
    },
    { id: 'end', type: 'end', label: 'End' },
  ],
  edges: [
    { id: 'e_own', source: 'start', target: 'tell', type: 'conditional', label: 'For themselves', condition: FOR_THEMSELVES },
    { id: 'e_worker', source: 'start', target: 'tell_filer', type: 'conditional', label: 'For a worker', condition: FOR_A_WORKER },
    { id: 'e_end', source: 'tell', target: 'end', type: 'default' },
    { id: 'e_end_filer', source: 'tell_filer', target: 'end', type: 'default' },
  ],
});

export const ExpenseReportPaidNoticeFlow = notice(
  'expense_report_paid_notice',
  'Notice: Expense Report Paid',
  'Tell the employee that their expense report was marked as paid.',
  'Start (expense report paid)',
  P`previous.status != "paid" && record.status == "paid"`,
  'hr_expense_report_paid',
  cel`record.payment_date`,
);

export const ExpenseReportUnpaidNoticeFlow = notice(
  'expense_report_unpaid_notice',
  'Notice: Mark as Paid Undone',
  'Tell the employee that an administrator took the mark of their expense report back.',
  'Start (Mark as Paid undone)',
  P`previous.status == "paid" && record.status == "approved"`,
  'hr_expense_report_unpaid',
  cel`previous.payment_date`,
);
