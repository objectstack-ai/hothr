// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { beforeAll, describe, expect, it } from 'vitest';
import type { VerifyStack } from '@objectstack/verify';
import { conditionHolds, hothrStack, signUpPerson, systemUpdate, type Person } from './helpers/verify-stack';
import { ExpenseReportApprovalFlow } from '../src/expense/flows/expense-report-approval.flow';

/**
 * One decision per person on a report of 2,000 or more (#23). The finance step
 * is left out when a Finance Manager took the first step, and when an
 * administrator did and nobody else is a Finance Manager. It goes by who
 * decided, and by the position they hold at that moment.
 *
 * On the shipped app, over REST: an administrator gives and takes the positions,
 * and each person decides what waits on them.
 */

type Rec = Record<string, any>;
type Who = Person | string;
const DAY = 24 * 60 * 60 * 1000;
const inDays = (days: number): string => new Date(Date.now() + days * DAY).toISOString();

let verify: VerifyStack;
let admin: string;
let adminPerson: Person;
let spender: Person;
let manager: Person;
let finance: Person;
let other: Person;
let k = 0;

const newcomer = (name: string): Promise<Person> =>
  signUpPerson(verify, `${name}@expense-one-decision.test`, { name: `Decision ${name}`, positions: ['hr_employee'] });

beforeAll(async () => {
  verify = await hothrStack();
  spender = await newcomer('spender');
  manager = await newcomer('manager');
  finance = await newcomer('finance');
  other = await newcomer('other');
  admin = await verify.signIn();
  adminPerson = { token: admin, id: String((await verify.contextFor(admin)).userId) };
}, 180_000);

const call = async (who: Who, method: string, path: string, body?: Rec): Promise<{ status: number; body: Rec; text: string }> => {
  const res = await verify.apiAs(typeof who === 'string' ? who : who.token, method, path, body);
  const text = await res.text();
  return { status: res.status, body: (text ? JSON.parse(text) : {}) as Rec, text };
};
const ok = async (answer: Promise<{ status: number; body: Rec; text: string }>): Promise<Rec> => {
  const { status, body, text } = await answer;
  expect(status, text).toBeLessThan(300);
  return body;
};

const give = (who: Person, dates: Rec = {}): Promise<Rec> =>
  ok(call(admin, 'POST', '/data/sys_user_position', { user_id: who.id, position: 'hr_finance_manager', ...dates }));
const takeAll = async (): Promise<void> => {
  for (const row of await verify.rows('sys_user_position', { position: 'hr_finance_manager' })) {
    await ok(call(admin, 'DELETE', `/data/sys_user_position/${row.id}`));
  }
};
/** The Finance Managers of the company are these people, and nobody else. */
const financeManagers = async (...holders: Person[]): Promise<void> => {
  await takeAll();
  for (const who of holders) await give(who);
};
const setManager = (who: Person, to: Person | null): Promise<Rec> => systemUpdate(verify, 'sys_user', { id: who.id, manager_id: to?.id ?? null });

const report = async (id: string): Promise<Rec> => (await verify.rows('hr_expense_report', { id }))[0]!;
const submit = async (who: Person, amount = 5000): Promise<string> => {
  const expense = (await verify.hooks.run('hr_expense', 'insert', {
    name: `Decision expense ${++k}`, expense_date: '2026-11-02', category: 'travel', amount,
  }, { as: who.token })) as Rec;
  const made = (await verify.actions.run('hr_expense', 'submit_for_reimbursement', { as: who.token, recordId: expense.id })) as Rec;
  return String(made.reports[0]);
};
const pending = async (id: string): Promise<Rec> => {
  const open = await verify.rows('sys_approval_request', { record_id: id, status: 'pending' });
  expect(open, `one open approval on ${id}`).toHaveLength(1);
  return open[0]!;
};
const act = async (who: Who, id: string, action: 'approve' | 'reject' | 'recall' | 'reassign', body: Rec = {}): Promise<Rec> =>
  ok(call(who, 'POST', `/approvals/requests/${(await pending(id)).id}/${action}`, { comment: `${action} in test.`, ...body }));
