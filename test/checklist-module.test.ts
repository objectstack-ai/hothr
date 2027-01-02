// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { checklistFlows, checklistStack } from '../src/checklist';
import { checklistNoticeTemplates } from '../src/checklist/flows';
import { checklistNavigation } from '../src/checklist/navigation';
import { ChecklistTaskViews } from '../src/checklist/views';
import { dateFlows } from '../src/base/flows';
import { company, change, employee, ok, plus, prepare, run, start, told, call, verify, P, type Rec } from './helpers/checklist';

/** The checklist module as a package: what it ships, its two samples, its words, and the app without it (docs/phases/06/design.md). */
const ID = 'app.objectstack.hothr.checklist';

describe.each([
  { locale: 'en', joining: 'Joining', leaving: 'Leaving', named: ['Create the account', 'Switch off the account', 'Check the expenses'], who: /administrator|finance/, law: /\b(China|France|law of|GDPR)\b/ },
  { locale: 'zh-CN', joining: '入职', leaving: '离职', named: ['开通账号', '停用账号', '核对报销'], who: /管理员|财务/, law: /中国|劳动合同法/ },
])('the samples in $locale', ({ locale, joining, leaving, named, who, law }) => {
  const rows = (object: string) => (checklistStack.data as Rec[]).filter((d) => d.object === object && d.locale.includes(locale)).flatMap((d) => d.records as Rec[]);

  it('are the two of the design, with the person and the days of each task', () => {
    expect(rows('hr_checklist_template').map((t) => [t.name, t.kind, t.active])).toEqual([[joining, 'joining', true], [leaving, 'leaving', true]]);
    const plan = (template: string) => rows('hr_checklist_template_task').filter((t) => t.template === template).map((t) => `${t.who} ${t.days}`);
    expect(plan(joining)).toEqual(['person -5', 'manager -3', 'hr 0', 'manager 0', 'hr 3', 'employee 5', 'manager 30']);
    expect(plan(leaving)).toEqual(['manager -14', 'employee -7', 'hr -7', 'hr -7', 'manager 0', 'hr 0', 'person 1', 'person 3', 'hr 30']);
  });

  it('name no person, and say for whom a task is where one is missing; they name no law and no country', () => {
    const open = rows('hr_checklist_template_task').filter((t) => t.who === 'person');
    expect(open.map((t) => named.some((n) => t.what.startsWith(n)) && who.test(t.how) && !t.person)).toEqual([true, true, true]);
    expect(JSON.stringify(rows('hr_checklist_template_task'))).not.toMatch(law);
  });
});

it('the samples are the company\'s to change: no start of a later version writes them again', () => {
  for (const seed of checklistStack.data as Rec[]) expect(seed.mode).toBe('ignore');
});

it('every notice is written in the four languages, and names nobody and nothing but the employee', () => {
  const names = [...new Set((checklistNoticeTemplates as Rec[]).map((t) => t.name))];
  expect(names).toHaveLength(6);
  for (const name of names) expect((checklistNoticeTemplates as Rec[]).filter((t) => t.name === name).map((t) => t.locale), name).toEqual(['en-US', 'zh-CN', 'ja-JP', 'es-ES']);
  for (const t of checklistNoticeTemplates as Rec[]) {
    const used = [...`${t.subject} ${t.bodyText}`.matchAll(/\{\{\s*(\w+)/g)].map((m) => m[1]);
    expect(new Set(used), `${t.name} ${t.locale}`).toEqual(new Set((t.variables as Rec[]).map((v) => v.name)));
    expect(used.filter((v) => !['employee', 'open'].includes(v!))).toEqual([]);
  }
  // What is sent is the step that names it.
  const sent = JSON.stringify(checklistFlows);
  for (const name of names) expect(sent).toContain(`"${name}"`);
});

it('the menu offers the lists and the templates to HR, and Late Tasks are those of started lists', () => {
  const items = checklistNavigation.flatMap((c) => c.items as Rec[]);
  expect(items.map((i) => [i.objectName, i.visible?.source ?? null])).toEqual([
    ['hr_checklist_task', null], ['hr_checklist', '"hr_specialist" in current_user.positions'], ['hr_checklist_template', '"hr_specialist" in current_user.positions'],
  ]);
  expect((ChecklistTaskViews as Rec).listViews.late_tasks.filter).toContainEqual({ field: 'owner_id', operator: 'is_not_null' });
});

describe('the app without the module', () => {
  beforeAll(() => company(), 180_000);
  afterAll(async () => { await call('admin', 'PATCH', `/packages/${ID}/enable`); vi.useRealTimers(); });

  const entries = async (): Promise<unknown[]> => {
    const walk = (nodes: Rec[]): Rec[] => nodes.flatMap((n) => (n.type === 'group' ? walk((n.children ?? []) as Rec[]) : [n]));
    const served = await ok('dana', 'GET', '/meta/app/hr_hothr');
    return walk(((served.item ?? served.data ?? served).navigation ?? []) as Rec[]).map((i) => i.objectName).filter((o) => String(o).startsWith('hr_checklist'));
  };

  it('is switched off: employees, their dates and the notices before them work, and nothing of a list is shown; switched on again, the lists are there', async () => {
    expect(await entries()).toEqual(['hr_checklist_task', 'hr_checklist', 'hr_checklist_template']);
    await employee('Kept', { manager: P.mark!.id, planned_last_day: plus(30) });
    const id = await prepare('Kept', 'leaving');
    await start(id);
    await told();
    expect((await call('admin', 'PATCH', `/packages/${ID}/disable`)).status).toBe(200);
    try {
      expect(await entries()).toEqual([]);
      await change('Kept', { planned_last_day: plus(31), name: 'Kept too' });
      await employee('Ended', { manager: P.mark!.id, contract_end_date: plus(5) });
      for (const flow of dateFlows.filter((f) => f.type === 'schedule')) await run(flow.name);
      expect((await told('Ended')).map((t) => t.split(':')[0])).toEqual(['dana', 'mark']);
      await change('Kept', { status: 'left', last_day: plus(-1), planned_last_day: null });
      await change('Kept', { status: 'active', last_day: null, planned_last_day: plus(20) });
      expect((await verify.rows('hr_employee', { name: 'Kept too' }))[0]).toMatchObject({ status: 'active' });
    } finally {
      expect((await call('admin', 'PATCH', `/packages/${ID}/enable`)).status).toBe(200);
    }
    expect((await entries()).length).toBe(3);
    // What changed meanwhile is taken over in the night.
    await run('checklist_nightly');
    expect((await verify.rows('hr_checklist', { id }))[0]).toMatchObject({ name: 'Kept too · Leaving', status: 'under_way' });
    expect(JSON.stringify((await verify.rows('hr_checklist', { id }))[0]!.day)).toContain(plus(20));
  }, 60_000);
});
