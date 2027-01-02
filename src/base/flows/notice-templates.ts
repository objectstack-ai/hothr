// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { EmailTemplateDefinition } from '@objectstack/spec/system';

/**
 * The words of the notices, per language: the flows name a template, and each
 * recipient gets the row of their own language. English is tagged `en-US`, the one
 * tag every recipient falls back to. They name the employee, ⛔ never a number.
 */
type Variables = NonNullable<EmailTemplateDefinition['variables']>;
const EMPLOYEE: Variables = [{ name: 'employee', type: 'string', required: true, description: 'Name of the employee' }];
const WITH_DAY: Variables = [...EMPLOYEE, { name: 'day', type: 'date', required: true, description: 'The day that the notice is about' }];
const DEPENDENTS: Variables = [
  ...EMPLOYEE,
  { name: 'reports', type: 'string', required: true, description: 'Who reports to the employee' },
  { name: 'filed', type: 'string', required: true, description: 'Whose expenses the employee files' },
];
const notice = (name: string, label: string, words: Record<string, readonly [subject: string, body: string]>, variables: Variables = EMPLOYEE): EmailTemplateDefinition[] =>
  Object.entries(words).map(([locale, [subject, body]]) => ({
    name, label, locale, subject, bodyText: body, bodyHtml: `<p>${body}</p>`, active: true, variables,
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
  // The dates of docs/phases/06/design.md. The first two go to HR and the manager.
  ...notice('hr_contract_ends', 'Contract Ends', {
    'en-US': ['End of the contract of {{employee}}: {{day | date:long}}', 'Decide in time how it goes on. If it is extended, HR enters the new date on the employee record.'],
    'zh-CN': ['{{employee}}的合同到期日：{{day | date:long}}', '请及时决定是否续签。续签后，由人事在员工档案中填写新的日期。'],
    'ja-JP': ['{{employee}}さんの契約終了日：{{day | date:long}}', '今後について早めに決めてください。延長する場合は、人事が従業員記録に新しい日付を入力します。'],
    'es-ES': ['Fin del contrato de {{employee}}: {{day | date:long}}', 'Decidan a tiempo cómo continúa. Si se prorroga, Recursos Humanos anota la nueva fecha en la ficha.'],
  }, WITH_DAY),
  ...notice('hr_probation_ends', 'Probation Ends', {
    'en-US': ['End of the probation of {{employee}}: {{day | date:long}}', 'Decide in time whether this person stays. If the probation is extended, HR enters the new date on the employee record.'],
    'zh-CN': ['{{employee}}的试用期结束日：{{day | date:long}}', '请及时决定是否留用。如果延长试用期，由人事在员工档案中填写新的日期。'],
    'ja-JP': ['{{employee}}さんの試用期間終了日：{{day | date:long}}', '本採用について早めに決めてください。延長する場合は、人事が従業員記録に新しい日付を入力します。'],
    'es-ES': ['Fin del periodo de prueba de {{employee}}: {{day | date:long}}', 'Decidan a tiempo si esta persona se queda. Si se prorroga, Recursos Humanos anota la nueva fecha en la ficha.'],
  }, WITH_DAY),
  // ⛔ The next four name no day: the platform's log of notices is read by more people than the
  // record (`./employee-dependents-notice.flow.ts`). They go to nobody but HR, and the administrators where the flow says so.
  ...notice('hr_employee_left', 'Employee Left', {
    'en-US': ['{{employee}} has left', 'The planned last day is over, so the status is Left now. An administrator switches off the account, if there is one.'],
    'zh-CN': ['{{employee}}已离职', '计划离职日已过，状态现已改为“已离职”。如果有账号，请由管理员停用。'],
    'ja-JP': ['{{employee}}さんは退職しました', '退職予定日を過ぎたため、ステータスは「退職」になりました。アカウントがある場合は、管理者が停止してください。'],
    'es-ES': ['{{employee}} ya no trabaja aquí', 'Pasó su último día previsto, así que el estado es ahora «Baja». Si tiene cuenta, un administrador la desactiva.'],
  }),
  ...notice('hr_employee_not_left', 'Employee Could Not Be Set to Left', {
    'en-US': ['{{employee}} could not be set to Left', 'The nightly run tries again each night. Open the employee record, set the status to Left yourself, and read what it says.'],
    'zh-CN': ['未能将{{employee}}改为“已离职”', '系统每晚会再试。请打开员工档案，自己把状态改为“已离职”，并查看提示。'],
    'ja-JP': ['{{employee}}さんを「退職」にできませんでした', '毎晩もう一度試します。従業員記録を開いて自分でステータスを「退職」にし、表示される内容を確認してください。'],
    'es-ES': ['No se pudo cambiar a {{employee}} a «Baja»', 'Cada noche se intenta de nuevo. Abra la ficha, cambie usted el estado a «Baja» y lea lo que dice.'],
  }),
  ...notice('hr_employee_dependents', 'Who Depends on Somebody Who Leaves', {
    'en-US': ['{{employee}} leaves: who takes over their people?', 'The planned last day is on the employee record. Report to them: {{reports}}. They file expenses for: {{filed}}. HR names another filer. An administrator sets another manager on the users; for somebody without an account, HR does it on the employee record.'],
    'zh-CN': ['{{employee}}将离职：谁来接手？', '日期见员工档案。下属：{{reports}}。由其代交费用的员工：{{filed}}。费用代交人由人事改填；上级由管理员在用户上更改，没有账号的员工由人事在员工档案中更改。'],
    'ja-JP': ['{{employee}}さんが退職します：担当を誰が引き継ぎますか', '日付は従業員記録にあります。部下：{{reports}}。経費を代行している従業員：{{filed}}。経費の代行者は人事が変更します。上司は管理者がユーザーで変更し、アカウントのない従業員については人事が従業員記録で変更します。'],
    'es-ES': ['{{employee}} se va: ¿quién se ocupa de su gente?', 'El último día está en la ficha. Dependen de esta persona: {{reports}}. Presenta los gastos de: {{filed}}. Recursos Humanos nombra a otra persona que los presente. Un administrador cambia el responsable en los usuarios; para quien no tiene cuenta, lo hace Recursos Humanos en la ficha.'],
  }, DEPENDENTS),
  ...notice('hr_employee_data_review', 'Data of Somebody Who Left', {
    'en-US': ['The time to keep the data of {{employee}} is over', 'Delete what you need not keep: private details, bank account, papers. Then enter Data Reviewed On. Nothing is deleted by itself.'],
    'zh-CN': ['{{employee}}的资料保存期已满', '请删除不必再保存的内容：私密资料、银行账户、文件，然后填写“资料复核日期”。系统不会自动删除任何内容。'],
    'ja-JP': ['{{employee}}さんのデータの保存期間が終わりました', '保存の必要がないもの（個人情報、銀行口座、書類）を削除し、「データ確認日」を入力してください。自動で削除されるものはありません。'],
    'es-ES': ['Terminó el plazo para conservar los datos de {{employee}}', 'Borre lo que no deba conservar: datos privados, cuenta bancaria, documentos. Después rellene «Datos revisados el». Nada se borra solo.'],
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