const approvals = async (id: string): Promise<string[]> =>
  (await verify.rows('sys_approval_action', { record_id: id, action: 'approve' })).map((a) => String(a.actor_id));

/** The report is approved by this one person, and waits on nobody. */
const approvedBy = async (id: string, who: Person): Promise<void> => {
  expect((await report(id)).status).toBe('approved');
  expect(await approvals(id)).toEqual([who.id]);
  expect(await verify.rows('sys_approval_request', { record_id: id, status: 'pending' })).toEqual([]);
};
/** The report waits on the finance step, which these people are asked for and the second of them decides. */
const financeFollows = async (id: string, first: Person, second: Person): Promise<void> => {
  expect((await report(id)).status, 'the first approval does not close it').toBe('submitted');
  const open = await pending(id);
  expect(open.current_step ?? open.flow_node_id).toBe('finance_review');
  expect(JSON.stringify(open.pending_approvers)).toContain(second.id);
  await act(second, id, 'approve');
  expect((await report(id)).status).toBe('approved');
  expect((await approvals(id)).sort()).toEqual([first.id, second.id].sort());
};

describe('one approval is enough', () => {
  it('no manager: the Finance Manager who decides the first step is not asked again', async () => {
    await financeManagers(finance, other);
    await setManager(spender, null);
    const id = await submit(spender);
    await act(finance, id, 'approve');
    await approvedBy(id, finance);
  });

  it('the manager is a Finance Manager', async () => {
    await financeManagers(finance, other);
    await setManager(spender, finance);
    const id = await submit(spender);
    await act(finance, id, 'approve');
    await approvedBy(id, finance);
  });

  it('the manager is a Finance Manager by one of two assignments, the other one ended', async () => {
    await takeAll();
    // Two assignments of one position differ in their business unit.
    const unit = await ok(call(admin, 'POST', '/data/sys_business_unit', { name: 'Decision Unit', kind: 'department' }));
    await give(finance, { valid_until: inDays(-1) });
    await give(finance, { valid_from: inDays(-1), valid_until: inDays(1), business_unit_id: (unit.record ?? unit).id });
    await give(other);
    await setManager(spender, finance);
    const id = await submit(spender);
    await act(finance, id, 'approve');
    await approvedBy(id, finance);
  });

  it('no manager and no Finance Manager: one administrator', async () => {
    await financeManagers();
    await setManager(spender, null);
    const id = await submit(spender);
    await act(admin, id, 'approve');
    await approvedBy(id, adminPerson);
  });

  it('the owner is the only Finance Manager: one administrator, and never the owner', async () => {
    await financeManagers(spender);
    await setManager(spender, null);
    const id = await submit(spender);
    const own = await call(spender, 'POST', `/approvals/requests/${(await pending(id)).id}/approve`, { comment: 'My own.' });
    expect(own.status, own.text).toBe(403);
    await act(admin, id, 'approve');
    await approvedBy(id, adminPerson);
  });

  it('an administrator decides in place of the manager, and there is no Finance Manager', async () => {
    await financeManagers();
    await setManager(spender, manager);
    const id = await submit(spender);
    await act(admin, id, 'approve');
    await approvedBy(id, adminPerson);
  });

  it('the manager is an administrator, and there is no Finance Manager', async () => {
    await financeManagers();
    await setManager(spender, adminPerson);
    const id = await submit(spender);
    await act(admin, id, 'approve');
    await approvedBy(id, adminPerson);
  });

  it('an administrator whose own Finance Manager position has ended, and nobody else holds it', async () => {
    await takeAll();
    await give(adminPerson, { valid_until: inDays(-1) });
    await setManager(spender, manager);
    const id = await submit(spender);
    await act(admin, id, 'approve');
    await approvedBy(id, adminPerson);
  });

  it('a manager who became a Finance Manager while the report waited', async () => {
    await financeManagers(other);
    await setManager(spender, manager);
    const id = await submit(spender);
    await give(manager);
    await act(manager, id, 'approve');
    await approvedBy(id, manager);
  });

  it('the manager is an administrator of the organization by its own role, and there is no Finance Manager', async () => {
    await financeManagers();
    const head = await newcomer('head');
    const { tenantId } = await verify.contextFor(admin);
    await verify.seed('sys_user_permission_set', [{ user_id: head.id, permission_set: 'organization_admin_no_bypass', organization_id: tenantId }]);
    await setManager(spender, head);
    const id = await submit(spender);
    await act(head, id, 'approve');
    await approvedBy(id, head);
  });
});

