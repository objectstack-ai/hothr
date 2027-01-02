// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { expectOk, startApp, type Answer, type RunningApp } from '../kit/app';
import { people, type Person } from '../kit/people';

/**
 * One expense is submitted twice in the same moment, from two tabs for example (#2): it lands on one report, and the other call is
 * refused and leaves nothing behind.
 */
let app: RunningApp;
let employee: Person;
let finance: Person;
beforeAll(async () => {
  app = await startApp('objectstack.config.ts');
  [employee] = (await people(app, 1, 'hr_employee')) as [Person];
  [finance] = (await people(app, 1, 'hr_finance_manager')) as [Person];
});
afterAll(() => app?.stop());

/** Milliseconds between the two calls. Which of them shows a race depends on the machine, so the range is wide. */
const GAPS = [0, 20, 40, 60, 90, 130, 200];
const TRIES = 3;
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

let made = 0;
const expense = async () => {
  const name = `Taxi ${++made}`;
  const { id } = await employee.user.create('hr_expense', { name, expense_date: '2026-11-02', category: 'travel', amount: 40 });
  return { id, name };
};
/** A travel request of the employee's that is approved. */
const trip = async () => {
  const { id } = await employee.user.create('hr_expense_request', {
    name: `Trip ${++made}`, destination: 'Beijing', start_date: '2026-12-01', end_date: '2026-12-03', estimated_amount: 500,
  });
  expectOk(await employee.user.call('PATCH', `/data/hr_expense_request/${id}`, { status: 'submitted' }), 'submit the trip');
  const [approval] = await app.database.query<{ id: string }>(`select id from sys_approval_request where record_id = '${id}'`);
  expectOk(await finance.user.call('POST', `/approvals/requests/${approval!.id}/approve`, { comment: 'ok' }), 'approve the trip');
  return id;
};

interface Report { id: string; status: string; total: string; expenses: string[] }
const reports = () => app.database.query<Report>(
  `select r.id, r.status, r.total_amount::numeric(12, 2)::text as total, array(select e.id from hr_expense e where e.hr_expense_report = r.id) as expenses
   from hr_expense_report r`,
);
/** Runs the work and answers the reports that it left. */
const newReports = async <T>(work: () => Promise<T>) => {
  const before = new Set((await reports()).map((report) => report.id));
  const answers = await work();
  return { answers, left: (await reports()).filter((report) => !before.has(report.id)).map(({ id, ...report }) => ({ ...report, expenses: report.expenses.sort() })) };
};
const refusal = (answer: Answer) => [answer.status, answer.code, answer.message];
const onReport = (name: string) => [400, 'VALIDATION_FAILED', `Expense ${name} is already on an expense report.\nNothing was submitted.`];

