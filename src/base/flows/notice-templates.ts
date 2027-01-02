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
];