describe('the finance step follows', () => {
  it('after an ordinary manager: a Finance Manager', async () => {
    await financeManagers(finance);
    await setManager(spender, manager);
    const id = await submit(spender);
    await act(manager, id, 'approve');
    await financeFollows(id, manager, finance);
  });

  it('after an ordinary manager, with no Finance Manager: an administrator', async () => {
    await financeManagers();
    await setManager(spender, manager);
    const id = await submit(spender);
    await act(manager, id, 'approve');
    await financeFollows(id, manager, adminPerson);
  });

  it.each([
    ['ended yesterday', { valid_until: inDays(-1) }],
    ['begins tomorrow', { valid_from: inDays(1) }],
  ])('after a manager whose Finance Manager position %s', async (_, dates) => {
    await takeAll();
    await give(manager, dates);
    await give(finance);
    await setManager(spender, manager);
    const id = await submit(spender);
    await act(manager, id, 'approve');
    await financeFollows(id, manager, finance);
  });

  it('after a manager who is a Finance Manager of another organization', async () => {
    await financeManagers(finance);
    const [elsewhere] = (await verify.seed('sys_organization', [{ name: 'Elsewhere', slug: 'elsewhere' }])) as unknown as Rec[];
    await verify.seed('sys_user_position', [{ user_id: manager.id, position: 'hr_finance_manager', organization_id: String(elsewhere!.id ?? elsewhere) }]);
    await setManager(spender, manager);
    const id = await submit(spender);
    await act(manager, id, 'approve');
    await financeFollows(id, manager, finance);
  });

  it('after a manager who is no longer an administrator, with no Finance Manager', async () => {
    await financeManagers();
    const { tenantId } = await verify.contextFor(admin);
    await verify.seed('sys_user_permission_set', [{
      user_id: manager.id, permission_set: 'organization_admin', organization_id: tenantId, reason: 'For one week', valid_until: inDays(-1),
    }]);
    await setManager(spender, manager);
    const id = await submit(spender);
    await act(manager, id, 'approve');
    await financeFollows(id, manager, adminPerson);
  });

  it('after somebody the first step was handed to, who is not a Finance Manager', async () => {
    await financeManagers(finance);
    await setManager(spender, null);
    const id = await submit(spender);
    await act(admin, id, 'reassign', { to: other.id });
    await act(other, id, 'approve');
    await financeFollows(id, other, finance);
  });

  it('after somebody the first step was handed to, with no Finance Manager in the company', async () => {
    await financeManagers();
    await setManager(spender, null);
    const id = await submit(spender);
    await act(admin, id, 'reassign', { to: other.id });
    await act(other, id, 'approve');
    await financeFollows(id, other, adminPerson);
  });

  it('after the out-of-office delegate of the manager, with no Finance Manager in the company', async () => {
    await financeManagers();
    await setManager(spender, manager);
    const delegation = await ok(call(manager, 'POST', '/data/sys_approval_delegation', {
      delegator_id: manager.id, delegate_id: other.id, valid_from: inDays(-1), valid_until: inDays(1), reason: 'Away in test',
    }));
    const id = await submit(spender);
    await act(other, id, 'approve');
    expect((await report(id)).approver, 'the decider is not the approver on the report').toBe(manager.id);
    await financeFollows(id, other, adminPerson);
    await systemUpdate(verify, 'sys_approval_delegation', { id: (delegation.record ?? delegation).id, valid_until: inDays(-0.5) });
  });

  it('after an administrator, when there is a Finance Manager', async () => {
    await financeManagers(finance);
    await setManager(spender, manager);
    const id = await submit(spender);
    await act(admin, id, 'approve');
    await financeFollows(id, adminPerson, finance);
  });

  it('after an administrator, when the platform still sends the step to a Finance Manager whose dates have passed', async () => {
    await takeAll();
    await give(finance, { valid_until: inDays(-1) });
    await setManager(spender, manager);
    const id = await submit(spender);
    await act(admin, id, 'approve');
    await financeFollows(id, adminPerson, finance);
  });

  it('after a Finance Manager who lost the position while the report waited', async () => {
    await financeManagers(finance, other);
    await setManager(spender, null);
    const id = await submit(spender);
    await financeManagers(other);
    await act(finance, id, 'approve');
    await financeFollows(id, finance, other);
  });

  it.each([
    ['their manager', () => setManager(spender, finance)],
    ['asked for want of a manager', () => setManager(spender, null)],
  ] as const)('the only Finance Manager, whose dates have passed, decided first as %s: an administrator decides', async (_, prepare) => {
    await takeAll();
    await give(finance, { valid_until: inDays(-1) });
    await prepare();
    const id = await submit(spender);
    await act(finance, id, 'approve');
    await financeFollows(id, finance, adminPerson);
  });

  it('a Finance Manager is away and hands their approvals to the manager who decided first: somebody else decides', async () => {
    await financeManagers(finance);
    await setManager(spender, manager);
    const delegation = await ok(call(finance, 'POST', '/data/sys_approval_delegation', {
      delegator_id: finance.id, delegate_id: manager.id, valid_from: inDays(-1), valid_until: inDays(1), reason: 'Away in test',
    }));
    const id = await submit(spender);
    await act(manager, id, 'approve');
    const open = await pending(id);
    await systemUpdate(verify, 'sys_approval_delegation', { id: (delegation.record ?? delegation).id, valid_until: inDays(-0.5) });
    expect(JSON.stringify(open.pending_approvers)).not.toContain(manager.id);
    await financeFollows(id, manager, finance);
  });

  it('on a Finance Manager\'s own report, and is never theirs', async () => {
    await financeManagers(finance, other);
    await setManager(finance, manager);
    const id = await submit(finance);
    await act(manager, id, 'approve');
    const own = await call(finance, 'POST', `/approvals/requests/${(await pending(id)).id}/approve`, { comment: 'My own.' });
    expect(own.status, own.text).toBe(403);
    await financeFollows(id, manager, other);
  });

  // A flow that asks for any line of the request gets whichever the database answers first. In the order
  // of the index SQLite reads, a line without a step stands before the approval, so it is the one written here.
  it('after an ordinary manager, when a Finance Manager commented on the request', async () => {
    await financeManagers(finance);
    await setManager(spender, manager);
    const id = await submit(spender);
    const { id: request_id, organization_id } = await pending(id);
    await verify.seed('sys_approval_action', [{ request_id, organization_id, action: 'comment', actor_id: finance.id, comment: 'Looks fine.' }]);
    await act(manager, id, 'approve');
    await financeFollows(id, manager, finance);
  });

  it('after a manager who is an administrator of another organization, with no Finance Manager', async () => {
    await financeManagers();
    const abroad = await newcomer('abroad');
    const [elsewhere] = (await verify.seed('sys_organization', [{ name: 'Abroad', slug: 'abroad' }])) as unknown as Rec[];
    await verify.seed('sys_user_permission_set', [{ user_id: abroad.id, permission_set: 'organization_admin', organization_id: String(elsewhere!.id) }]);
    await setManager(spender, abroad);
    const id = await submit(spender);
    await act(abroad, id, 'approve');
    await financeFollows(id, abroad, adminPerson);
  });

  // No door writes an approval without its decider, so the two ways out of the question are asked directly.
  it.each([
    ['no record of the decision', { firstDecision: null }],
    ['a record without a person', { firstDecision: { actor_id: null, organization_id: 'org' } }],
    ['a record with an empty person', { firstDecision: { actor_id: '', organization_id: 'org' } }],
    ['a record without an organization', { firstDecision: { actor_id: 'somebody', organization_id: null } }],
  ])('after %s', (_, vars) => {
    const ways = ExpenseReportApprovalFlow.edges.filter((edge) => edge.source === 'check_decider');
    expect(ways.filter((edge) => conditionHolds(verify, edge.condition, { vars })).map((edge) => edge.target)).toEqual(['finance_review']);
  });
});

