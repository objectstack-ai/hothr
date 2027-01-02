// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { EmailTemplateDefinition } from '@objectstack/spec/system';

/**
 * The words of the expense notices, per language, as in `../../base/flows/notice-templates.ts`.
 * They name the report or trip, the amount and the day, ⛔ never a bank account.
 */
type Variables = NonNullable<EmailTemplateDefinition['variables']>;
const PAYMENT: Variables = [
  { name: 'number', type: 'string', required: true, description: 'Number of the expense report' },
  { name: 'amount', type: 'number', required: true, description: 'Amount to pay back' },
  { name: 'date', type: 'date', required: true, description: 'Day of the payment' },
];
const NUMBER: Variables = [{ name: 'number', type: 'string', required: true, description: 'Number of the expense report or travel request' }];
const WORKER: Variables = [...PAYMENT, { name: 'worker', type: 'string', required: true, description: 'The worker who is paid' }];

const notice = (name: string, label: string, words: Record<string, readonly [subject: string, body: string]>, variables = PAYMENT): EmailTemplateDefinition[] =>
  Object.entries(words).map(([locale, [subject, body]]) => ({
    name, label, locale, subject, bodyText: body, bodyHtml: `<p>${body}</p>`, active: true, variables,
  }));

export const expenseNoticeTemplates = [
  ...notice('hr_expense_report_paid', 'Expense Report Paid', {
    'en-US': ['Expense report {{number}} is paid', 'Paid back to you on {{date | date:long}}: {{amount | number:2}}.'],
    'zh-CN': ['报销单 {{number}} 已付款', '{{date | date:long}}报销给你：{{amount | number:2}}。'],
    'ja-JP': ['経費精算書 {{number}} が支払われました', '{{date | date:long}}の払戻額：{{amount | number:2}}。'],
    'es-ES': ['El informe de gastos {{number}} está pagado', 'Reembolsado el {{date | date:long}}: {{amount | number:2}}.'],
  }),
  ...notice('hr_expense_report_unpaid', 'Mark as Paid Undone', {
    'en-US': ['Expense report {{number}} is no longer marked as paid', 'The payment of {{amount | number:2}} on {{date | date:long}} was marked by mistake. The report is Approved and waits for its payment.'],
    'zh-CN': ['报销单 {{number}} 的已付款标记已撤销', '{{date | date:long}}付款 {{amount | number:2}} 是误标记。报销单回到已批准，等待付款。'],
    'ja-JP': ['経費精算書 {{number}} の支払済みが取り消されました', '{{date | date:long}}の {{amount | number:2}} の支払いは誤って記録されたものです。精算書は承認済みに戻り、支払いを待っています。'],
    'es-ES': ['El informe de gastos {{number}} ya no está marcado como pagado', 'El pago de {{amount | number:2}} del {{date | date:long}} se marcó por error. El informe está aprobado y espera su pago.'],
  }),
  // The same two for whoever filed the report of a worker without an account.
  ...notice('hr_expense_report_paid_worker', 'Expense Report of a Worker Paid', {
    'en-US': ['Expense report {{number}} is paid', 'Paid back to {{worker}} on {{date | date:long}}: {{amount | number:2}}. Please tell them.'],
    'zh-CN': ['报销单 {{number}} 已付款', '{{date | date:long}}报销给{{worker}}：{{amount | number:2}}。请转告本人。'],
    'ja-JP': ['経費精算書 {{number}} が支払われました', '{{date | date:long}}の{{worker}}さんへの払戻額：{{amount | number:2}}。本人にお伝えください。'],
    'es-ES': ['El informe de gastos {{number}} está pagado', 'Reembolsado a {{worker}} el {{date | date:long}}: {{amount | number:2}}. Avísele, por favor.'],
  }, WORKER),
  ...notice('hr_expense_report_unpaid_worker', 'Mark as Paid of a Worker Undone', {
    'en-US': ['Expense report {{number}} is no longer marked as paid', 'The payment of {{amount | number:2}} to {{worker}} on {{date | date:long}} was marked by mistake. The report is Approved and waits for its payment.'],
    'zh-CN': ['报销单 {{number}} 的已付款标记已撤销', '{{date | date:long}}付给{{worker}}的 {{amount | number:2}} 是误标记。报销单回到已批准，等待付款。'],
    'ja-JP': ['経費精算書 {{number}} の支払済みが取り消されました', '{{date | date:long}}の{{worker}}さんへの {{amount | number:2}} の支払いは誤って記録されたものです。精算書は承認済みに戻り、支払いを待っています。'],
    'es-ES': ['El informe de gastos {{number}} ya no está marcado como pagado', 'El pago de {{amount | number:2}} a {{worker}} del {{date | date:long}} se marcó por error. El informe está aprobado y espera su pago.'],
  }, WORKER),
  // Its approval never began, or stopped between two steps: the words are true of both.
  ...notice('hr_expense_report_back_to_draft', 'Expense Report Back to Draft', {
    'en-US': ['Expense report {{number}} is a draft again', 'Its approval did not finish. Open it and choose Submit to send it again.'],
    'zh-CN': ['报销单 {{number}} 已回到草稿', '它的审批没有完成。请打开它，再次提交。'],
    'ja-JP': ['経費精算書 {{number}} は下書きに戻りました', '承認が完了しませんでした。開いて、もう一度提出してください。'],
    'es-ES': ['El informe de gastos {{number}} vuelve a ser un borrador', 'Su aprobación no se completó. Ábralo y elija Enviar para enviarlo de nuevo.'],
  }, NUMBER),
  ...notice('hr_expense_request_back_to_draft', 'Travel Request Back to Draft', {
    'en-US': ['Travel request {{number}} is a draft again', 'Its approval did not finish. Open it and choose Submit to send it again.'],
    'zh-CN': ['出差申请 {{number}} 已回到草稿', '它的审批没有完成。请打开它，再次提交。'],
    'ja-JP': ['出張申請 {{number}} は下書きに戻りました', '承認が完了しませんでした。開いて、もう一度提出してください。'],
    'es-ES': ['La solicitud de viaje {{number}} vuelve a ser un borrador', 'Su aprobación no se completó. Ábrala y elija Enviar para enviarla de nuevo.'],
  }, NUMBER),
];
