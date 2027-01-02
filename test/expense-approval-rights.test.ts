// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { beforeAll, describe, expect, it } from 'vitest';
import type { VerifyStack } from '@objectstack/verify';
import { hothrStack, quiet, signUpPerson, systemUpdate, type Person } from './helpers/verify-stack';

/**
 * Who submits, approves, reads and changes a report or a trip.
 *
 *   - Only its owner submits, and its owner is never among its approvers.
 *   - The approver reads what was sent to them, and changes nothing on it.
 *   - Back in Draft, it has no approver and the former one does not open it.
 *   - Every expense follows its report, and its report's status locks it.
 *   - Mark as Paid alone writes the payment fields.
 *
 * On the shipped app booted by `@objectstack/verify`, through REST as each person.
 */

type Rec = Record<string, any>;
type Who = Person | string;

let verify: VerifyStack;
let admin: string;
let boss: Person;
let manager: Person;
let spender: Person;
let finance: Person;
let finance2: Person;
let accountant: Person;
let k = 0;

beforeAll(async () => {
  verify = await hothrStack();
  const person = (name: string, position: string): Promise<Person> =>
    signUpPerson(verify, `${name}@expense-approval-rights.test`, { name: `Rights ${name}`, positions: [position] });
  boss = await person('boss', 'hr_employee');
  manager = await person('manager', 'hr_employee');
  spender = await person('spender', 'hr_employee');
  finance = await person('finance', 'hr_finance_manager');
  finance2 = await person('finance2', 'hr_finance_manager');
  accountant = await person('accountant', 'hr_expense_accountant');
  await setManager(manager, boss);
  await setManager(spender, manager);
  admin = await verify.signIn();
}, 180_000);

const setManager = (who: Person, to: Person | null): Promise<Rec> =>
  systemUpdate(verify, 'sys_user', { id: who.id, manager_id: to?.id ?? null });
const call = async (who: Who, method: string, path: string, body?: Rec): Promise<{ status: number; body: Rec; text: string }> => {
  const res = await verify.apiAs(typeof who === 'string' ? who : who.token, method, path, body);
  const text = await res.text();
  let parsed: Rec = {};
  try { parsed = JSON.parse(text) as Rec; } catch { /* no body */ }
  return { status: res.status, body: parsed, text };
};
/** The administrator's own user id, from the session. */
const adminId = async (): Promise<string> => String((await call(admin, 'GET', '/auth/get-session')).body.user.id);
const expense = async (id: string): Promise<Rec> => (await verify.rows('hr_expense', { id }))[0]!;
const report = async (id: string): Promise<Rec> => (await verify.rows('hr_expense_report', { id }))[0]!;
const trip = async (id: string): Promise<Rec> => (await verify.rows('hr_expense_request', { id }))[0]!;
const spend = async (who: Person, amount: number): Promise<string> => String((await verify.hooks.run('hr_expense', 'insert', {
  name: `Rights expense ${++k}`, expense_date: '2026-11-02', category: 'travel', amount,
}, { as: who.token }) as Rec).id);
const send = async (who: Person, ids: string[]): Promise<string> => ((await verify.actions.run('hr_expense', 'submit_for_reimbursement', {
  as: who.token, params: { _selectedIds: ids },
})) as Rec).reports[0] as string;
const pending = async (recordId: string): Promise<Rec> => {
  const open = await verify.rows('sys_approval_request', { record_id: recordId, status: 'pending' });
  expect(open, `one open approval on ${recordId}`).toHaveLength(1);
  return open[0]!;
};
const decide = async (who: Who, recordId: string, action: 'approve' | 'reject' | 'recall'): Promise<number> =>
  (await call(who, 'POST', `/approvals/requests/${(await pending(recordId)).id}/${action}`, { comment: `${action} in test.` })).status;
const resubmit = (who: Who, id: string): Promise<{ status: number; text: string }> =>
  call(who, 'PATCH', `/data/hr_expense_report/${id}`, { status: 'submitted' });
const approversOf = async (id: string): Promise<string> => JSON.stringify((await pending(id)).pending_approvers ?? null);
const payAs = (who: Person, id: string): Promise<unknown> => verify.actions.run('hr_expense_report', 'mark_expense_report_paid', {
  as: who.token, recordId: id, params: { payment_date: '2026-11-20', payment_reference: 'TRF-1' },
});
const fileTrip = async (who: Person): Promise<string> => String((await verify.hooks.run('hr_expense_request', 'insert', {
  name: `Rights trip ${++k}`, destination: 'Beijing', start_date: '2026-12-01', end_date: '2026-12-04', estimated_amount: 800,
}, { as: who.token }) as Rec).id);

