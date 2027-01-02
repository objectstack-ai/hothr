// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { EmailTemplateDefinition } from '@objectstack/spec/system';

/**
 * The words of the expense notices, per language, as in `../../base/flows/notice-templates.ts`.
 * They name the report or trip, the amount and the day, ⛔ never a bank account.
 */
const PAYMENT: EmailTemplateDefinition['variables'] = [
  { name: 'number', type: 'string', required: true, description: 'Number of the expense report' },
  { name: 'amount', type: 'number', required: true, description: 'Amount to pay back' },
  { name: 'date', type: 'date', required: true, description: 'Day of the payment' },
];
const NUMBER: EmailTemplateDefinition['variables'] = [{ name: 'number', type: 'string', required: true, description: 'Number of the expense report or travel request' }];

const notice = (
  name: string, label: string, words: Record<string, readonly [subject: string, body: string]>, variables = PAYMENT,
): EmailTemplateDefinition[] =>
  Object.entries(words).map(([locale, [subject, body]]) => ({
    name, label, locale, subject, bodyText: body, bodyHtml: `<p>${body}</p>`, active: true,
    variables,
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
  ...notice('hr_expense_report_not_sent', 'Expense Report Not Sent', {
    'en-US': ['Expense report {{number}} was not sent', 'Submitting it was interrupted, and nobody was asked to approve it. It is a draft again: open it and choose Submit.'],
    'zh-CN': ['报销单 {{number}} 没有提交成功', '提交过程中断，没有人收到审批。报销单已回到草稿：请打开它，再次提交。'],
    'ja-JP': ['経費精算書 {{number}} は提出されていません', '提出が途中で中断され、承認は誰にも依頼されていません。精算書は下書きに戻りました。開いて、もう一度提出してください。'],
    'es-ES': ['El informe de gastos {{number}} no se envió', 'El envío se interrumpió y a nadie se le pidió que lo aprobara. Vuelve a ser un borrador: ábrelo y elige Enviar.'],
  }, NUMBER),
  ...notice('hr_expense_request_not_sent', 'Travel Request Not Sent', {
    'en-US': ['Travel request {{number}} was not sent', 'Submitting it was interrupted, and nobody was asked to approve it. It is a draft again: open it and choose Submit.'],
    'zh-CN': ['出差申请 {{number}} 没有提交成功', '提交过程中断，没有人收到审批。申请已回到草稿：请打开它，再次提交。'],
    'ja-JP': ['出張申請 {{number}} は提出されていません', '提出が途中で中断され、承認は誰にも依頼されていません。申請は下書きに戻りました。開いて、もう一度提出してください。'],
    'es-ES': ['La solicitud de viaje {{number}} no se envió', 'El envío se interrumpió y a nadie se le pidió que la aprobara. Vuelve a ser un borrador: ábrela y elige Enviar.'],
  }, NUMBER),
];
