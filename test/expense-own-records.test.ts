// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { beforeAll, describe, expect, it } from 'vitest';
import type { VerifyStack } from '@objectstack/verify';
import { hothrStack, signUpPerson, systemUpdate, type Person } from './helpers/verify-stack';

/**
 * Nobody decides what is their own, administrators included.
 *
 *   - A report is sent with its owner's expenses only.
 *   - An administrator sets a decision by hand to repair somebody else's report or trip, never their own.
 *   - Only a draft is given to another person.
 *
 * On the shipped app booted by `@objectstack/verify`, through REST as each person.
 */
type Rec = Record<string, any>;
type Who = Person | string;
let verify: VerifyStack;
let admin: string;
let adminId: string;
let finance: Person;
let spender: Person;
let k = 0;

beforeAll(async () => {
  verify = await hothrStack();
  finance = await signUpPerson(verify, 'finance@expense-own-records.test', { name: 'Own finance', positions: ['hr_finance_manager'] });
  spender = await signUpPerson(verify, 'spender@expense-own-records.test', { name: 'Own spender', positions: ['hr_employee'] });
  admin = await verify.signIn();
  adminId = String((await verify.contextFor(admin)).userId);
  for (const who of [finance, spender]) await systemUpdate(verify, 'sys_user', { id: who.id, manager_id: null });
}, 180_000);

const call = async (who: Who, method: string, path: string, body?: Rec): Promise<{ status: number; body: Rec; text: string }> => {
  const res = await verify.apiAs(typeof who === 'string' ? who : who.token, method, path, body);
  const text = await res.text();
  return { status: res.status, body: (text ? JSON.parse(text) : {}) as Rec, text };
};
const row = async (object: string, id: string): Promise<Rec> => (await verify.rows(object, { id }))[0]!;
const patch = (who: Who, object: string, id: string, body: Rec) => call(who, 'PATCH', `/data/${object}/${id}`, body);
const pending = async (id: string): Promise<Rec> => {
  const open = await verify.rows('sys_approval_request', { record_id: id, status: 'pending' });
  expect(open).toHaveLength(1);
  return open[0]!;
};
const act = async (who: Who, id: string, action: string): Promise<number> =>
  (await call(who, 'POST', `/approvals/requests/${(await pending(id)).id}/${action}`, { comment: `${action} in test.` })).status;
const sentReport = async (who: Person, amount = 300): Promise<{ id: string; line: string }> => {
  const line = String((await verify.hooks.run('hr_expense', 'insert', {
    name: `Own expense ${++k}`, expense_date: '2026-11-02', category: 'travel', amount,
  }, { as: who.token }) as Rec).id);
  const made = (await verify.actions.run('hr_expense', 'submit_for_reimbursement', { as: who.token, recordId: line })) as Rec;
  return { id: String(made.reports[0]), line };
};
const draftReport = async (who: Person, amount = 300): Promise<{ id: string; line: string }> => {
  const made = await sentReport(who, amount);
  expect(await act(who, made.id, 'recall')).toBe(200);
  return made;
};
const TRIP = { destination: 'Beijing', start_date: '2026-12-01', end_date: '2026-12-04', estimated_amount: 800 };
const trip = async (who: Who, values: Rec = {}) => call(who, 'POST', '/data/hr_expense_request', { name: `Own trip ${++k}`, ...TRIP, ...values });
const idOf = (made: { body: Rec }): string => String(made.body.record?.id ?? made.body.id);
const sentTrip = async (who: Who): Promise<string> => {
  const made = await trip(who);
  expect(made.status, made.text).toBe(201);
  const id = idOf(made);
  const sent = await patch(who, 'hr_expense_request', id, { status: 'submitted' });
  expect(sent.status, sent.text).toBe(200);
  return id;
};

describe('a report is sent with its owner\'s expenses only', () => {
  it('after an administrator took the report over, its expenses are still somebody else\'s: it is not sent', async () => {
    const { id } = await draftReport(finance, 5000);
    expect((await patch(admin, 'hr_expense_report', id, { owner_id: adminId })).status).toBe(200);
    const sent = await patch(admin, 'hr_expense_report', id, { status: 'submitted' });
    expect(sent.status, sent.text).toBe(403);
    expect(sent.body.userMessage).toMatch(/has expenses of somebody else/);
    expect((await row('hr_expense_report', id)).status).toBe('draft');
    // Handed back, its owner sends it.
    expect((await patch(admin, 'hr_expense_report', id, { owner_id: finance.id })).status).toBe(200);
    expect((await patch(finance, 'hr_expense_report', id, { status: 'submitted' })).status).toBe(200);
    expect(JSON.stringify((await pending(id)).pending_approvers)).not.toContain(finance.id);
  });

  it('handed over with its expenses, it pays its new owner', async () => {
    const { id, line } = await draftReport(finance);
    expect((await row('hr_expense_report', id)).pay_to).toBe('Own finance');
    expect((await patch(admin, 'hr_expense', line, { owner_id: spender.id })).status).toBe(200);
    expect((await patch(admin, 'hr_expense_report', id, { owner_id: spender.id })).status).toBe(200);
    expect((await row('hr_expense_report', id)).pay_to).toBe('Own spender');
    expect((await patch(spender, 'hr_expense_report', id, { status: 'submitted' })).status).toBe(200);
    expect(await act(finance, id, 'approve')).toBe(200);
  });
});

