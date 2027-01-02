// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { EmailTemplateDefinition } from '@objectstack/spec/system';

/**
 * The words of the checklist notices, per language, as in `../../base/flows/notice-templates.ts`. ⛔ They name the employee, and never whether
 * somebody joins or leaves, a day or a task: the platform's log keeps what a notice says (`./checklist-notice.flow.ts`).
 */
type Variables = NonNullable<EmailTemplateDefinition['variables']>;
const EMPLOYEE: Variables = [{ name: 'employee', type: 'string', required: true, description: 'Name of the employee' }];
const OPEN: Variables = [...EMPLOYEE, { name: 'open', type: 'string', required: true, description: 'Number of their open tasks' }];

const notice = (name: string, label: string, variables: Variables, words: Record<string, readonly [subject: string, body: string]>): EmailTemplateDefinition[] =>
  Object.entries(words).map(([locale, [subject, body]]) => ({
    name, label, locale, subject, bodyText: body, bodyHtml: `<p>${body}</p>`, active: true, variables,
  }));

export const checklistNoticeTemplates = [
  ...notice('hr_tasks_started', 'Tasks: Checklist Started', EMPLOYEE, {
    'en-US': ['You have tasks for {{employee}}', 'Open My Tasks to see what to do and by when.'],
    'zh-CN': ['你有关于{{employee}}的任务', '请打开「我的任务」，查看要做什么、何时完成。'],
    'ja-JP': ['{{employee}}さんについてのタスクがあります', '「自分のタスク」を開いて、内容と期日を確認してください。'],
    'es-ES': ['Tiene tareas relativas a {{employee}}', 'Abra Mis tareas para ver qué hay que hacer y para cuándo.'],
  }),
  ...notice('hr_tasks_moved', 'Tasks: New Days', EMPLOYEE, {
    'en-US': ['Your tasks for {{employee}} have new days', 'Open My Tasks to see when they are due now.'],
    'zh-CN': ['你关于{{employee}}的任务日期有变', '请打开「我的任务」，查看新的到期日。'],
    'ja-JP': ['{{employee}}さんについてのタスクの期日が変わりました', '「自分のタスク」を開いて、新しい期日を確認してください。'],
    'es-ES': ['Cambiaron las fechas de sus tareas relativas a {{employee}}', 'Abra Mis tareas para ver para cuándo son ahora.'],
  }),
  ...notice('hr_tasks_cancelled', 'Tasks: Checklist Cancelled', EMPLOYEE, {
    'en-US': ['Your open tasks for {{employee}} are no longer needed', 'HR cancelled the checklist. There is nothing left to do.'],
    'zh-CN': ['你关于{{employee}}的未完成任务不用做了', '人事已取消这份清单，你无需再处理。'],
    'ja-JP': ['{{employee}}さんについての未完了のタスクは不要になりました', '人事がチェックリストを取り消しました。対応は必要ありません。'],
    'es-ES': ['Sus tareas pendientes relativas a {{employee}} ya no son necesarias', 'Recursos Humanos canceló la lista. No queda nada por hacer.'],
  }),
  ...notice('hr_task_given', 'Tasks: You Have a New Task', EMPLOYEE, {
    'en-US': ['You have a new task for {{employee}}', 'Open My Tasks to see what to do and by when.'],
    'zh-CN': ['你有一项关于{{employee}}的新任务', '请打开「我的任务」，查看要做什么、何时完成。'],
    'ja-JP': ['{{employee}}さんについての新しいタスクがあります', '「自分のタスク」を開いて、内容と期日を確認してください。'],
    'es-ES': ['Tiene una tarea nueva relativa a {{employee}}', 'Abra Mis tareas para ver qué hay que hacer y para cuándo.'],
  }),
  ...notice('hr_tasks_due', 'Tasks: Reminder', [], {
    'en-US': ['You have tasks that are due tomorrow or late', 'Open My Tasks, and mark what is done.'],
    'zh-CN': ['你有明天到期或已逾期的任务', '请打开「我的任务」，把已完成的标记为完成。'],
    'ja-JP': ['明日が期日、または期日を過ぎたタスクがあります', '「自分のタスク」を開き、終わったものを完了にしてください。'],
    'es-ES': ['Tiene tareas que vencen mañana o están atrasadas', 'Abra Mis tareas y marque lo que ya está hecho.'],
  }),
  ...notice('hr_leaver_tasks', 'Who Left Still Has Tasks', OPEN, {
    'en-US': ['{{employee}} left and still has open tasks', 'Open tasks: {{open}}. Find them under All Tasks and assign them to others.'],
    'zh-CN': ['{{employee}}已离职，还有未完成的任务', '未完成的任务：{{open}} 项。请在「全部任务」中找到它们，改派给其他人。'],
    'ja-JP': ['退職した{{employee}}さんに未完了のタスクが残っています', '未完了のタスク：{{open}}件。「すべてのタスク」で探して、ほかの人に割り当ててください。'],
    'es-ES': ['{{employee}} dejó la empresa y aún tiene tareas pendientes', 'Tareas pendientes: {{open}}. Búsquelas en Todas las tareas y asígnelas a otras personas.'],
  }),
];