describe('a report that was sent keeps its amount', () => {
  it('takes all 505 of its expenses along, and locks each of them', async () => {
    const id = await send(spender, [await spend(spender, 1)]);
    expect(await decide(spender, id, 'recall')).toBe(200);
    for (let n = 0; n < 504; n += 100) {
      await verify.seed('hr_expense', Array.from({ length: Math.min(100, 504 - n) }, (_, i) => ({
        name: `Rights bulk ${n + i}`, expense_date: '2026-11-02', category: 'travel', amount: 1, paid_by: 'employee',
        status: 'draft', hr_expense_report: id, owner_id: spender.id,
      })));
    }
    expect((await resubmit(spender, id)).status).toBe(200);
    expect(await decide(manager, id, 'approve')).toBe(200);
    const lines = await verify.rows('hr_expense', { hr_expense_report: id }, { limit: 1000 } as never);
    expect(lines).toHaveLength(505);
    expect(lines.filter((l) => l.status !== 'approved')).toHaveLength(0);
    expect(lines.filter((l) => l.approver !== manager.id), 'the approver reads each of them').toHaveLength(0);
    const last = lines.map((l) => String(l.id)).sort().at(-1)!;
    expect((await call(spender, 'PATCH', `/data/hr_expense/${last}`, { amount: 9 })).status).toBe(409);
    expect(await report(id)).toMatchObject({ status: 'approved', total_amount: 505 });
  }, 180_000);

  it('locks an expense by the status of its report, not its own, for an administrator too', async () => {
    const id = await send(spender, [await spend(spender, 60)]);
    expect(await decide(manager, id, 'approve')).toBe(200);
    // An expense whose own status lags behind its report's.
    await verify.seed('hr_expense', [{
      name: 'Rights lagging', expense_date: '2026-11-02', category: 'travel', amount: 40, paid_by: 'employee',
      status: 'draft', hr_expense_report: id, owner_id: spender.id,
    }]);
    const line = String((await verify.rows('hr_expense', { hr_expense_report: id, status: 'draft' }))[0]!.id);
    for (const who of [spender, admin]) {
      expect((await call(who, 'PATCH', `/data/hr_expense/${line}`, { amount: 9000 })).status).toBe(409);
      expect((await call(who, 'DELETE', `/data/hr_expense/${line}`)).status).toBe(409);
    }
    expect((await report(id)).total_amount).toBe(100);
  });

  it('takes no expense a person puts on it', async () => {
    const id = await send(spender, [await spend(spender, 100)]);
    const other = await spend(spender, 7);
    await call(spender, 'PATCH', `/data/hr_expense/${other}`, { hr_expense_report: id });
    expect((await expense(other)).hr_expense_report ?? null).toBeNull();
    await call(spender, 'POST', '/data/hr_expense', { name: 'Rights added', expense_date: '2026-11-02', category: 'travel', amount: 8, hr_expense_report: id });
    expect((await report(id)).total_amount).toBe(100);
  });

  it.each(['approved', 'paid'])('does not get a deleted expense back when it is restored: %s', async (state) => {
    const kept = await spend(spender, 1000);
    const dropped = await spend(spender, 5000);
    const id = await send(spender, [kept, dropped]);
    expect(await decide(spender, id, 'recall')).toBe(200);
    const deleted = await call(spender, 'DELETE', `/data/hr_expense/${dropped}`);
    expect(deleted.status).toBe(200);
    expect((await resubmit(spender, id)).status).toBe(200);
    expect(await decide(manager, id, 'approve')).toBe(200);
    if (state === 'paid') await payAs(accountant, id);
    const restored = await call(admin, 'POST', `/data/hr_expense/recycle-bin/${deleted.body.recycleBinEntryId}/restore`);
    expect(restored.status, restored.text).toBe(200);
    expect(await report(id)).toMatchObject({ status: state, total_amount: 1000 });
    const back = await expense(dropped);
    expect([back.status, back.hr_expense_report ?? null]).toEqual(['draft', null]);
  });
});