describe.each([
  ['Submit for Reimbursement', 'submit_for_reimbursement', async () => ({})],
  ['Submit for a Trip', 'submit_trip_for_reimbursement', async () => ({ hr_expense_request: await trip() })],
] as const)('%s', (_label, action, paramsOf) => {
  let params: Record<string, unknown>;
  beforeAll(async () => {
    params = await paramsOf();
  });
  const submit = (...ids: string[]) => employee.user.action('hr_expense', action, { ...params, _selectedIds: ids });

  test.each(GAPS)('one expense twice, %i ms apart: one report with it, and one refusal that says so', async (gap) => {
    for (let n = 0; n < TRIES; n++) {
      const { id, name } = await expense();
      const { answers, left } = await newReports(() => Promise.all([submit(id), wait(gap).then(() => submit(id))]));
      const refused = answers.filter((answer) => !answer.ok);
      expect(refused.map(refusal)).toEqual([onReport(name)]);
      expect(left).toEqual([{ status: 'submitted', total: '40.00', expenses: [id] }]);
    }
  });

  test('two selections that share one expense: one is submitted whole, and the other expense of the refused one stays free', async () => {
    for (const gap of GAPS) {
      const [shared, first, second] = [await expense(), await expense(), await expense()];
      const { answers, left } = await newReports(() =>
        Promise.all([submit(shared.id, first.id), wait(gap).then(() => submit(second.id, shared.id))]));
      expect(answers.filter((answer) => !answer.ok).map(refusal)).toEqual([onReport(shared.name)]);
      const [taken, free] = answers[0].ok ? [first, second] : [second, first];
      expect(left).toEqual([{ status: 'submitted', total: '80.00', expenses: [shared.id, taken.id].sort() }]);
      const [row] = await app.database.query(`select status, hr_expense_report from hr_expense where id = '${free.id}'`);
      expect(row).toEqual({ status: 'draft', hr_expense_report: null });
    }
  });

  test('different expenses in the same moment: each lands on a report of its own', async () => {
    for (const gap of GAPS) {
      const own = [await expense(), await expense(), await expense()];
      const { answers, left } = await newReports(() => Promise.all(own.map(({ id }, n) => wait(n * gap).then(() => submit(id)))));
      expect(answers.filter((answer) => !answer.ok).map(refusal)).toEqual([]);
      expect(left.map((report) => report.expenses[0]).sort()).toEqual(own.map(({ id }) => id).sort());
      expect(left.map(({ status, total }) => [status, total])).toEqual(own.map(() => ['submitted', '40.00']));
    }
  });

  test('one after the other: the second is refused with the sentence of before', async () => {
    const { id, name } = await expense();
    const { answers, left } = await newReports(async () => [await submit(id), await submit(id)]);
    expect(answers.map((answer) => answer.status)).toEqual([200, 400]);
    expect(refusal(answers[1]!)).toEqual(onReport(name));
    expect(left).toEqual([{ status: 'submitted', total: '40.00', expenses: [id] }]);
  });

  test('an expense deleted in the same moment leaves no report without an expense', async () => {
    for (const gap of GAPS) {
      const { id } = await expense();
      const { answers, left } = await newReports(() =>
        Promise.all([submit(id), wait(gap).then(() => employee.user.call('DELETE', `/data/hr_expense/${id}`))]));
      // One of the two goes through, and the other is refused.
      expect(answers.map((answer) => answer.ok).sort(), JSON.stringify(answers)).toEqual([false, true]);
      expect(left).toEqual(answers[0].ok ? [{ status: 'submitted', total: '40.00', expenses: [id] }] : []);
    }
  });

  test('an expense changed in the same moment stays as it was sent', async () => {
    const { id, name } = await expense();
    // Both wait for the expense: the submit first, and the change behind it. An accepted change would be one of a report already sent.
    const letGo = await app.database.hold(`select id from hr_expense where id = '${id}' for update`);
    const { answers, left } = await newReports(async () => {
      const sent = submit(id);
      await app.database.waiting(1);
      const changed = employee.user.call('PATCH', `/data/hr_expense/${id}`, { amount: 50 });
      await app.database.waiting(2);
      await letGo();
      return Promise.all([sent, changed]);
    });
    expect(answers[0].ok, JSON.stringify(answers[0])).toBe(true);
    const [{ title }] = await app.database.query<{ title: string }>(
      `select r.name as title from hr_expense e join hr_expense_report r on r.id = e.hr_expense_report where e.id = '${id}'`,
    );
    expect(title).toMatch(/^user1 · ER-\d{4,} · 2026-11-02$/);
    expect(refusal(answers[1])).toEqual([
      409, 'RECORD_LOCKED', `Expense ${name} is on report ${title}, which is waiting for approval. Recall the report to change it.`,
    ]);
    expect(left).toEqual([{ status: 'submitted', total: '40.00', expenses: [id] }]);
  });
});

test('every report that was submitted waits for one approval', async () => {
  const counts = await app.database.query<{ approvals: number }>(
    `select (select count(*)::int from sys_approval_request a where a.record_id = r.id) as approvals from hr_expense_report r`,
  );
  expect(counts.length).toBeGreaterThan(0);
  expect(new Set(counts.map((row) => row.approvals))).toEqual(new Set([1]));
});

// Last: the server does not come back.
test('a server that stops in the middle leaves no report without its expenses', async () => {
  const before = (await reports()).length;
  const own = await Promise.all(Array.from({ length: 40 }, expense));
  const submits = own.map(({ id }, n) =>
    wait(n * 20).then(() => employee.user.action('hr_expense', 'submit_for_reimbursement', { _selectedIds: [id] })).catch(() => undefined));
  while ((await reports()).length < before + 3) await wait(5);
  await app.kill();
  await Promise.all(submits);
  const left = await reports();
  expect(left.length, 'it stopped before the last one').toBeLessThan(before + own.length);
  expect(left.filter((report) => report.status !== 'submitted' || report.expenses.length === 0)).toEqual([]);
});
