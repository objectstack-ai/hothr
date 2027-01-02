// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { EmailTemplateDefinition } from '@objectstack/spec/system';

/** The words of the leave notices, per language, as in `../../base/flows/notice-templates.ts`. They name the person or the balance, and the days of a leave, ⛔ never its kind. */
type Variables = NonNullable<EmailTemplateDefinition['variables']>;
const BALANCE: Variables = [{ name: 'balance', type: 'string', required: true, description: 'Name of the leave balance' }];
const DATES: Variables = [
  { name: 'from', type: 'date', required: true, description: 'First day of the leave' },
  { name: 'until', type: 'date', required: true, description: 'Last day of the leave' },
];
const LEAVE: Variables = [{ name: 'employee', type: 'string', required: true, description: 'Name of the employee' }, ...DATES];
const DAYS: Variables = [...LEAVE, { name: 'days', type: 'number', required: true, description: 'Days of the leave' }];

const notice = (name: string, label: string, variables: Variables, words: Record<string, readonly [subject: string, body: string]>): EmailTemplateDefinition[] =>
  Object.entries(words).map(([locale, [subject, body]]) => ({
    name, label, locale, subject, bodyText: body, bodyHtml: `<p>${body}</p>`, active: true, variables,
  }));

export const leaveNoticeTemplates = [
  ...notice('hr_leave_balance_own_writer', 'Leave Balance Entered by Its Own Employee', BALANCE, {
    'en-US': ['Check the leave balance {{balance}}', 'It was entered by the person whose account is now on this employee record. Nobody grants themselves leave, so please check the days.'],
    'zh-CN': ['请核对假期余额：{{balance}}', '录入这个余额的人，就是现在这份员工档案所填账号的本人。任何人都不能给自己发放假期，请核对天数。'],
    'ja-JP': ['休暇残高 {{balance}} を確認してください', 'この残高は、いまこの従業員記録のアカウントになっている本人が入力したものです。自分に休暇を付与することはできないため、日数を確認してください。'],
    'es-ES': ['Revise el saldo {{balance}}', 'Lo introdujo la misma persona cuya cuenta figura ahora en esta ficha de empleado. Nadie se concede días a sí mismo: compruebe los días, por favor.'],
  }),
  ...notice('hr_leave_name_substitute', 'Name a Substitute', DATES, {
    'en-US': ['Name who approves while you are away', 'Your leave from {{from | date:long}} to {{until | date:long}} is approved, and people report to you. Name a substitute under Account, Out of Office.'],
    'zh-CN': ['请指定你休假期间由谁审批', '你从{{from | date:long}}到{{until | date:long}}的休假已批准，而你有下属。请在「账号」的「外出」中指定代理人。'],
    'ja-JP': ['不在中の承認者を指定してください', '{{from | date:long}}から{{until | date:long}}までの休暇が承認されました。部下がいるため、「アカウント」の「不在設定」で代理人を指定してください。'],
    'es-ES': ['Indique quién aprueba mientras usted no está', 'Su permiso del {{from | date:long}} al {{until | date:long}} está aprobado y hay personas a su cargo. Nombre un sustituto en Cuenta, Fuera de la oficina.'],
  }),
  ...notice('hr_leave_cancelled', 'Leave Cancelled', LEAVE, {
    'en-US': ['Leave of {{employee}} is cancelled', 'It was approved from {{from | date:long}} to {{until | date:long}}.'],
    'zh-CN': ['{{employee}}的休假已取消', '原已批准的休假是从{{from | date:long}}到{{until | date:long}}。'],
    'ja-JP': ['{{employee}}さんの休暇が取り消されました', '承認されていた期間は{{from | date:long}}から{{until | date:long}}までです。'],
    'es-ES': ['Se canceló el permiso de {{employee}}', 'Estaba aprobado del {{from | date:long}} al {{until | date:long}}.'],
  }),
  ...notice('hr_leave_ended_early', 'Leave Ended Early', DAYS, {
    'en-US': ['The days of the leave of {{employee}} changed', 'It now lasts from {{from | date:long}} to {{until | date:long}}. Days: {{days}}.'],
    'zh-CN': ['{{employee}}的休假天数有改动', '现在的休假是从{{from | date:long}}到{{until | date:long}}，共 {{days}} 天。'],
    'ja-JP': ['{{employee}}さんの休暇日数が変わりました', '期間は{{from | date:long}}から{{until | date:long}}までになりました。日数：{{days}}日。'],
    'es-ES': ['Cambiaron los días del permiso de {{employee}}', 'Ahora va del {{from | date:long}} al {{until | date:long}}. Días: {{days}}.'],
  }),
  // Its approval never began, or stopped after the decision: the words are true of both.
  ...notice('hr_leave_back_to_draft', 'Leave Request Back to Draft', LEAVE, {
    'en-US': ['The leave request of {{employee}} is a draft again', 'Its approval did not finish. It is for {{from | date:long}} to {{until | date:long}}. Open it and choose Submit to send it again.'],
    'zh-CN': ['{{employee}}的休假申请已回到草稿', '它的审批没有完成。休假从{{from | date:long}}到{{until | date:long}}。请打开它，再次提交。'],
    'ja-JP': ['{{employee}}さんの休暇申請は下書きに戻りました', '承認が完了しませんでした。期間は{{from | date:long}}から{{until | date:long}}までです。開いて、もう一度提出してください。'],
    'es-ES': ['La solicitud de permiso de {{employee}} vuelve a ser un borrador', 'Su aprobación no se completó. Es del {{from | date:long}} al {{until | date:long}}. Ábrala y elija Enviar para enviarla de nuevo.'],
  }),
];