describe('a report or trip that was sent, and whose approval never opened', () => {
  const sendTrip = async (): Promise<string> => {
    const id = await fileTrip(spender);
    expect((await call(spender, 'PATCH', `/data/hr_expense_request/${id}`, { status: 'submitted' })).status).toBe(200);
    return id;
  };
  const cases = [
    { object: 'hr_expense_report', sent: async () => send(spender, [await spend(spender, 300)]) },
    { object: 'hr_expense_request', sent: sendTrip },
  ];
  /** As a server leaves it that stops after the save and before the approval: Submitted, and nobody is asked. */
  const stuck = async (sent: () => Promise<string>): Promise<string> => {
    await setManager(spender, manager);
    const id = await sent();
    const { id: approval } = await pending(id);
    const ql = verify.kernel.getService<Rec>('objectql');
    for (const part of ['sys_approval_action', 'sys_approval_approver']) {
      await ql.delete(part, { where: { request_id: approval }, multi: true, context: { isSystem: true } });
    }
    await ql.delete('sys_approval_request', { where: { id: approval }, context: { isSystem: true } });
    expect(await verify.rows('sys_approval_request', { record_id: id })).toHaveLength(0);
    return id;
  };
  const row = async (object: string, id: string): Promise<Rec> => (await verify.rows(object, { id }))[0]!;

  it.each(cases)('its owner does not change it, moves it back to Draft and sends it again: $object', async ({ object, sent }) => {
    const id = await stuck(sent);
    const path = `/data/${object}/${id}`;
    const renamed = await call(spender, 'PATCH', path, { name: 'Rights renamed' });
    expect(renamed.status, renamed.text).toBe(409);
    expect(renamed.text).toMatch(/has already been submitted and is waiting for approval/);
    const early = await call(spender, 'PATCH', path, { status: 'draft' });
    expect(early.status, early.text).toBe(409);
    expect(early.body.userMessage).toMatch(/was just submitted or decided, so it was not moved back to Draft\. Open it again in five minutes\.$/);
    await quiet(verify, object, id);
    const told = await call(spender, 'PATCH', path, { name: 'Rights renamed' });
    expect(told.status, told.text).toBe(409);
    expect(told.body.userMessage).toMatch(/its approval is not under way\. Choose Back to Draft to change it, then submit it again\.$/);
    const back = await call(spender, 'PATCH', path, { status: 'draft' });
    expect(back.status, back.text).toBe(200);
    expect(await row(object, id)).toMatchObject({ status: 'draft' });
    expect((await call(spender, 'PATCH', path, { name: 'Rights renamed' })).status).toBe(200);
    expect((await call(spender, 'PATCH', path, { status: 'submitted' })).status).toBe(200);
    expect(await approversOf(id)).toContain(manager.id);
  });

  it.each(cases)('an administrator corrects it as it stands, and moves it back to Draft: $object', async ({ object, sent }) => {
    const id = await stuck(sent);
    const path = `/data/${object}/${id}`;
    const renamed = await call(admin, 'PATCH', path, { name: 'Rights corrected' });
    expect(renamed.status, renamed.text).toBe(200);
    expect(await row(object, id)).toMatchObject({ status: 'submitted', name: 'Rights corrected' });
    await quiet(verify, object, id);
    const back = await call(admin, 'PATCH', path, { status: 'draft' });
    expect(back.status, back.text).toBe(200);
    expect(await row(object, id)).toMatchObject({ status: 'draft' });
  });

  it.each(cases)('between two steps it is left alone for five minutes after the decision, however long it has waited, and then goes back to Draft: $object', async ({ object, sent }) => {
    await setManager(spender, manager);
    const id = await sent();
    const { id: approval } = await pending(id);
    // As it stands once the first step is decided and the next one is not open yet.
    await systemUpdate(verify, 'sys_approval_request', { id: approval, status: 'approved' });
    await quiet(verify, object, id);
    const look = async (): Promise<string> => {
      const automation = verify.kernel.getService<{ execute: (flow: string) => Promise<Rec> }>('automation');
      const run = await automation.execute(object === 'hr_expense_report' ? 'expense_report_not_asked' : 'expense_request_not_asked');
      expect(run.success, JSON.stringify(run)).toBe(true);
      return (await row(object, id)).status;
    };
    for (const who of [spender, admin]) {
      const early = await call(who, 'PATCH', `/data/${object}/${id}`, { status: 'draft' });
      expect(early.status, early.text).toBe(409);
      expect(early.body.userMessage).toMatch(/was just submitted or decided/);
    }
    expect(await look(), 'decided a moment ago').toBe('submitted');
    await quiet(verify, 'sys_approval_request', approval);
    expect(await look(), 'decided more than five minutes ago').toBe('draft');
  });

  it.each(cases)('an administrator can delete it instead: $object', async ({ object, sent }) => {
    const id = await stuck(sent);
    const gone = await call(admin, 'DELETE', `/data/${object}/${id}`);
    expect(gone.status, gone.text).toBe(200);
    expect(await verify.rows(object, { id })).toHaveLength(0);
  });
});

