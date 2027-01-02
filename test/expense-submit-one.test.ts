// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { describe, it, expect, beforeAll } from 'vitest';
import type { VerifyStack } from '@objectstack/verify';
import stack, { localePacks, type AnyRec } from './helpers/composed-stack';
import { conditionHolds, hothrStack, signUpPerson, systemUpdate, type Person } from './helpers/verify-stack';

/**
 * One expense is submitted from its row, a report says whose it is, and an empty
 * list says how to begin (#55). The list draws a row's actions on one ticked row,
 * on a right click and under ⋯ on a phone; the browser walk is in the pull request.
 */
let verify: VerifyStack;
let ann: Person;
let bob: Person;
let finance: Person;
let k = 0;

const SUBMITS = ['submit_for_reimbursement', 'submit_trip_for_reimbursement'];
const actions = (stack as AnyRec).actions as AnyRec[];
const views = (stack as AnyRec).views as AnyRec[];

beforeAll(async () => {
  verify = await hothrStack();
  finance = await signUpPerson(verify, 'finance@expense-submit-one.test', { name: 'Finance One', positions: ['hr_finance_manager'] });
  // No manager: both reports wait for the one Finance Manager.
  ann = await signUpPerson(verify, 'ann@expense-submit-one.test', { name: 'Ann Meyer', positions: ['hr_employee'] });
  bob = await signUpPerson(verify, 'bob@expense-submit-one.test', { name: 'Bob Tan', positions: ['hr_employee'] });
}, 180_000);

const call = async (as: Person, method: string, path: string, body?: AnyRec): Promise<AnyRec> => {
  const res = await verify.apiAs(as.token, method, path, body);
  const answer = (await res.json()) as AnyRec;
  expect(res.status, `${method} ${path}: ${JSON.stringify(answer)}`).toBeLessThan(300);
  return answer;
};
/** A one-click submit of one expense per day given; the report it made. */
const submit = async (as: Person, ...days: string[]): Promise<AnyRec> => {
  const ids: string[] = [];
  for (const expense_date of days) {
    ids.push(((await verify.hooks.run('hr_expense', 'insert', { name: `One ${++k}`, expense_date, category: 'travel', amount: 40 }, { as: as.token })) as AnyRec).id);
  }
  const made = (await verify.actions.run('hr_expense', 'submit_for_reimbursement', {
    as: as.token, ...(ids.length === 1 ? { recordId: ids[0] } : { params: { _selectedIds: ids } }),
  })) as AnyRec;
  return report(made.id);
};
const report = async (id: string): Promise<AnyRec> => (await verify.rows('hr_expense_report', { id }))[0]!;
/** A name as an identity provider may leave it, past the checks of sign-up. */
const named = async (name: string): Promise<Person> => {
  const email = `named${++k}@expense-submit-one.test`;
  const person = await signUpPerson(verify, email, { name: 'Somebody', positions: ['hr_employee'] });
  const engine = verify.kernel.getService<AnyRec>('objectql');
  await engine.getDriverForObject('sys_user').update('sys_user', person.id, { name });
  expect((await verify.rows('sys_user', { id: person.id }))[0]!.name).toBe(name);
  return person;
};

describe('one expense is submitted from its row', () => {
  it.each(SUBMITS)('%s is on the record page and on the row, and asks no second question', (name) => {
    const action = actions.find((a) => a.name === name)!;
    expect(action.locations).toEqual(['record']);
    expect(action.confirmText).toBeUndefined();
  });

  it.each(SUBMITS)('%s is offered on one\'s own expense on no report, and on no other', (name) => {
    const { visible } = actions.find((a) => a.name === name)!;
    // The flow engine has no `current_user`, which the Console fills in: the reader is a variable here.
    const offered = (record: AnyRec): boolean => conditionHolds(verify, String(visible.source).replaceAll('current_user', 'vars.reader'), { reader: { id: 'me' }, record });
    const mine = { owner_id: 'me', hr_expense_report: null, status: 'draft' };
    expect(offered(mine)).toBe(true);
    expect(offered({ ...mine, status: 'approved' }), 'approved').toBe(false);
    for (const status of ['draft', 'submitted', 'approved']) expect(offered({ ...mine, status, hr_expense_report: 'r1' }), `${status}, on a report`).toBe(false);
    expect(offered({ ...mine, owner_id: 'somebody' }), 'of somebody else').toBe(false);
  });
});

