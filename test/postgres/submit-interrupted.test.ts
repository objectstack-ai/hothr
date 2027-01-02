// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { expectOk, startApp, type Answer, type RunningApp } from '../kit/app';
import { people, type Person } from '../kit/people';

/**
 * The server stops while reports and travel requests are submitted, and a submission that its owner takes back at the
 * moment its approval moves (#38). Whatever reads Submitted has one open approval, and no approval runs on a Draft.
 */
let app: RunningApp;
let employee: Person;
let manager: Person;
let finance: Person;
beforeAll(async () => {
  app = await startApp('test/postgres/not-asked.config.ts');
  [employee, manager] = (await people(app, 2, 'hr_employee')) as [Person, Person];
  [finance] = (await people(app, 1, 'hr_finance_manager')) as [Person];
  expectOk(await app.owner.call('POST', '/auth/admin/set-user-manager', { userId: employee.id, managerId: manager.id }), 'set the manager');
});
afterAll(() => app?.stop());

type Objects = 'hr_expense_report' | 'hr_expense_request';
const patch = (object: Objects, id: string, values: Record<string, unknown>) => employee.user.call('PATCH', `/data/${object}/${id}`, values);
let made = 0;
const newExpense = async (amount = 40) =>
  (await employee.user.create('hr_expense', { name: `Taxi ${++made}`, expense_date: '2026-11-02', category: 'travel', amount })).id;
const newTrip = async () => (await employee.user.create('hr_expense_request', {
  name: `Trip ${++made}`, destination: 'Beijing', start_date: '2026-12-01', end_date: '2026-12-03', estimated_amount: 500,
})).id;
const submit = (expense: string) => employee.user.action('hr_expense', 'submit_for_reimbursement', { _selectedIds: [expense] });
const reportOf = async (expense: string) =>
  (await app.database.query<{ id: string }>(`select hr_expense_report as id from hr_expense where id = '${expense}'`))[0]!.id;
const statusOf = async (object: Objects, id: string) => (await app.database.query<{ status: string }>(`select status from ${object} where id = '${id}'`))[0]!.status;
const open = (record: string) => app.database.query<{ id: string }>(`select id from sys_approval_request where record_id = '${record}' and status = 'pending'`);
const approval = async (record: string) => {
  await expect.poll(async () => (await open(record)).length, { timeout: 20_000 }).toBe(1);
  return (await open(record))[0]!.id;
};
const approve = (who: Person, request: string) => who.user.call('POST', `/approvals/requests/${request}/approve`, { comment: 'ok' });
/** Every submitted record, with how many approvals of it are open. */
const submitted = () => app.database.query<{ id: string; open: number }>(
  ['hr_expense_report', 'hr_expense_request'].map((object) =>
    `select r.id, (select count(*)::int from sys_approval_request a where a.record_id = r.id and a.status = 'pending') as open from ${object} r where r.status = 'submitted'`).join(' union all '));

test('the server stops during submits: what is Submitted has one open approval, and the rest is a Draft again whose owner is told', async () => {
  const sent = await newExpense();
  expectOk(await submit(sent), 'submit');
  await approval(await reportOf(sent));

  const expenses = [await newExpense(), await newExpense()];
  const trip = await newTrip();
  // No approval can be written: each submission is saved, and its approval waits.
  const letGo = await app.database.hold('lock table sys_approval_request in share mode');
  const calls = [...expenses.map(submit), patch('hr_expense_request', trip, { status: 'submitted' })].map((call) => call.catch(() => undefined));
  await app.database.waiting(3);
  await app.kill();
  await Promise.all(calls);
  // What the server had sent ends with it, as on a database whose machine lost the connection.
  await app.database.query("select pg_terminate_backend(pid) from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'");
  await letGo();
  expect((await submitted()).map((record) => record.open).sort(), 'three of them have no approval').toEqual([0, 0, 0, 1]);

  await app.restart();
  await expect.poll(async () => (await submitted()).map((record) => record.open), { timeout: 60_000 }).toEqual([1]);
  const reports = await Promise.all(expenses.map(reportOf));
  const records = [...reports.map((id) => ['hr_expense_report', id] as const), ['hr_expense_request', trip] as const];
  for (const [object, id] of records) {
    expect(await statusOf(object, id)).toBe('draft');
    // The notice follows the move.
    const told = async () => (await app.database.query<{ title: string }>(
      `select title from sys_inbox_message where user_id = '${employee.id}' and action_url like '%${id}%'`)).map((notice) => notice.title);
    await expect.poll(told, { timeout: 20_000 }).toEqual([expect.stringMatching(/^(Expense report ER|Travel request TR)-\d+ is a draft again$/)]);
    expectOk(await patch(object, id, { status: 'submitted' }), 'submit again');
    await approval(id);
  }
  // Nothing that waits for an approver is taken back: several more looks have passed.
  await new Promise((done) => setTimeout(done, 5_000));
  expect((await submitted()).map((record) => record.open)).toEqual([1, 1, 1, 1]);
});