describe('nobody approves their own', () => {
  it('lets only the owner submit a report, administrators included', async () => {
    await setManager(finance, manager);
    const id = await send(finance, [await spend(finance, 300)]);
    expect(await decide(finance, id, 'recall')).toBe(200);
    const asAdmin = await resubmit(admin, id);
    expect(asAdmin.status).toBe(403);
    expect(asAdmin.text).toMatch(/submitted by the person who spent the money/);
    expect([403, 404], 'the former approver does not open a draft').toContain((await resubmit(manager, id)).status);
    expect((await report(id)).status).toBe('draft');
    expect((await resubmit(finance, id)).status).toBe(200);
  });

  it('does not let an administrator submit a report by naming themselves its owner in the same write', async () => {
    await setManager(spender, manager);
    const id = await send(spender, [await spend(spender, 300)]);
    expect(await decide(spender, id, 'recall')).toBe(200);
    const res = await call(admin, 'PATCH', `/data/hr_expense_report/${id}`, { status: 'submitted', owner_id: await adminId() });
    expect(res.status, res.text).toBe(403);
    expect(res.text).toMatch(/submitted by the person who spent the money/);
    expect(await report(id)).toMatchObject({ status: 'draft', owner_id: spender.id });
  });

  it('keeps the owner out of the first step when it falls back to finance', async () => {
    await setManager(finance, null);
    const id = await send(finance, [await spend(finance, 300)]);
    const approvers = await approversOf(id);
    expect(approvers).toContain(finance2.id);
    expect(approvers).not.toContain(finance.id);
    expect(await decide(finance, id, 'approve')).toBeGreaterThanOrEqual(400);
    expect((await report(id)).status).toBe('submitted');
    expect(await decide(finance2, id, 'approve')).toBe(200);
    expect((await report(id)).status).toBe('approved');
  });

  it('keeps the owner out of the finance step', async () => {
    await setManager(finance, manager);
    const id = await send(finance, [await spend(finance, 5000)]);
    expect(await decide(manager, id, 'approve')).toBe(200);
    const approvers = await approversOf(id);
    expect(approvers).toContain(finance2.id);
    expect(approvers).not.toContain(finance.id);
    expect(await decide(finance, id, 'approve')).toBeGreaterThanOrEqual(400);
    expect((await report(id)).status).toBe('submitted');
    expect(await decide(finance2, id, 'approve')).toBe(200);
    expect((await report(id)).status).toBe('approved');
  });

  it('does not let an approver hand the step to the owner', async () => {
    const id = await send(spender, [await spend(spender, 300)]);
    await call(manager, 'POST', `/approvals/requests/${(await pending(id)).id}/reassign`, { to: spender.id, comment: 'Handed over in test.' });
    expect(await decide(spender, id, 'approve')).toBeGreaterThanOrEqual(400);
    expect((await report(id)).status).toBe('submitted');
  });

  it.each([300, 5000])('keeps the owner out when the platform sent the report: %d', async (amount) => {
    await setManager(finance, amount === 300 ? null : manager);
    const id = await send(finance, [await spend(finance, amount)]);
    expect(await decide(finance, id, 'recall')).toBe(200);
    await systemUpdate(verify, 'hr_expense_report', { id, status: 'submitted' });
    if (amount === 5000) expect(await decide(manager, id, 'approve')).toBe(200);
    const approvers = await approversOf(id);
    expect(approvers).toContain(finance2.id);
    expect(approvers).not.toContain(finance.id);
  });

  it('holds for a trip as well', async () => {
    await setManager(finance, null);
    const id = await fileTrip(finance);
    const asAdmin = await call(admin, 'PATCH', `/data/hr_expense_request/${id}`, { status: 'submitted' });
    expect(asAdmin.status).toBe(403);
    expect(asAdmin.text).toMatch(/submitted by its traveler/);
    await systemUpdate(verify, 'hr_expense_request', { id, status: 'submitted' });
    const approvers = await approversOf(id);
    expect(approvers).toContain(finance2.id);
    expect(approvers).not.toContain(finance.id);
  });

  it('does not let an administrator submit a trip by naming themselves its traveler in the same write', async () => {
    const id = await fileTrip(spender);
    const res = await call(admin, 'PATCH', `/data/hr_expense_request/${id}`, { status: 'submitted', owner_id: await adminId() });
    expect(res.status, res.text).toBe(403);
    expect(res.text).toMatch(/submitted by its traveler/);
    expect(await trip(id)).toMatchObject({ status: 'draft', owner_id: spender.id });
  });

  it('refuses a trip that an administrator creates already Submitted for somebody else', async () => {
    const name = 'Rights trip created submitted';
    const body = { name, destination: 'Beijing', start_date: '2026-12-01', end_date: '2026-12-04', estimated_amount: 800, owner_id: spender.id };
    const res = await call(admin, 'POST', '/data/hr_expense_request', { ...body, status: 'submitted' });
    expect(res.status, res.text).toBe(403);
    expect(res.text).toMatch(/submitted by its traveler/);
    expect(await verify.rows('hr_expense_request', { name })).toHaveLength(0);
    const draft = await call(admin, 'POST', '/data/hr_expense_request', body);
    expect(draft.status, 'anti-phantom: as a draft the same trip is created').toBe(201);
    expect((await verify.rows('hr_expense_request', { name }))[0]).toMatchObject({ status: 'draft', owner_id: spender.id });
  });
});

