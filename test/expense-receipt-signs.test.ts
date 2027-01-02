// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { beforeAll, describe, expect, it } from 'vitest';
import type { VerifyStack } from '@objectstack/verify';
import stack, { type AnyRec } from './helpers/composed-stack';
import { conditionHolds, hothrStack, signUpPerson, systemUpdate, type Person } from './helpers/verify-stack';

/**
 * Two signs on an expense that never stop anything (#58): it has no receipt, and its receipt number is on
 * another expense. The employee learns nothing of the other expense but that.
 */
let verify: VerifyStack;
let ann: Person;
let bob: Person;
let manager: Person;
let finance: Person;
let k = 0;

beforeAll(async () => {
  verify = await hothrStack();
  finance = await signUpPerson(verify, 'finance@expense-signs.test', { name: 'Finance One', positions: ['hr_finance_manager'] });
  manager = await signUpPerson(verify, 'manager@expense-signs.test', { name: 'Mia Boss', positions: ['hr_employee'] });
  ann = await signUpPerson(verify, 'ann@expense-signs.test', { name: 'Ann Meyer', positions: ['hr_employee'] });
  bob = await signUpPerson(verify, 'bob@expense-signs.test', { name: 'Bob Tan', positions: ['hr_employee'] });
  for (const { id } of [ann, bob]) await systemUpdate(verify, 'sys_user', { id, manager_id: manager.id });
}, 180_000);

const call = async (as: Person, method: string, path: string, body?: AnyRec): Promise<AnyRec> => {
  const res = await verify.apiAs(as.token, method, path, body);
  const answer = (await res.json()) as AnyRec;
  expect(res.status, `${method} ${path}: ${JSON.stringify(answer)}`).toBeLessThan(300);
  return answer;
};
const spend = async (as: Person, receipt_number?: string): Promise<string> =>
  ((await verify.hooks.run('hr_expense', 'insert', { name: `Signs ${++k}`, expense_date: '2026-12-01', category: 'travel', amount: 40, receipt_number }, { as: as.token })) as AnyRec).id;
/** What a person reads of an expense: [No Receipt, Number Reused]. */
const signs = async (as: Person, id: string): Promise<[boolean, boolean]> => {
  const { record } = await call(as, 'GET', `/data/hr_expense/${id}`);
  return [record.no_receipt, record.receipt_number_repeated];
};
const attach = async (as: Person, id: string): Promise<string> =>
  (await verify.seed('sys_attachment', [{ parent_object: 'hr_expense', parent_id: id, file_name: 'r.pdf', file_id: `signs-${++k}`, uploaded_by: as.id }]) as AnyRec[])[0]!.id;
const submit = (as: Person, ...ids: string[]): Promise<AnyRec> =>
  verify.actions.run('hr_expense', 'submit_for_reimbursement', { as: as.token, ...(ids.length === 1 ? { recordId: ids[0] } : { params: { _selectedIds: ids } }) }) as Promise<AnyRec>;
/** No Receipt follows an attachment a moment after it is saved. */
const followed = <T>(read: () => Promise<T>) => expect.poll(read, { timeout: 5_000 });
/** Long enough for a sign that should not move to have moved. */
const settled = () => new Promise((done) => setTimeout(done, 300));
/** What the report carries: [Without Receipt, Number Reused]. */
const counts = async (id: string): Promise<[number, number]> => {
  const [report] = await verify.rows('hr_expense_report', { id });
  return [report!.expenses_without_receipt, report!.expenses_with_repeated_number];
};
const number = () => `INV-${++k}`;

