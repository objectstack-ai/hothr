// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { afterAll, beforeAll, expect, test } from 'vitest';
import { expectOk, startApp, type Answer, type RunningApp } from '../kit/app';
import { people, type Person } from '../kit/people';

/** The amount from which finance decides (#86), when two calls come in the same moment: one record, and no report between two amounts. */
let app: RunningApp;
let employee: Person;
beforeAll(async () => {
  app = await startApp('objectstack.config.ts');
  [employee] = (await people(app, 1, 'hr_employee')) as [Person];
});
afterAll(() => app?.stop());

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const create = (amount: number) => app.owner.call('POST', '/data/hr_setting', { expense_finance_review_amount: amount });
const settings = () => app.database.query<{ id: string; amount: string }>('select id, expense_finance_review_amount::numeric(12, 2)::text as amount from hr_setting');

test('created several times at once: one is saved, and the others are refused', async () => {
  const answers: Answer[] = await Promise.all([3000, 4000, 5000, 6000].map(create));
  expect(answers.map((a) => a.status).sort(), JSON.stringify(answers)).toEqual([201, 409, 409, 409]);
  const saved = [3000, 4000, 5000, 6000][answers.findIndex((a) => a.ok)]!;
  expect((await settings()).map((s) => s.amount)).toEqual([`${saved}.00`]);
  // This company has no Finance Manager yet: the notice has nobody to go to, and its run does not fail.
  await expect.poll(() => app.database.query(`select status, error from sys_automation_run where flow_name = 'finance_amount_notice'`), { timeout: 10_000 })
    .toEqual([{ status: 'completed', error: null }]);
  const late = await create(7000);
  expect([late.status, late.message]).toEqual([409, 'The HR settings exist already. Open them and change them there.']);
});

test('changed while a report is sent: the report carries the old amount or the new one', async () => {
  const { id } = (await settings())[0]!;
  for (const gap of [-40, -10, 0, 10, 40]) {
    expectOk(await app.owner.call('PATCH', `/data/hr_setting/${id}`, { expense_finance_review_amount: 100 }), 'set 100');
    const expense = await employee.user.create('hr_expense', { name: `Taxi ${gap}`, expense_date: '2026-11-02', category: 'travel', amount: 500 });
    const [change, sent] = await Promise.all([
      wait(Math.max(0, -gap)).then(() => app.owner.call('PATCH', `/data/hr_setting/${id}`, { expense_finance_review_amount: 1000 })),
      wait(Math.max(0, gap)).then(() => employee.user.action('hr_expense', 'submit_for_reimbursement', { _selectedIds: [expense.id] })),
    ]);
    expectOk(change, 'change'); expectOk(sent, 'submit');
    const [report] = await app.database.query<{ amount: string; status: string }>(
      `select r.finance_review_amount::numeric(12, 2)::text as amount, r.status from hr_expense_report r join hr_expense e on e.hr_expense_report = r.id where e.id = '${expense.id}'`);
    expect(['100.00', '1000.00'], `${gap} ms`).toContain(report!.amount);
    expect(report!.status).toBe('submitted');
  }
});