describe('an approver reads, and does not change', () => {
  it('opens the report and its expenses, and writes nothing on them, while it waits and after', async () => {
    const line = await spend(spender, 100);
    const id = await send(spender, [line]);
    await verify.seed('sys_attachment', [{ parent_object: 'hr_expense', parent_id: line, file_name: 'r.pdf', file_id: `rights-${line}`, uploaded_by: spender.id }]);
    const [receipt] = await verify.rows('sys_attachment', { parent_id: line });
    const tries = async (): Promise<void> => {
      expect((await call(manager, 'GET', `/data/hr_expense_report/${id}`)).status).toBe(200);
      expect((await call(manager, 'GET', `/data/hr_expense/${line}`)).status).toBe(200);
      expect((await call(manager, 'PATCH', `/data/hr_expense_report/${id}`, { description: 'X' })).status).toBe(403);
      expect((await call(manager, 'PATCH', `/data/hr_expense/${line}`, { amount: 60 })).status).toBeGreaterThanOrEqual(400);
      expect((await call(manager, 'DELETE', `/data/sys_attachment/${receipt!.id}`)).status).toBe(403);
    };
    await tries();
    expect(await decide(manager, id, 'approve')).toBe(200);
    await tries();
    expect((await expense(line)).amount).toBe(100);
    expect(await verify.rows('sys_attachment', { parent_id: line })).toHaveLength(1);
  });

  it('no longer opens a recalled report or its expenses; sent again, it is approved as the spender wrote it', async () => {
    const line = await spend(spender, 100);
    const id = await send(spender, [line]);
    expect((await report(id)).approver).toBe(manager.id);
    expect(await decide(spender, id, 'recall')).toBe(200);
    expect((await report(id)).approver ?? null).toBeNull();
    expect((await call(manager, 'GET', `/data/hr_expense_report/${id}`)).status).toBe(404);
    expect((await call(manager, 'PATCH', `/data/hr_expense/${line}`, { amount: 60 })).status).toBe(404);
    expect((await resubmit(spender, id)).status).toBe(200);
    expect((await report(id)).approver, 'named again').toBe(manager.id);
    expect((await call(manager, 'GET', `/data/hr_expense/${line}`)).status).toBe(200);
    expect(await decide(manager, id, 'approve')).toBe(200);
    expect(await report(id)).toMatchObject({ status: 'approved', total_amount: 100 });
  });

  it('does not open the expenses of a recalled report that was deleted', async () => {
    const line = await spend(spender, 100);
    const id = await send(spender, [line]);
    expect(await decide(spender, id, 'recall')).toBe(200);
    expect((await call(spender, 'DELETE', `/data/hr_expense_report/${id}`)).status).toBe(200);
    expect((await call(manager, 'GET', `/data/hr_expense/${line}`)).status).toBe(404);
  });

  it('does not open a report sent again after the spender left them', async () => {
    const line = await spend(spender, 100);
    const id = await send(spender, [line]);
    expect(await decide(spender, id, 'recall')).toBe(200);
    await setManager(spender, null);
    expect((await resubmit(spender, id)).status).toBe(200);
    expect((await call(manager, 'GET', `/data/hr_expense_report/${id}`)).status).toBe(404);
    expect((await call(manager, 'GET', `/data/hr_expense/${line}`)).status).toBe(404);
    await setManager(spender, manager);
  });

  it('reads an approved trip and cannot cancel it; does not open a recalled one', async () => {
    const id = await fileTrip(spender);
    const submit = (): Promise<{ status: number }> => call(spender, 'PATCH', `/data/hr_expense_request/${id}`, { status: 'submitted' });
    expect((await submit()).status).toBe(200);
    expect(await decide(spender, id, 'recall')).toBe(200);
    expect((await call(manager, 'GET', `/data/hr_expense_request/${id}`)).status).toBe(404);
    expect((await submit()).status).toBe(200);
    expect(await decide(manager, id, 'approve')).toBe(200);
    expect((await call(manager, 'GET', `/data/hr_expense_request/${id}`)).status).toBe(200);
    expect((await call(manager, 'PATCH', `/data/hr_expense_request/${id}`, { status: 'cancelled' })).status).toBe(403);
    expect((await trip(id)).status).toBe('approved');
  });
});