describe('No Receipt', () => {
  it('goes with the first receipt and returns when the last one is removed', async () => {
    const id = await spend(ann);
    const missing = async () => (await signs(ann, id))[0];
    expect(await missing()).toBe(true);
    const [first, second] = [await attach(ann, id), await attach(ann, id)];
    await followed(missing).toBe(false);
    await call(ann, 'DELETE', `/data/sys_attachment/${first}`);
    await settled();
    expect(await missing(), 'one is left').toBe(false);
    await call(ann, 'DELETE', `/data/sys_attachment/${second}`);
    await followed(missing).toBe(true);
  });

  it('a file on another record with the same id is no receipt', async () => {
    const id = await spend(ann);
    await verify.seed('sys_attachment', [{ parent_object: 'hr_expense_request', parent_id: id, file_name: 'x.pdf', file_id: `signs-${++k}`, uploaded_by: ann.id }]);
    await settled();
    expect((await signs(ann, id))[0]).toBe(true);
  });

  it('is counted on the report while it waits, and once it is approved', async () => {
    const [bare, other] = [await spend(ann), await spend(ann)];
    await attach(ann, other);
    const { id } = await submit(ann, bare, other);
    expect(await counts(id)).toEqual([1, 0]);
    const receipt = await attach(ann, bare);
    await followed(() => counts(id)).toEqual([0, 0]);
    const [request] = await verify.rows('sys_approval_request', { record_id: id, status: 'pending' });
    await call(manager, 'POST', `/approvals/requests/${request!.id}/approve`, { comment: 'ok' });
    await call(ann, 'DELETE', `/data/sys_attachment/${receipt}`);
    await followed(() => counts(id)).toEqual([1, 0]);
    expect((await verify.rows('hr_expense_report', { id }))[0]!.status).toBe('approved');
  });

  it('of an expense from before the count: its attachments are counted when it is changed, and when it is sent', async () => {
    const older = async (receipts: number): Promise<string> => {
      const id = await spend(ann);
      for (let i = 0; i < receipts; i += 1) await attach(ann, id);
      await settled();
      await systemUpdate(verify, 'hr_expense', { id, receipt_count: null, no_receipt: true });
      await settled();
      expect((await verify.rows('hr_expense', { id }))[0]).toMatchObject({ receipt_count: null, no_receipt: true });
      return id;
    };
    for (const [receipts, missing] of [[1, false], [0, true]] as const) {
      const changed = await older(receipts);
      await call(ann, 'PATCH', `/data/hr_expense/${changed}`, { amount: 41 });
      expect((await signs(ann, changed))[0], `changed, ${receipts}`).toBe(missing);
      expect(await counts((await submit(ann, await older(receipts))).id), `sent, ${receipts}`).toEqual([missing ? 1 : 0, 0]);
    }
  });

  it('is not the employee\'s to set', async () => {
    const id = await spend(ann);
    await call(ann, 'PATCH', `/data/hr_expense/${id}`, { no_receipt: false, receipt_count: 3 });
    expect((await signs(ann, id))[0]).toBe(true);
  });
});

describe('Number Reused', () => {
  it.each([['the same', 'AB-1', 'AB-1'], ['other case', 'ab-2x', 'AB-2X'], ['spaces', ' AB 3 4', 'AB3\u30004 ']])('%s: the second expense is marked, whoever filed the first', async (_, one, two) => {
    for (const second of [ann, bob]) {
      const n = `/${++k}`;
      await spend(ann, one + n);
      expect((await signs(second, await spend(second, two + n)))[1]).toBe(true);
    }
  });

  it('an empty number, or spaces only, is never a repeat', async () => {
    for (const empty of [undefined, undefined, '', '', '   ', '  ']) expect((await signs(ann, await spend(ann, empty)))[1]).toBe(false);
  });

  it('a number that only begins the same is another number', async () => {
    const n = number();
    await spend(ann, n);
    expect((await signs(ann, await spend(ann, `${n}-2`)))[1]).toBe(false);
  });

  it('another organization\'s number is not a repeat', async () => {
    const n = number();
    const [theirs] = (await verify.seed('hr_expense', [{ name: 'Elsewhere', expense_date: '2026-12-01', category: 'travel', amount: 40, paid_by: 'employee', receipt_number: n, organization_id: 'org-elsewhere' }])) as AnyRec[];
    expect((await verify.rows('hr_expense', { id: theirs!.id }))[0]).toMatchObject({ receipt_key: n, organization_id: 'org-elsewhere' });
    expect((await signs(ann, await spend(ann, n)))[1]).toBe(false);
  });

  it('follows the number when the employee corrects it, and is not theirs to set', async () => {
    const n = number();
    await spend(bob, n);
    const id = await spend(ann, n);
    await call(ann, 'PATCH', `/data/hr_expense/${id}`, { receipt_number_repeated: false, receipt_key: 'X' });
    expect((await signs(ann, id))[1]).toBe(true);
    await call(ann, 'PATCH', `/data/hr_expense/${id}`, { receipt_number: number() });
    expect((await signs(ann, id))[1]).toBe(false);
    await call(ann, 'PATCH', `/data/hr_expense/${id}`, { receipt_number: n });
    expect((await signs(ann, id))[1]).toBe(true);
    await call(ann, 'PATCH', `/data/hr_expense/${id}`, { receipt_number: null });
    expect((await signs(ann, id))[1]).toBe(false);
  });

  it('is judged again when the expense is sent: the earlier one is marked too, and a repeat that is gone is not', async () => {
    const n = number();
    const [first, second] = [await spend(ann, n), await spend(bob, n)];
    expect((await signs(ann, first))[1], 'until it is sent').toBe(false);
    expect(await counts((await submit(ann, first)).id)).toEqual([1, 1]);
    expect(await counts((await submit(bob, second)).id)).toEqual([1, 1]);

    const m = number();
    const gone = await spend(bob, m);
    const left = await spend(ann, m);
    await call(bob, 'DELETE', `/data/hr_expense/${gone}`);
    expect(await counts((await submit(ann, left)).id)).toEqual([1, 0]);
  });

  it('⛔ nothing on the first person\'s expense, nor in its history, names the second or moves', async () => {
    const n = number();
    const first = await spend(ann, n);
    const before = (await verify.rows('hr_expense', { id: first }))[0];
    const second = await spend(bob, n);
    await call(bob, 'PATCH', `/data/hr_expense/${second}`, { receipt_number: number() });
    await call(bob, 'PATCH', `/data/hr_expense/${second}`, { receipt_number: n });
    await call(bob, 'DELETE', `/data/hr_expense/${second}`);
    expect((await verify.rows('hr_expense', { id: first }))[0]).toEqual(before);
    for (const log of ['sys_activity', 'sys_audit_log']) {
      const about = JSON.stringify(await verify.rows(log, { object_name: 'hr_expense', record_id: first }));
      expect(about).toContain(ann.id);
      expect(about, log).not.toContain(bob.id);
    }
  });

  it('⛔ the second person learns that the number was used, and nothing of the expense that has it', async () => {
    const n = number();
    const first = await spend(ann, n);
    const second = await spend(bob, n);
    const sent = await submit(bob, second);
    const read = JSON.stringify([
      sent,
      await call(bob, 'GET', `/data/hr_expense/${second}`),
      await call(bob, 'GET', `/data/hr_expense_report/${sent.id}`),
      await call(bob, 'GET', `/data/hr_expense?search=${n}`),
      await verify.rows('sys_activity', { object_name: 'hr_expense', record_id: second }),
    ]);
    expect(read).not.toContain(first);
    expect(read).not.toContain(ann.id);
    expect((await verify.apiAs(bob.token, 'GET', `/data/hr_expense/${first}`)).status).toBe(404);
  });

  it('finance finds both by the number without its spaces', async () => {
    const n = ++k;
    const ids = [await spend(ann, `fp 77 ${n}`), await spend(bob, `FP77${n}`)];
    const found = (await call(finance, 'GET', `/data/hr_expense?search=fp77${n}`)).records as AnyRec[];
    expect(found.map((r) => r.id).sort()).toEqual(ids.sort());
  });
});

