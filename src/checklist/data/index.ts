// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

/**
 * Two templates as samples (docs/phases/06/design.md), in Chinese for a Chinese company and in English for others. They name no
 * law, no country and no person: where a person belongs, the explanation says whom to choose. `mode: 'ignore'`: the
 * rows are the company's to change and to delete.
 */
import { defineSeed } from '@objectstack/spec/data';
import { SEED_EN_LOCALES, zhCNTwin } from '../../base/data/_locale';
import { ChecklistTemplate } from '../objects/checklist_template.object';
import { ChecklistTemplateTask } from '../objects/checklist_template_task.object';

const IN_EVERY_LANGUAGE = { mode: 'ignore' as const, locale: SEED_EN_LOCALES };
const NAMES: Record<string, string> = { Joining: '入职', Leaving: '离职' };

const templates = defineSeed(ChecklistTemplate, {
  ...IN_EVERY_LANGUAGE,
  externalId: 'name',
  records: [
    { name: 'Joining', kind: 'joining', active: true, note: 'A sample. Change the tasks to those of your company, and name a person where one is missing.' },
    { name: 'Leaving', kind: 'leaving', active: true, note: 'A sample. Change the tasks to those of your company, and name a person where one is missing.' },
  ],
});
const SAMPLE = '这是样例。请改成本公司的任务，并在缺人的任务上填写负责人。';

const ACCOUNT = 'Create the account, with manager and department';
const DESK = 'Get desk, computer and keys ready';
const IDENTITY = 'Check the identity document, enter private details and bank account';
const SHOW = 'Show them around and explain the work';
const EXPLAIN = 'Explain expenses and leave';
const ADDRESS = 'Fill in the address and the emergency contact';
const TALK = 'Talk about the first month';
const TAKES_OVER = 'Agree who takes over the work';
const SEND_IN = 'Send in all expenses';
const SETTLE = 'Settle the leave that remains, and cancel leave after the last day';
const FOR_THEIR_PEOPLE = 'Name another filer, and ask an administrator for another manager, for their people';
const RETURN = 'Return computer, keys and cards';
const PAPERS = 'Give the papers that the law asks for';
const SWITCH_OFF = 'Switch off the account';
const CHECK = 'Check the expenses: nothing waits, nothing is unpaid';
const BANK = 'Delete the bank account once all is paid';

const task = (template: string, what: string, who: string, days: number, how?: string) => ({ template, what, who, days, ...(how ? { how } : {}) });
const tasks = defineSeed(ChecklistTemplateTask, {
  ...IN_EVERY_LANGUAGE,
  externalId: ['template', 'what'],
  records: [
    task('Joining', ACCOUNT, 'person', -5, 'For a system administrator. Name that person in the template.'),
    task('Joining', DESK, 'manager', -3),
    task('Joining', IDENTITY, 'hr', 0, 'Private details and the bank account are on the page of the employee.'),
    task('Joining', SHOW, 'manager', 0),
    task('Joining', EXPLAIN, 'hr', 3),
    task('Joining', ADDRESS, 'employee', 5, 'In HotHR, open your own employee record, and there your private details.'),
    task('Joining', TALK, 'manager', 30),
    task('Leaving', TAKES_OVER, 'manager', -14),
    task('Leaving', SEND_IN, 'employee', -7),
    task('Leaving', SETTLE, 'hr', -7, 'Open their approved leave after the last day and cancel it.'),
    task('Leaving', FOR_THEIR_PEOPLE, 'hr', -7, 'You got a notice with the names when the last day was entered.'),
    task('Leaving', RETURN, 'manager', 0),
    task('Leaving', PAPERS, 'hr', 0, 'Which ones depends on the country. Write them here in your own template.'),
    task('Leaving', SWITCH_OFF, 'person', 1, 'For a system administrator. Name that person in the template.'),
    task('Leaving', CHECK, 'person', 3, 'For somebody from finance, because HR reads nobody\'s expenses. Name that person in the template.'),
    task('Leaving', BANK, 'hr', 30),
  ],
});

const word = (what: string, how?: string) => ({ what, ...(how ? { how } : {}) });

export const checklistSeeds = [
  templates,
  zhCNTwin(templates, { text: ['name', 'note'], words: { Joining: { name: NAMES.Joining, note: SAMPLE }, Leaving: { name: NAMES.Leaving, note: SAMPLE } } }),
  tasks,
  zhCNTwin(tasks, {
    key: (english) => String(english.what),
    text: ['what', 'how'],
    refs: { template: (english) => NAMES[english]! },
    words: {
      [ACCOUNT]: word('开通账号，并填写上级和部门', '由系统管理员完成。请在模板中填写此人。'),
      [DESK]: word('准备好工位、电脑和钥匙'),
      [IDENTITY]: word('核对身份证件，录入私密资料和银行账户', '私密资料和银行账户在员工的页面上。'),
      [SHOW]: word('带新同事熟悉环境，介绍工作'),
      [EXPLAIN]: word('讲解报销和休假'),
      [ADDRESS]: word('填写住址和紧急联系人', '在 HotHR 中打开自己的员工档案，再打开私密资料。'),
      [TALK]: word('谈谈第一个月的情况'),
      [TAKES_OVER]: word('商定由谁接手工作'),
      [SEND_IN]: word('提交所有报销'),
      [SETTLE]: word('结清剩余假期，并取消最后工作日之后的休假', '打开最后工作日之后已批准的休假，把它取消。'),
      [FOR_THEIR_PEOPLE]: word('为其下属指定新的费用代交人，并请管理员更换上级', '填写计划离职日时，你收到的通知里有这些人的名字。'),
      [RETURN]: word('归还电脑、钥匙和门禁卡'),
      [PAPERS]: word('交付法律要求的文件', '需要哪些文件因国家而异，请写在本公司自己的模板里。'),
      [SWITCH_OFF]: word('停用账号', '由系统管理员完成。请在模板中填写此人。'),
      [CHECK]: word('核对报销：没有待审批的，也没有未付款的', '由财务人员完成，因为人事看不到任何人的报销。请在模板中填写此人。'),
      [BANK]: word('全部付清后删除银行账户'),
    },
  }),
];
