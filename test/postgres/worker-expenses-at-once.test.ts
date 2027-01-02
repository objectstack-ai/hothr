// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import { afterAll, beforeAll, expect, test } from 'vitest';
import { expectOk, startApp, type Answer, type RunningApp } from '../kit/app';
import { people, type Person } from '../kit/people';

/**
 * Expenses for a worker without an account, when two people act in the same moment (#45): one submit makes its reports
 * once, and a filer who is replaced meanwhile has sent all of a selection or nothing of it.
 */
let app: RunningApp;
let hr: Person;
let filer: Person;
let other: Person;
let finance: Person;
let finance2: Person;
let made = 0;
beforeAll(async () => {
  app = await startApp('objectstack.config.ts');
  [hr] = (await people(app, 1, 'hr_specialist')) as [Person];
  [filer, other] = (await people(app, 2, 'hr_employee')) as [Person, Person];
  [finance, finance2] = (await people(app, 2, 'hr_finance_manager')) as [Person, Person];
  for (const { id } of [filer, other]) await employee({ user: id });
});
afterAll(() => app?.stop());

const GAPS = [0, 0, 10, 30, 60, 100, 160, 250];
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const employee = async (values: Record<string, unknown>) => {
  const number = `W${++made}`;
  return (await hr.user.create('hr_employee', { employee_number: number, name: number, hire_date: '2026-01-05', ...values })).id;
};
const expense = async (filed_for?: string, amount = 40) =>
  (await filer.user.create('hr_expense', { name: `Taxi ${++made}`, expense_date: '2026-11-02', category: 'travel', amount, ...(filed_for ? { filed_for } : {}) })).id;
const submit = (ids: string[]) => filer.user.call('POST', '/actions/hr_expense/submit_for_reimbursement', { params: { _selectedIds: ids } });
const name = (worker: string, values: Record<string, unknown>) => hr.user.call('PATCH', `/data/hr_employee/${worker}`, values);

interface Report { id: string; status: string; filed_for: string | null; expenses: number; approvals: number }
/** The reports that hold these expenses, with how many of them and how many open approvals each has. */
const reportsOf = (ids: string[]) =>
  app.database.query<Report>(
    `select r.id, r.status, r.filed_for, count(e.id)::int as expenses,
            (select count(*)::int from sys_approval_request a where a.record_id = r.id and a.status = 'pending') as approvals
     from hr_expense_report r join hr_expense e on e.hr_expense_report = r.id
     where e.id in (${ids.map((id) => `'${id}'`).join(', ')}) group by r.id`,
  );
/** Waits until every submitted report has its approval: it opens after the submit is saved. */
const settled = async (ids: string[]) => {
  for (let i = 0; i < 50; i += 1) {
    const reports = await reportsOf(ids);
    if (reports.every((r) => r.status !== 'submitted' || r.approvals > 0)) return reports;
    await wait(100);
  }
  return reportsOf(ids);
};
const count = async () => (await app.database.query<{ n: number }>('select count(*)::int as n from hr_expense_report'))[0]!.n;
const why = (gap: number, answers: Answer[]) => `${gap} ms apart: ${JSON.stringify(answers.map((a) => [a.status, a.message]))}`;

test('one selection for two people, submitted twice: a report for each of them, once', async () => {
  const worker = await employee({ expense_filer: filer.id });
  for (const gap of GAPS) {
    const ids = [await expense(), await expense(worker), await expense(worker)];
    const before = await count();
    const answers = await Promise.all([submit(ids), wait(gap).then(() => submit(ids))]);
    expect(answers.filter((a) => a.ok), why(gap, answers)).toHaveLength(1);
    const reports = await settled(ids);
    expect(reports.map((r) => [r.filed_for, r.status, r.expenses, r.approvals]).sort(), why(gap, answers)).toEqual(
      [[null, 'submitted', 1, 1], [worker, 'submitted', 2, 1]].sort(),
    );
    expect((await count()) - before, 'nothing is left of the refused one').toBe(2);
  }
});

test.each([
  ['HR names another filer', () => ({ expense_filer: other.id })],
  ['the worker gets an account', async () => ({ user: ((await people(app, 1, 'hr_employee')) as [Person])[0].id })],
] as const)('%s while the filer submits: all of it is sent, or nothing', async (_, values) => {
  const seen = new Set<string>();
  // Who goes first, and by how much: a submit takes longer than a change of the record.
  for (const [filerFirst, gap] of [[false, 200], [false, 0], [true, 30], [true, 80], [true, 150], [true, 250], [true, 1500]] as const) {
    const worker = await employee({ expense_filer: filer.id });
    const ids = [await expense(), await expense(worker)];
    const change = await values();
    const [sent, named] = await Promise.all([wait(filerFirst ? 0 : gap).then(() => submit(ids)), wait(filerFirst ? gap : 0).then(() => name(worker, change))]);
    expectOk(named!, 'HR changes the record');
    const reports = await settled(ids);
    if (sent!.ok) expect(reports.map((r) => [r.status, r.expenses, r.approvals]), why(gap, [sent!])).toEqual([['submitted', 1, 1], ['submitted', 1, 1]]);
    else {
      expect(sent!.status, why(gap, [sent!])).toBe(400);
      expect(reports, why(gap, [sent!])).toEqual([]);
    }
    seen.add(sent!.ok ? 'sent' : 'refused');
  }
  expect([...seen].sort(), 'both ends were met').toEqual(['refused', 'sent']);
});

test('the worker gets the account of a Finance Manager while that person approves: another one decides', async () => {
  for (const gap of [0, 20, 60]) {
    const worker = await employee({ expense_filer: filer.id });
    const ids = [await expense(worker)];
    expectOk(await submit(ids), 'submit');
    const [report] = await settled(ids);
    const [request] = await app.database.query<{ id: string }>(`select id from sys_approval_request where record_id = '${report!.id}'`);
    expectOk(await name(worker, { user: finance2.id }), 'the account');
    const approve = (who: Person, id: string) => who.user.call('POST', `/approvals/requests/${id}/approve`, { comment: 'ok' });
    // Two of the worker's own clicks at once: neither counts.
    await Promise.all([approve(finance2, request!.id), wait(gap).then(() => approve(finance2, request!.id))]);
    const [again] = await settled(ids);
    expect([again!.status, again!.approvals]).toEqual(['submitted', 1]);
    const [next] = await app.database.query<{ id: string }>(`select id from sys_approval_request where record_id = '${report!.id}' and status = 'pending'`);
    expect((await approve(finance2, next!.id)).status, 'they are not asked, and do not see it').toBe(404);
    expectOk(await approve(finance, next!.id), 'the other Finance Manager');
    expect((await reportsOf(ids))[0]!.status).toBe('approved');
    expectOk(await name(worker, { user: null }), 'free the user');
  }
});
