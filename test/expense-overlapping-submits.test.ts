// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import { describe, it, expect, beforeAll } from 'vitest';
import type { VerifyStack } from '@objectstack/verify';
import { hothrStack, signUpPerson, systemUpdate, type Person } from './helpers/verify-stack';

/**
 * An expense stays on the report it is on, and a submission that is refused
 * leaves what its answer says (#2). What two calls of the same moment do is in
 * `test/postgres/submit-at-once.test.ts`: SQLite lets one writer in at a time.
 */
type Rec = Record<string, any>;
let verify: VerifyStack;
let spender: Person;
let k = 0;

beforeAll(async () => {
  verify = await hothrStack();
  spender = await signUpPerson(verify, 'spender@expense-overlapping-submits.test', { name: 'Overlap Spender', positions: ['hr_employee'] });
}, 180_000);

const row = async (object: string, id: string): Promise<Rec> => (await verify.rows(object, { id }))[0]!;
const reportsOfSpender = async (): Promise<Rec[]> => verify.rows('hr_expense_report', { owner_id: spender.id });
const expense = async (): Promise<Rec> => (await verify.hooks.run('hr_expense', 'insert', {
  name: `Overlap ${++k}`, expense_date: '2026-11-02', category: 'travel', amount: 40,
}, { as: spender.token })) as Rec;
const submit = async (...ids: string[]) => {
  const res = await verify.apiAs(spender.token, 'POST', '/actions/hr_expense/submit_for_reimbursement', { params: { _selectedIds: ids } });
  return { status: res.status, body: (await res.json()) as Rec };
};
const submitted = async (id: string): Promise<string> => {
  const { status, body } = await submit(id);
  expect(status, JSON.stringify(body)).toBe(200);
  return String((await row('hr_expense', id)).hr_expense_report);
};

describe('an expense on a report is not put on another one', () => {
  it('a write of the platform that names another report is refused, and the expense stays where it is', async () => {
    const [moved, other] = [await expense(), await expense()];
    const report = await submitted(moved.id);
    const another = await submitted(other.id);
    await expect(systemUpdate(verify, 'hr_expense', { id: moved.id, hr_expense_report: another })).rejects.toMatchObject({
      code: 'RECORD_LOCKED', status: 409, message: expect.stringContaining(`Expense ${moved.name} is already on an expense report.`),
    });
    expect((await row('hr_expense', moved.id)).hr_expense_report).toBe(report);
  });

  it('naming the report it is on is no move, and one that has left its report is free', async () => {
    const [moved, other] = [await expense(), await expense()];
    const report = await submitted(moved.id);
    const another = await submitted(other.id);
    await systemUpdate(verify, 'hr_expense', { id: moved.id, hr_expense_report: report });
    await systemUpdate(verify, 'hr_expense', { id: moved.id, hr_expense_report: null });
    await systemUpdate(verify, 'hr_expense', { id: moved.id, hr_expense_report: another });
    expect((await row('hr_expense', moved.id)).hr_expense_report).toBe(another);
  });
});

describe('a rule that refuses the submission of the report (hotcrm#2764)', () => {
  it('leaves one report, a Draft with its expenses, and the answer names it and the rule\'s reason', async () => {
    // As a customer's own rule on the report, after the app's.
    const engine = verify.kernel.getService<Rec>('objectql');
    let refuse = true;
    engine.registerHook('beforeUpdate', async (ctx: Rec) => {
      if (refuse && ctx.input?.data?.status === 'submitted') {
        throw Object.assign(new Error('Receipts are missing.'), { code: 'VALIDATION_FAILED', status: 400 });
      }
    }, { object: 'hr_expense_report', priority: 900 });
    const [first, second] = [await expense(), await expense()];
    const before = (await reportsOfSpender()).map((report) => report.id);
    const answer = await submit(first.id, second.id);
    refuse = false;
    const left = (await reportsOfSpender()).filter((report) => !before.includes(report.id));
    expect(left).toHaveLength(1);
    expect(left[0]).toMatchObject({ status: 'draft', total_amount: 80 });
    expect([answer.status, answer.body.error?.code], JSON.stringify(answer.body)).toEqual([409, 'CONFLICT']);
    expect(answer.body.error.message).toBe([
      `Expense report ${left[0]!.report_number} was not submitted: Receipts are missing.`,
      'No report was submitted.',
      'A report that was not submitted stays in Draft in My Reports, with its expenses on it.',
    ].join('\n'));
    for (const { id } of [first, second]) {
      expect(await row('hr_expense', id)).toMatchObject({ status: 'draft', hr_expense_report: left[0]!.id });
    }
  });
});