describe('a rejected record that goes back to Draft has no approver', () => {
  it('a report: the approver who rejected it no longer opens it or its expenses', async () => {
    await setManager(spender, manager);
    const line = await spend(spender, 100);
    const id = await send(spender, [line]);
    expect(await decide(manager, id, 'reject')).toBe(200);
    expect(await report(id), 'anti-phantom: still theirs to read').toMatchObject({ status: 'rejected', approver: manager.id });
    expect((await call(spender, 'PATCH', `/data/hr_expense_report/${id}`, { status: 'draft' })).status).toBe(200);
    const row = await report(id);
    expect([row.status, row.approver ?? null, (await expense(line)).approver ?? null]).toEqual(['draft', null, null]);
    expect((await call(manager, 'GET', `/data/hr_expense_report/${id}`)).status).toBe(404);
    expect((await call(manager, 'GET', `/data/hr_expense/${line}`)).status).toBe(404);
  });

  it('a trip: the approver who rejected it no longer opens it', async () => {
    await setManager(spender, manager);
    const id = await fileTrip(spender);
    const move = async (status: string): Promise<number> => (await call(spender, 'PATCH', `/data/hr_expense_request/${id}`, { status })).status;
    expect(await move('submitted')).toBe(200);
    expect(await decide(manager, id, 'reject')).toBe(200);
    expect(await trip(id), 'anti-phantom: still theirs to read').toMatchObject({ status: 'rejected', approver: manager.id });
    expect(await move('draft')).toBe(200);
    const row = await trip(id);
    expect([row.status, row.approver ?? null]).toEqual(['draft', null]);
    expect((await call(manager, 'GET', `/data/hr_expense_request/${id}`)).status).toBe(404);
  });
});

describe('the payment fields come from Mark as Paid only', () => {
  it('drops what a person writes into them on a draft', async () => {
    const id = await send(spender, [await spend(spender, 70)]);
    expect(await decide(spender, id, 'recall')).toBe(200);
    await call(spender, 'PATCH', `/data/hr_expense_report/${id}`, { payment_date: '2026-10-01', payment_reference: 'X' });
    const row = await report(id);
    expect([row.payment_date ?? null, row.payment_reference ?? null]).toEqual([null, null]);
  });

  it('lets the expense accountant mark an approved report paid', async () => {
    const id = await send(spender, [await spend(spender, 70)]);
    expect(await decide(manager, id, 'approve')).toBe(200);
    await payAs(accountant, id);
    expect(await report(id)).toMatchObject({ status: 'paid', payment_date: '2026-11-20', payment_reference: 'TRF-1' });
  });
});