describe('the employee is told on submitting, and the approver on deciding', () => {
  it('the answer names each sign, and nothing when there is none', async () => {
    const n = number();
    await spend(bob, n);
    const clean = await spend(ann, number());
    await attach(ann, clean);
    const repeated = await spend(ann, n);
    await attach(ann, repeated);
    const answer = await submit(ann, clean);
    expect(answer).toMatchObject({ no_receipt: 0, repeated: 0 });
    expect(answer.outcome).toBeUndefined();
    expect(await submit(ann, repeated)).toMatchObject({ outcome: 'number_repeated', no_receipt: 0, repeated: 1 });
    expect(await submit(ann, await spend(ann))).toMatchObject({ outcome: 'no_receipt', no_receipt: 1, repeated: 0 });
    expect(await submit(ann, await spend(ann, n), await spend(ann))).toMatchObject({ outcome: 'both_signs', no_receipt: 2, repeated: 1 });
  });

  it('the approval takes both numbers with its copy of the report', async () => {
    const n = number();
    await spend(bob, n);
    const { id } = await submit(ann, await spend(ann, n), await spend(ann));
    const [request] = await verify.rows('sys_approval_request', { record_id: id, status: 'pending' });
    expect(JSON.parse(request!.payload_json)).toMatchObject({ expenses_without_receipt: 2, expenses_with_repeated_number: 1 });
  });

  it('both submits say it as a warning, and the dialog of the trip shows it first', () => {
    const actions = ((stack as AnyRec).actions as AnyRec[]).filter((a) => ['submit_for_reimbursement', 'submit_trip_for_reimbursement'].includes(a.name));
    expect(actions).toHaveLength(2);
    for (const { outcomeMessages, outcomeSeverity } of actions) {
      const signs = { both_signs: 'warning', no_receipt: 'warning', number_repeated: 'warning' };
      const several = { several: 'success', several_both_signs: 'warning', several_no_receipt: 'warning', several_number_repeated: 'warning' };
      expect(outcomeSeverity).toEqual({ ...signs, ...several });
      expect(Object.keys(outcomeMessages).sort()).toEqual(Object.keys({ ...signs, ...several }).sort());
      for (const name of Object.keys(several)) expect(JSON.stringify(outcomeMessages[name]), name).toContain('{{ result.count }}');
    }
    const { notices } = actions.find((a) => a.name === 'submit_trip_for_reimbursement')!;
    const shown = (record: AnyRec): string[] => Object.keys(notices).filter((name) => conditionHolds(verify, notices[name].visible, { record }));
    expect(shown({ no_receipt: true, receipt_number_repeated: false })).toEqual(['no_receipt']);
    expect(shown({ no_receipt: false, receipt_number_repeated: true })).toEqual(['number_repeated']);
    expect(shown({}), 'a selection has no record').toEqual([]);
  });

  it('My Expenses and the list on the report have both columns', () => {
    const SIGNS = ['no_receipt', 'receipt_number_repeated'];
    const mine = ((stack as AnyRec).views as AnyRec[]).map((v) => v.listViews?.my_expenses).find(Boolean);
    expect(mine.columns).toEqual(expect.arrayContaining(SIGNS));
    const report = ((stack as AnyRec).objects as AnyRec[]).find((o) => o.name === 'hr_expense_report')!;
    expect(report.relatedLists.find((l: AnyRec) => l.list === 'hr_expense').columns).toEqual(expect.arrayContaining(SIGNS));
  });
});