it('a report that was recalled at the finance step is judged by its new first decision, not by the old one', async () => {
  await financeManagers(finance);
  await setManager(spender, manager);
  const id = await submit(spender);
  await act(manager, id, 'approve');
  expect((await report(id)).first_approver).toBe(manager.id);
  await act(spender, id, 'recall');
  expect(await report(id)).toMatchObject({ status: 'draft', first_approver: null });
  await setManager(spender, finance);
  await ok(call(spender, 'PATCH', `/data/hr_expense_report/${id}`, { status: 'submitted' }));
  await act(finance, id, 'approve');
  expect((await report(id)).status).toBe('approved');
  expect(await approvals(id)).toHaveLength(2);
});

it('who decided first is forgotten when the report is sent again, and may decide the second step of the new round', async () => {
  await financeManagers(finance);
  await setManager(spender, manager);
  const id = await submit(spender);
  await act(spender, id, 'recall');
  await systemUpdate(verify, 'hr_expense_report', { id, first_approver: finance.id });
  await ok(call(spender, 'PATCH', `/data/hr_expense_report/${id}`, { status: 'submitted' }));
  expect((await report(id)).first_approver ?? null).toBeNull();
  await act(manager, id, 'approve');
  expect((await report(id)).first_approver).toBe(manager.id);
  await financeFollows(id, manager, finance);
});