describe('a report\'s title says whose it is, and which', () => {
  it('two reports of one person on one day differ by their number, which is that of each report', async () => {
    const reports = [await submit(ann, '2026-12-30'), await submit(ann, '2026-12-30')];
    for (const r of reports) {
      expect(r.report_number).toMatch(/^ER-\d{4,}$/);
      expect(r.name).toBe(`Ann Meyer · ${r.report_number} · 2026-12-30`);
    }
    expect(reports[0]!.name).not.toBe(reports[1]!.name);
  });

  it('two people\'s reports of one day differ, in the approval and in the notice to the Finance Manager', async () => {
    const reports = [await submit(ann, '2026-12-31'), await submit(bob, '2026-12-31')];
    expect(reports.map((r) => r.name)).toEqual([`Ann Meyer · ${reports[0]!.report_number} · 2026-12-31`, `Bob Tan · ${reports[1]!.report_number} · 2026-12-31`]);
    const about = async (r: AnyRec): Promise<string> => {
      const [request] = await verify.rows('sys_approval_request', { record_id: r.id, status: 'pending' });
      const inbox = await verify.rows('sys_inbox_message', { user_id: finance.id });
      const notice = inbox.filter((m) => JSON.stringify(m).includes(r.name));
      expect(notice, `one notice names ${r.name}`).toHaveLength(1);
      return String((typeof request!.payload_json === 'string' ? JSON.parse(request!.payload_json) : request!.payload ?? {}).name);
    };
    for (const r of reports) await expect.poll(() => about(r)).toBe(r.name);
  });

  it('a report of a trip carries the name and the dates as well', async () => {
    const trip = (await verify.hooks.run('hr_expense_request', 'insert', {
      name: 'Trade fair', destination: 'Beijing', start_date: '2026-12-01', end_date: '2026-12-03', estimated_amount: 500, status: 'submitted',
    }, { as: ann.token })) as AnyRec;
    const [request] = await verify.rows('sys_approval_request', { record_id: trip.id, status: 'pending' });
    await call(finance, 'POST', `/approvals/requests/${request!.id}/approve`, { comment: 'ok' });
    const ids: string[] = [];
    for (const expense_date of ['2026-12-03', '2026-12-01']) {
      ids.push(((await verify.hooks.run('hr_expense', 'insert', { name: `Trip ${++k}`, expense_date, category: 'travel', amount: 40 }, { as: ann.token })) as AnyRec).id);
    }
    const made = (await verify.actions.run('hr_expense', 'submit_trip_for_reimbursement', {
      as: ann.token, params: { _selectedIds: ids, hr_expense_request: trip.id },
    })) as AnyRec;
    const stored = await report(made.id);
    expect(stored).toMatchObject({ name: `Ann Meyer · ${stored.report_number} · 2026-12-01 – 2026-12-03`, hr_expense_request: trip.id });
  });

  it('finance finds a report by the submitter\'s name', async () => {
    const mine = await submit(ann, '2026-12-28', '2026-12-30', '2026-12-29');
    expect(mine.name).toBe(`Ann Meyer · ${mine.report_number} · 2026-12-28 – 2026-12-30`);
    const found = (await call(finance, 'GET', '/data/hr_expense_report?search=Meyer&limit=50')).records as AnyRec[];
    expect(found.map((r) => r.id)).toContain(mine.id);
    expect(found.every((r) => r.owner_id === ann.id || r.owner_id?.id === ann.id), 'and nobody else\'s').toBe(true);
  });

  it('the title stays when the person is renamed, and a title typed by hand stays when the report is sent again', async () => {
    const person = await signUpPerson(verify, 'renamed@expense-submit-one.test', { name: 'Old Name', positions: ['hr_employee'] });
    const { id, report_number } = await submit(person, '2026-12-05');
    await systemUpdate(verify, 'sys_user', { id: person.id, name: 'New Name' });
    const [request] = await verify.rows('sys_approval_request', { record_id: id, status: 'pending' });
    await call(person, 'POST', `/approvals/requests/${request!.id}/recall`, { comment: 'Recalled in test.' });
    expect(await report(id)).toMatchObject({ name: `Old Name · ${report_number} · 2026-12-05`, status: 'draft' });
    await call(person, 'PATCH', `/data/hr_expense_report/${id}`, { name: 'Trade fair' });
    await call(person, 'PATCH', `/data/hr_expense_report/${id}`, { status: 'submitted' });
    expect(await report(id)).toMatchObject({ name: 'Trade fair', status: 'submitted' });
    const next = await submit(person, '2026-12-05');
    expect(next.name, 'the next report').toBe(`New Name · ${next.report_number} · 2026-12-05`);
  });

  it('a very long name is shortened, and the number and the dates are not; a name of several lines reads on one', async () => {
    const long = `${'Ana María '.repeat(20)}de la Cruz`;
    const { name, report_number } = await submit(await named(long), '2026-12-01', '2026-12-04');
    expect(name).toBe(`${'Ana María '.repeat(8).trim().slice(0, 79)}… · ${report_number} · 2026-12-01 – 2026-12-04`);
    const lines = await submit(await named(' Ann \n  Meyer '), '2026-12-01');
    expect(lines.name).toBe(`Ann Meyer · ${lines.report_number} · 2026-12-01`);
    // Each of these is one letter in two halves, and no letter is cut in half.
    const wide = await submit(await named('𠮷'.repeat(90)), '2026-12-01');
    expect(wide.name).toBe(`${'𠮷'.repeat(79)}… · ${wide.report_number} · 2026-12-01`);
  });

  it('somebody without a name goes by their email address', async () => {
    for (const name of ['', '   ']) {
      const person = await named(name);
      const email = (await verify.rows('sys_user', { id: person.id }))[0]!.email as string;
      const made = await submit(person, '2026-12-01');
      expect(made.name).toBe(`${email} · ${made.report_number} · 2026-12-01`);
    }
  });
});