describe('an administrator sets no decision on their own', () => {
  const refused = async (answer: { status: number; text: string; body: Rec }): Promise<void> => {
    expect(answer.status, answer.text).toBe(403);
    expect(answer.body.userMessage).toMatch(/Nobody decides their own/);
  };

  it.each(['approved', 'rejected', 'closed'])('a trip that is created %s', async (status) => {
    await refused(await trip(admin, { status }));
    const other = await trip(admin, { status, owner_id: spender.id });
    expect(other.status, 'somebody else\'s is a repair').toBe(201);
  });

  it.each(['approved', 'paid'])('a report that is created %s', async (status) => {
    await refused(await call(admin, 'POST', '/data/hr_expense_report', { name: `Own report ${++k}`, status }));
  });

  it('a trip that waits for approval', async () => {
    const id = await sentTrip(admin);
    const answer = await patch(admin, 'hr_expense_request', id, { status: 'approved' });
    expect(answer.status, answer.text).toBeGreaterThanOrEqual(400);
    expect((await row('hr_expense_request', id)).status).toBe('submitted');
  });

  it('a trip whose approval is gone, as after a restore', async () => {
    const id = await sentTrip(admin);
    const gone = await call(admin, 'DELETE', `/data/hr_expense_request/${id}`);
    expect(gone.status, gone.text).toBe(200);
    expect((await call(admin, 'POST', `/data/hr_expense_request/recycle-bin/${gone.body.recycleBinEntryId}/restore`)).status).toBe(200);
    await refused(await patch(admin, 'hr_expense_request', id, { status: 'approved' }));
  });

  it('a report that was filed for the worker whose account they now have', async () => {
    const worker = idOf(await call(admin, 'POST', '/data/hr_employee', { employee_number: `OWN-${++k}`, name: 'Own worker', hire_date: '2025-01-06' }));
    const { id, line } = await draftReport(spender);
    for (const [object, record] of [['hr_expense', line], ['hr_expense_report', id]] as const) await systemUpdate(verify, object, { id: record, filed_for: worker });
    await systemUpdate(verify, 'hr_employee', { id: worker, user: adminId });
    for (const status of ['approved', 'rejected', 'paid']) {
      await refused(await patch(admin, 'hr_expense_report', id, { status }));
    }
    expect((await row('hr_expense_report', id)).status).toBe('draft');
  });
});

describe('only a draft is given to another person', () => {
  const kept = async (object: string, id: string): Promise<void> => {
    const { owner_id, status } = await row(object, id);
    for (const to of [adminId, finance.id, null]) {
      const answer = await patch(admin, object, id, { owner_id: to });
      expect(answer.status, answer.text).toBe(409);
      expect(answer.body.userMessage).toMatch(/has been submitted, so it stays with its (owner|traveler)/);
    }
    expect(await row(object, id)).toMatchObject({ owner_id, status });
    expect((await patch(admin, object, id, { owner_id })).status, 'the same owner is no change').toBe(200);
  };
  const sent = async (object: string, who: Person): Promise<string> => (object === 'hr_expense_report' ? (await sentReport(who)).id : sentTrip(who));

  it.each(['hr_expense_request', 'hr_expense_report'])('once decided: %s', async (object) => {
    for (const action of ['approve', 'reject']) {
      const id = await sent(object, spender);
      expect(await act(finance, id, action)).toBe(200);
      await kept(object, id);
    }
  });

  it.each(['hr_expense_request', 'hr_expense_report'])('while it is Submitted and nobody is asked: %s', async (object) => {
    const id = await sent(object, spender);
    await systemUpdate(verify, 'sys_approval_request', { id: (await pending(id)).id, status: 'recalled' });
    await kept(object, id);
  });

  it('a trip that is still a draft is', async () => {
    const id = idOf(await trip(spender));
    expect((await patch(admin, 'hr_expense_request', id, { owner_id: finance.id })).status).toBe(200);
    expect((await row('hr_expense_request', id)).owner_id).toBe(finance.id);
  });
});
