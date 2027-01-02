// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { EmailTemplateDefinition } from '@objectstack/spec/system';

/** The words of the leave notices, per language, as in `../../base/flows/notice-templates.ts`. They name the balance, ⛔ never a number of days. */
const notice = (name: string, label: string, variable: string, words: Record<string, readonly [subject: string, body: string]>): EmailTemplateDefinition[] =>
  Object.entries(words).map(([locale, [subject, body]]) => ({
    name, label, locale, subject, bodyText: body, bodyHtml: `<p>${body}</p>`, active: true,
    variables: [{ name: variable, type: 'string' as const, required: true, description: 'Name of the leave balance' }],
  }));

export const leaveNoticeTemplates = [
  ...notice('hr_leave_balance_own_writer', 'Leave Balance Entered by Its Own Employee', 'balance', {
    'en-US': ['Check the leave balance {{balance}}', 'It was entered by the person whose account is now on this employee record. Nobody grants themselves leave, so please check the days.'],
    'zh-CN': ['请核对假期余额：{{balance}}', '录入这个余额的人，就是现在这份员工档案所填账号的本人。任何人都不能给自己发放假期，请核对天数。'],
    'ja-JP': ['休暇残高 {{balance}} を確認してください', 'この残高は、いまこの従業員記録のアカウントになっている本人が入力したものです。自分に休暇を付与することはできないため、日数を確認してください。'],
    'es-ES': ['Revise el saldo {{balance}}', 'Lo introdujo la misma persona cuya cuenta figura ahora en esta ficha de empleado. Nadie se concede días a sí mismo: compruebe los días, por favor.'],
  }),
];