describe('the lists', () => {
  const list = (name: string): AnyRec => views.flatMap((v) => [v.list, ...Object.values((v.listViews ?? {}) as AnyRec)]).find((v: AnyRec) => v.name === name)!;
  /** What each empty list tells a new employee to choose: the words of the button, in the reader's language. */
  const NEXT: [string, string, string, string[]][] = [
    ['hr_expense', 'my_expenses', 'hr_expense', ['submit_for_reimbursement']],
    ['hr_expense_report', 'my_expense_reports', 'hr_expense', ['submit_for_reimbursement']],
    ['hr_expense_request', 'my_travel_requests', 'hr_expense_request', ['submit_expense_request']],
  ];

  it.each(NEXT)('%s: %s names the next step when it is empty, in every language', (object, view, from, buttons) => {
    expect(localePacks.map(([locale]) => locale).sort()).toEqual(['en', 'es-ES', 'ja-JP', 'zh-CN']);
    for (const [locale, pack] of localePacks) {
      const { title, message } = pack.objects[object]._views[view].emptyState;
      expect(title, locale).toBeTruthy();
      for (const button of buttons) expect(message, locale).toContain(pack.objects[from]._actions[button].label);
      if (locale === 'en') expect(list(view).emptyState).toEqual({ title, message });
    }
  });

  it('each view of expenses, reports and travel requests offers its export as Excel and CSV', () => {
    const offered = views.flatMap((v) => [v.list, ...Object.values((v.listViews ?? {}) as AnyRec)])
      .filter((v: AnyRec) => ['hr_expense', 'hr_expense_report', 'hr_expense_request'].includes(v.data.object))
      .map((v: AnyRec) => [v.name, v.exportOptions?.formats]);
    expect(offered).toHaveLength(9);
    for (const [name, formats] of offered) expect(formats, name).toEqual(['xlsx', 'csv']);
  });
});