test('a recall whose last write fails: the report is a Draft soon after, and can be sent again', async () => {
  const expense = await newExpense();
  expectOk(await submit(expense), 'submit');
  const report = await reportOf(expense);
  const request = await approval(report);
  // The recall is recorded, and the write that moves the report loses its connection.
  const letGo = await app.database.hold(`select id from hr_expense_report where id = '${report}' for update`);
  const recalling = employee.user.call('POST', `/approvals/requests/${request}/recall`, {}).catch(() => undefined);
  try {
    await expect.poll(async () => (await open(report)).length, { timeout: 20_000 }).toBe(0);
    await app.database.waiting(1);
    await app.database.query("select pg_terminate_backend(pid) from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'");
  } finally {
    await letGo();
  }
  await recalling;
  expect(await statusOf('hr_expense_report', report), 'the write did not land').toBe('submitted');
  await expect.poll(() => statusOf('hr_expense_report', report), { timeout: 60_000 }).toBe('draft');
  expectOk(await patch('hr_expense_report', report, { status: 'submitted' }), 'submit again');
  await approval(report);
});

describe('Back to Draft waits for an approval that is under way', () => {
  const refused = (answer: Answer) => [answer.status, answer.code, answer.message];
  const underWay = [409, 'RECORD_LOCKED', expect.stringMatching(/was just submitted or decided, so it was not moved back to Draft\. Open it again in five minutes\.$/)];

  test('before it has opened: the record stays Submitted, with one approval', async () => {
    const expense = await newExpense();
    expectOk(await submit(expense), 'submit');
    const report = await reportOf(expense);
    expectOk(await employee.user.call('POST', `/approvals/requests/${await approval(report)}/recall`, {}), 'recall');
    for (const [object, id] of [['hr_expense_report', report], ['hr_expense_request', await newTrip()]] as const) {
      const letGo = await app.database.hold('lock table sys_approval_request in share mode');
      const sending = patch(object, id, { status: 'submitted' });
      let back: Answer;
      try {
        await app.database.waiting(1);
        back = await patch(object, id, { status: 'draft' });
      } finally {
        await letGo();
      }
      expect(refused(back)).toEqual(underWay);
      expectOk(await sending, 'submit');
      await approval(id);
      expect(await statusOf(object, id)).toBe('submitted');
    }
  });

  test.each([['the first of two steps', 5000], ['the last step', 40]] as const)('while %s is being approved: the approval goes on', async (_step, amount) => {
    const expense = await newExpense(amount);
    expectOk(await submit(expense), 'submit');
    const report = await reportOf(expense);
    const first = await approval(report);
    // It has waited longer than five minutes, so only the decision is new.
    await app.database.query(`update hr_expense_report set updated_at = now() - interval '1 hour' where id = '${report}'`);
    // The decision is written, and the run behind it waits.
    const letGo = await app.database.hold('lock table sys_automation_run in share mode');
    const deciding = approve(manager, first);
    let back: Answer;
    try {
      await expect.poll(async () => (await open(report)).length, { timeout: 20_000 }).toBe(0);
      back = await patch('hr_expense_report', report, { status: 'draft' });
    } finally {
      await letGo();
    }
    expect(refused(back)).toEqual(underWay);
    expectOk(await deciding, 'approve');
    if (amount === 5000) expectOk(await approve(finance, await approval(report)), 'approve as finance');
    await expect.poll(() => statusOf('hr_expense_report', report), { timeout: 20_000 }).toBe('approved');
  });
});
