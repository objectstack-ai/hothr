// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { defineStack, type ObjectStackDefinition } from '@objectstack/spec';

import { HrExpenseManual } from './books';
import {
  SubmitForReimbursementAction, SubmitTripForReimbursementAction, SubmitExpenseReportAction, ReopenExpenseReportAction, MarkExpenseReportPaidAction,
  MarkExpenseReportsPaidAction, UndoExpenseReportPaidAction,
  SubmitExpenseRequestAction, ReopenExpenseRequestAction, CancelExpenseRequestAction, CloseExpenseRequestAction,
} from './actions';
import { ExpensePaymentDataset, ExpenseSpendDataset } from './datasets';
import { expenseStandards, expenseStandardsZhCN } from './data';
import {
  ExpenseReportApprovalFlow, ExpenseRequestApprovalFlow, ExpenseApproverReassignFlow,
  ExpenseReportPaidNoticeFlow, ExpenseReportUnpaidNoticeFlow, ExpenseReportNotAskedFlow, ExpenseRequestNotAskedFlow, expenseNoticeTemplates,
} from './flows';
import { Expense, ExpenseReport, ExpenseRequest, ExpenseRequestLine, ExpenseStandard } from './objects';
import { expenseNavigation } from './navigation';
import { expenseHook, expenseReportHook, expenseRequestHook, expenseRequestLineHook } from './objects/hooks';
import {
  ExpenseApproverEditSharingRule, ExpenseReportApproverEditSharingRule, ExpenseRequestApproverEditSharingRule,
} from './sharing';
import { ExpenseCheckSkill, ExpenseFilingSkill } from './skills';
import { ExpenseTranslations } from './translations';
import { ExpenseFlowStepTranslations } from './translations/flow-steps';
import { withFlowStepEnglish } from '../base/translations/_flow-step-english';
import { ExpenseReportViews, ExpenseRequestLineViews, ExpenseRequestViews, ExpenseStandardViews, ExpenseViews } from './views';

export const expenseFlows = [
  ExpenseReportApprovalFlow, ExpenseRequestApprovalFlow, ExpenseApproverReassignFlow, ExpenseReportPaidNoticeFlow, ExpenseReportUnpaidNoticeFlow,
  ExpenseReportNotAskedFlow, ExpenseRequestNotAskedFlow,
];

/**
 * `app.objectstack.hothr.expense`: travel and expenses (「费用报销」), a
 * `type: 'module'` package that adds its entries to the app of HotHR, switched
 * on or off per tenant.
 * Copied on 2027-01-01 from HotCRM 7.2.0 (`src/expense/`, commit c45cf93),
 * where it is frozen; `hotcrm#NNN` in this directory names the HotCRM card
 * that decided a rule.
 *
 * It depends on the base package only. Nothing in the product compares an
 * expense with a standard, and the accountant's Mark as Paid records a payment:
 * no money moves. An expense, a report and a travel request each name a person,
 * and a seed cannot, so only the sample standards are seeded.
 */
export const expenseStack: ObjectStackDefinition = defineStack({
  manifest: {
    id: 'app.objectstack.hothr.expense',
    name: 'HotHR Expenses',
    namespace: 'hr',
    // The artifact's version (ADR-0130 D6), as the range below.
    version: '0.1.0',
    type: 'module',
    description: "HotHR expense module — expenses with their receipts, travel requests, the reports that send expenses to be approved, their payment back, and the company's expense standards.",
    engines: { protocol: '^19.0.0' },
    dependencies: { 'app.objectstack.hothr': '^0.1.0' },
    navigationContributions: expenseNavigation,
  },
  requires: ['automation', 'triggers', 'approvals', 'sharing'],
  objects: [Expense, ExpenseReport, ExpenseRequest, ExpenseRequestLine, ExpenseStandard],
  hooks: [expenseHook, expenseReportHook, expenseRequestHook, expenseRequestLineHook].flat(),
  views: [ExpenseViews, ExpenseReportViews, ExpenseRequestViews, ExpenseRequestLineViews, ExpenseStandardViews],
  actions: [
    SubmitForReimbursementAction, SubmitTripForReimbursementAction, SubmitExpenseReportAction, ReopenExpenseReportAction, MarkExpenseReportPaidAction,
    MarkExpenseReportsPaidAction, UndoExpenseReportPaidAction,
    SubmitExpenseRequestAction, ReopenExpenseRequestAction, CancelExpenseRequestAction, CloseExpenseRequestAction,
  ],
  sharingRules: [ExpenseApproverEditSharingRule, ExpenseReportApproverEditSharingRule, ExpenseRequestApproverEditSharingRule],
  flows: expenseFlows,
  emailTemplates: expenseNoticeTemplates,
  books: [HrExpenseManual],
  datasets: [ExpenseSpendDataset, ExpensePaymentDataset],
  skills: [ExpenseFilingSkill, ExpenseCheckSkill],
  data: [expenseStandards, expenseStandardsZhCN],
  translations: [ExpenseTranslations, withFlowStepEnglish(ExpenseFlowStepTranslations, expenseFlows)],
});