it('a first step that is rejected asks nobody else', async () => {
  await financeManagers(finance);
  await setManager(spender, finance);
  const id = await submit(spender);
  await act(finance, id, 'reject');
  expect((await report(id)).status).toBe('rejected');
  expect(await verify.rows('sys_approval_request', { record_id: id, status: 'pending' })).toEqual([]);
});

// Last: a company's amount is never deleted again.
it('the amount that the company set decides whether a second approval follows, and it comes from somebody else', async () => {
  await financeManagers(finance);
  await setManager(spender, manager);
  const created = await ok(call(admin, 'POST', '/data/hr_setting', { expense_finance_review_amount: 500 }));
  const setting = String(created.record?.id ?? created.id);
  const delegation = await ok(call(finance, 'POST', '/data/sys_approval_delegation', {
    delegator_id: finance.id, delegate_id: manager.id, valid_from: inDays(-1), valid_until: inDays(1), reason: 'Away in test',
  }));
  const [over, under] = [await submit(spender, 600), await submit(spender, 400)];
  // Both were sent with 500. The amount of later does not touch them.
  await ok(call(admin, 'PATCH', `/data/hr_setting/${setting}`, { expense_finance_review_amount: 10_000 }));

  await act(manager, under, 'approve');
  await approvedBy(under, manager);
  expect(await report(under)).toMatchObject({ finance_review_amount: 500, first_approver: null });

  await act(manager, over, 'approve');
  expect(await report(over)).toMatchObject({ status: 'submitted', finance_review_amount: 500, first_approver: manager.id });
  expect(JSON.stringify((await pending(over)).pending_approvers), 'not by way of an absence either').not.toContain(manager.id);
  await systemUpdate(verify, 'sys_approval_delegation', { id: (delegation.record ?? delegation).id, valid_until: inDays(-0.5) });
  await financeFollows(over, manager, finance);

  const later = await submit(spender, 5000);
  await act(manager, later, 'approve');
  await approvedBy(later, manager);
  expect(await report(later)).toMatchObject({ finance_review_amount: 10_000, first_approver: null });
});
