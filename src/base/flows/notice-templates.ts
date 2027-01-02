// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { EmailTemplateDefinition } from '@objectstack/spec/system';

/**
 * The words of the notices, per language: the flows name a template, and each
 * recipient gets the row of their own language. English is tagged `en-US`, the one
 * tag every recipient falls back to. They name the employee, ⛔ never a number.
 */
const notice = (name: string, label: string, words: Record<string, readonly [subject: string, body: string]>): EmailTemplateDefinition[] =>
  Object.entries(words).map(([locale, [subject, body]]) => ({
    name, label, locale, subject, bodyText: body, bodyHtml: `<p>${body}</p>`, active: true,
    variables: [{ name: 'employee', type: 'string' as const, required: true, description: 'Name of the employee' }],
  }));

export const noticeTemplates = [
  ...notice('hr_bank_account_changed', 'Bank Account Changed', {
    'en-US': ['Bank account of {{employee}} changed', 'Ask HR if you did not expect this.'],
    'zh-CN': ['{{employee}}的银行账户有改动', '如果你不知道这次改动，请问人事。'],
    'ja-JP': ['{{employee}}の銀行口座が変更されました', '心当たりがない場合は人事に確認してください。'],
    'es-ES': ['Cambió la cuenta bancaria de {{employee}}', 'Si no esperaba este cambio, consulte a Recursos Humanos.'],
  }),
  // Where there was no account before. Often the first notice that somebody new to HotHR reads.
  ...notice('hr_employee_account_added', 'Account Added to an Employee', {
    'en-US': ['An account was added to the employee record of {{employee}}', 'Ask HR if you did not expect this.'],
    'zh-CN': ['{{employee}}的员工档案添加了账号', '如果你不知道这次改动，请问人事。'],
    'ja-JP': ['{{employee}}の従業員記録にアカウントが追加されました', '心当たりがない場合は人事に確認してください。'],
    'es-ES': ['Se añadió una cuenta a la ficha de {{employee}}', 'Si no esperaba este cambio, consulte a Recursos Humanos.'],
  }),
  ...notice('hr_employee_account_changed', 'Account of an Employee Changed', {
    'en-US': ['Account on the employee record of {{employee}} changed', 'Ask HR if you did not expect this.'],
    'zh-CN': ['{{employee}}的员工档案换了账号', '如果你不知道这次改动，请问人事。'],
    'ja-JP': ['{{employee}}の従業員記録のアカウントが変更されました', '心当たりがない場合は人事に確認してください。'],
    'es-ES': ['Cambió la cuenta de la ficha de {{employee}}', 'Si no esperaba este cambio, consulte a Recursos Humanos.'],
  }),
  // To the Finance Managers, when an administrator changed the amount from which they decide (#86).
  ...Object.entries({
    'en-US': ['You decide on expense reports from {{after | number:2}}', 'An administrator changed the total from which a Finance Manager decides too. Before: {{before | number:2}}. Now: {{after | number:2}}. Reports already submitted keep the amount they were sent with.'],
    'zh-CN': ['报销单合计 {{after | number:2}} 起由财务主管审批', '管理员更改了财务主管也要审批的起点金额。原来：{{before | number:2}}，现在：{{after | number:2}}。已经提交的报销单仍按提交时的金额。'],
    'ja-JP': ['合計 {{after | number:2}} 以上の経費精算書は財務管理者も承認します', '財務管理者も承認する合計金額を管理者が変更しました。変更前：{{before | number:2}}、変更後：{{after | number:2}}。提出済みの精算書には、提出時の金額が適用されます。'],
    'es-ES': ['Usted decide sobre los informes de gastos desde {{after | number:2}}', 'Un administrador cambió el total desde el que decide también un responsable financiero. Antes: {{before | number:2}}. Ahora: {{after | number:2}}. Los informes ya enviados conservan el importe con el que se enviaron.'],
  }).map(([locale, [subject, body]]): EmailTemplateDefinition => ({
    name: 'hr_finance_amount_changed', label: 'Finance Decides From Changed', locale, subject: subject!, bodyText: body!, bodyHtml: `<p>${body}</p>`, active: true,
    variables: [
      { name: 'before', type: 'number', required: true, description: 'Amount until now' },
      { name: 'after', type: 'number', required: true, description: 'Amount from now on' },
    ],
  })),
];
