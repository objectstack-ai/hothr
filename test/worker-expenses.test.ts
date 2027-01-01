// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import { beforeAll, describe, expect, it } from 'vitest';
import type { VerifyStack } from '@objectstack/verify';
import { hothrStack, signUpPerson, systemUpdate, type Person } from './helpers/verify-stack';

/**
 * ═══ Expenses for a worker without an account (docs/phases/03/design.md) ═══
 *
 * Driven through REST as each person: who files, what one submit makes, who
 * decides, and what is left when the filer changes or the worker gets an account.
 */
type Rec = Record<string, any>;
interface Answer { status: number; body: Rec }

const EMPLOYEE = '/data/hr_employee';
const EXPENSE = '/data/hr_expense';
const REPORT = '/data/hr_expense_report';
const LARGE = 2300;

let verify: VerifyStack;
let admin: string;
let n = 0;
let hr: Person;
let finance: Person;
let finance2: Person;
let accountant: Person;
let boss: Person;
let mark: Person; // files for most workers; the boss is their manager
let nina: Person; // manager of most workers
let li: Person;
let outsider: Person; // no employee record

const call = async (who: Person | string, method: string, path: string, body?: Rec): Promise<Answer> => {
  const res = await verify.apiAs(typeof who === 'string' ? who : who.token, method, path, body);
  return { status: res.status, body: (await res.json().catch(() => ({}))) as Rec };
};
const settle = (): Promise<void> => new Promise((r) => setTimeout(r, 300));
const stored = async (object: string, id: string): Promise<Rec> => (await verify.rows(object, { id }))[0]!;
const employee = async (doc: Rec = {}, as: Person | string = hr): Promise<Answer> => {
  n += 1;
  return call(as, 'POST', EMPLOYEE, { employee_number: `W${n}`, name: `Worker ${n}`, hire_date: '2025-01-06', ...doc });
};
const worker = async (doc: Rec = {}): Promise<string> => {
  const { status, body } = await employee({ manager: nina.id, expense_filer: mark.id, ...doc });
  expect(status, JSON.stringify(body)).toBe(201);
  return String(body.id);
};
const edit = (id: string, doc: Rec, as: Person = hr): Promise<Answer> => call(as, 'PATCH', `${EMPLOYEE}/${id}`, doc);
const enter = (as: Person, doc: Rec = {}): Promise<Answer> => {
  n += 1;
  return call(as, 'POST', EXPENSE, { name: `Expense ${n}`, expense_date: '2026-11-02', category: 'other', amount: 20, ...doc });
};
const expense = async (as: Person, doc: Rec = {}): Promise<string> => {
  const { status, body } = await enter(as, doc);
  expect(status, JSON.stringify(body)).toBe(201);
  return String(body.id);
};
const submit = (as: Person, ids: string[], action = 'submit_for_reimbursement', params: Rec = {}): Promise<Answer> =>
  call(as, 'POST', `/actions/hr_expense/${action}`, { params: { _selectedIds: ids, ...params } });
const reportOf = async (id: string): Promise<string> => String((await stored('hr_expense', id)).hr_expense_report ?? '');
/** Files one expense of Mark for a worker and sends it. Answers the report. */
const filed = async (filed_for: string | undefined, doc: Rec = {}, as: Person = mark): Promise<string> => {
  const id = await expense(as, { ...(filed_for ? { filed_for } : {}), ...doc });
  const sent = await submit(as, [id]);
  expect(sent.status, JSON.stringify(sent.body)).toBe(200);
  await settle();
  return reportOf(id);
};
const waiting = async (record: string): Promise<{ id: string; step: string; asked: string[] } | undefined> => {
  const [request] = await verify.rows('sys_approval_request', { record_id: record, status: 'pending' });
  if (!request) return undefined;
  return { id: String(request.id), step: String(request.current_step ?? request.node_id), asked: String(request.pending_approvers ?? '').replace(/[[\]" ]/g, '').split(',').filter(Boolean).sort() };
};
const decide = async (as: Person | string, record: string, action = 'approve', body: Rec = {}): Promise<number> => {
  const { status } = await call(as, 'POST', `/approvals/requests/${(await waiting(record))!.id}/${action}`, { comment: action, ...body });
  await settle();
  return status;
};
const ids = (...people: Person[]): string[] => people.map((p) => p.id).sort();

beforeAll(async () => {
  verify = await hothrStack();
  admin = await verify.signIn();
  const person = (name: string, ...positions: string[]): Promise<Person> =>
    signUpPerson(verify, `${name}@worker-expenses.test`, { name, positions: ['hr_employee', ...positions] });
  hr = await person('hr', 'hr_specialist');
  finance = await person('finance', 'hr_finance_manager');
  finance2 = await person('finance2', 'hr_finance_manager');
  accountant = await person('accountant', 'hr_expense_accountant');
  boss = await person('boss');
  mark = await person('mark');
  nina = await person('nina');
  li = await person('li');
  outsider = await person('outsider');
  for (const p of [mark, nina, li]) await systemUpdate(verify, 'sys_user', { id: p.id, manager_id: boss.id });
  for (const p of [mark, nina, li, finance]) expect((await employee({ user: p.id })).status).toBe(201);
}, 120_000);

describe('who files', () => {
  it('only for a record without an account, somebody with a record of their own, and nobody in HR', async () => {
    const refusals = async (doc: Rec, as: Person | string = hr): Promise<[number, string]> => {
      const { status, body } = await employee(doc, as);
      return [status, String(body.error ?? body.message ?? '')];
    };
    expect(await refusals({ expense_filer: hr.id })).toEqual([403, expect.stringContaining('HR position')]);
    expect(await refusals({ expense_filer: hr.id }, admin), 'nor by an administrator').toEqual([403, expect.stringContaining('HR position')]);
    expect(await refusals({ expense_filer: outsider.id })).toEqual([409, expect.stringContaining('employee record of their own')]);
    expect(await refusals({ user: outsider.id, expense_filer: mark.id })).toEqual([409, expect.stringContaining('has an account')]);
  });

  it('the filer reads the basic record and nothing private, until another is named', async () => {
    const id = await worker({ contract_end_date: '2031-05-09' });
    expect((await call(hr, 'POST', '/data/hr_employee_bank_account', { employee: id, account_holder: 'Holder', bank_name: 'Example Bank', account_number: '0000111122224567' })).status).toBe(201);
    const read = await call(mark, 'GET', `${EMPLOYEE}/${id}`);
    expect(read.status).toBe(200);
    expect(read.body.record.contract_end_date).toContain('2031-05-09');
    for (const object of ['hr_employee_private', 'hr_employee_bank_account']) {
      const seen = (await call(mark, 'GET', `/data/${object}?top=200`)).body.records as Rec[];
      expect(seen.filter((r) => String(r.employee?.id ?? r.employee) === id), object).toEqual([]);
    }
    expect((await call(li, 'GET', `${EMPLOYEE}/${id}`)).status).toBe(404);
    expect((await edit(id, { expense_filer: li.id })).status).toBe(200);
    await settle();
    expect((await call(mark, 'GET', `${EMPLOYEE}/${id}`)).status).toBe(404);
    expect((await call(li, 'GET', `${EMPLOYEE}/${id}`)).status).toBe(200);
  });

  it('filling Account empties Filer', async () => {
    const id = await worker();
    expect((await edit(id, { user: outsider.id })).status).toBe(200);
    expect((await stored('hr_employee', id)).expense_filer ?? null).toBeNull();
    await settle();
    expect((await call(mark, 'GET', `${EMPLOYEE}/${id}`)).status).toBe(404);
    expect((await edit(id, { user: null })).status).toBe(200);
  });
});

describe('entering', () => {
  it('the filer alone; for whom is fixed; an import follows the same rules', async () => {
    const id = await worker();
    const other = await worker();
    const mine = await expense(mark, { filed_for: id });
    expect((await stored('hr_expense', mine)).owner_id).toBe(mark.id);
    expect((await enter(li, { filed_for: id })).status).toBe(403);
    expect((await enter(nina, { filed_for: id })).status, 'not the manager either').toBe(403);
    for (const filed_for of [other, null]) expect((await call(mark, 'PATCH', `${EXPENSE}/${mine}`, { filed_for })).status).toBe(409);
    const own = await expense(mark);
    expect((await call(mark, 'PATCH', `${EXPENSE}/${own}`, { filed_for: id })).status).toBe(409);
    expect((await call(mark, 'PATCH', `${EXPENSE}/${mine}`, { amount: 21 })).status).toBe(200);
    expect((await call(hr, 'DELETE', `${EMPLOYEE}/${id}`)).status, 'a worker with expenses stays').toBe(409);

    const row = { name: 'Imported', expense_date: '2026-11-02', category: 'other', amount: 9, filed_for: id };
    const load = async (as: Person): Promise<[number, number]> => {
      const { body } = await call(as, 'POST', `${EXPENSE}/import`, { format: 'json', rows: [row] });
      return [body.ok, body.errors];
    };
    expect(await load(li)).toEqual([0, 1]);
    expect(await load(mark)).toEqual([1, 0]);
  });

  it('a filer who got the HR position since then enters and sends nothing for the worker', async () => {
    const turned = await signUpPerson(verify, 'turned@worker-expenses.test', { name: 'turned', positions: ['hr_employee'] });
    expect((await employee({ user: turned.id })).status).toBe(201);
    const id = await worker({ expense_filer: turned.id });
    const draft = await expense(turned, { filed_for: id });
    const organization_id = (await verify.rows('sys_user_position', { user_id: hr.id }))[0]!.organization_id;
    await verify.seed('sys_user_position', [{ user_id: turned.id, position: 'hr_specialist', organization_id }]);
    expect((await enter(turned, { filed_for: id })).status).toBe(403);
    const sent = await submit(turned, [draft]);
    expect(sent.status).toBe(400);
    expect(JSON.stringify(sent.body)).toContain('HR position');
    expect(await reportOf(draft)).toBe('');
  });
});

describe('sending', () => {
  it('one submit makes a report per person, each with its own approver and payee', async () => {
    const managed = await worker();
    const filersOwn = await worker({ manager: mark.id });
    const unmanaged = await worker({ manager: null });
    const list = [
      await expense(mark, { amount: 64 }),
      await expense(mark, { filed_for: managed, amount: 18.5, expense_date: '2026-11-03' }),
      await expense(mark, { filed_for: managed, amount: 42 }),
      await expense(mark, { filed_for: filersOwn }),
      await expense(mark, { filed_for: unmanaged }),
    ];
    const sent = await submit(mark, list);
    expect(sent.status, JSON.stringify(sent.body)).toBe(200);
    expect(sent.body.data.count).toBe(4);
    await settle();
    const reports = await Promise.all(list.map(reportOf));
    expect(reports[1]).toBe(reports[2]);
    const name = async (id: string): Promise<string> => String((await stored('hr_employee', id)).name);
    const own = await stored('hr_expense_report', reports[0]!);
    expect(own).toMatchObject({ name: 'mark · 2026-11-02', pay_to: 'mark', approver: boss.id });
    expect(own.filed_for ?? null).toBeNull();
    const sams = await stored('hr_expense_report', reports[1]!);
    expect(sams).toMatchObject({ filed_for: managed, owner_id: mark.id, pay_to: await name(managed), approver: nina.id, total_amount: 60.5 });
    expect(sams.name).toBe(`${await name(managed)} · 2026-11-02 – 2026-11-03`);
    expect((await waiting(reports[3]!))!.asked, 'the filer is the manager: the filer\'s manager').toEqual(ids(boss));
    expect((await waiting(reports[4]!))!.asked, 'no manager: finance').toEqual(ids(finance, finance2));

    // The approver who may not open the employee reads the name, and nothing else.
    expect((await call(boss, 'GET', `${EMPLOYEE}/${filersOwn}`)).status).toBe(404);
    const shown = (await call(boss, 'GET', `${REPORT}/${reports[3]}?expand=filed_for`)).body.record.filed_for as Rec;
    expect(shown.name).toBe(await name(filersOwn));
    expect(Object.keys(shown).sort()).toEqual(['id', 'name', 'readRefused']);

    expect(await decide(mark, reports[1]!), 'the filer decides nothing').toBe(403);
    expect(await decide(nina, reports[1]!, 'reassign', { to: mark.id }), 'nor is it handed to them').toBe(400);
    expect(await decide(nina, reports[1]!)).toBe(200);
    expect((await stored('hr_expense_report', reports[1]!)).status).toBe('approved');
    expect((await edit(managed, { name: 'Renamed' })).status).toBe(200);
    const toPay = (await call(accountant, 'GET', `${REPORT}/${reports[1]}`)).body.record as Rec;
    expect(toPay.pay_to, 'a later rename changes no payee').toBe(sams.pay_to);
  });

  it('one expense that cannot be sent refuses them all; a trip takes none of a worker', async () => {
    const id = await worker();
    const own = await expense(mark);
    const theirs = await expense(mark, { filed_for: id });
    const request = await verify.hooks.run('hr_expense_request', 'insert', { name: 'Trip', destination: 'Here', start_date: '2026-12-01', end_date: '2026-12-02', estimated_amount: 5 }, { as: mark.token }) as Rec;
    await systemUpdate(verify, 'hr_expense_request', { id: String(request.id), status: 'submitted' });
    await settle();
    expect(await decide(boss, String(request.id))).toBe(200);
    const trip = await submit(mark, [own, theirs], 'submit_trip_for_reimbursement', { hr_expense_request: request.id });
    expect(trip.status).toBe(400);
    expect(JSON.stringify(trip.body)).toContain('A trip takes only your own expenses');

    expect((await edit(id, { expense_filer: li.id })).status).toBe(200);
    const sent = await submit(mark, [own, theirs]);
    expect(sent.status).toBe(400);
    expect(JSON.stringify(sent.body)).toContain('you do not file for');
    expect([await reportOf(own), await reportOf(theirs)]).toEqual(['', '']);
  });
});

it('a report its own rules refuse stays a draft, and the others are sent once', async () => {
  const id = await worker();
  // As a customer's own rule, after the app's, for one worker's report alone.
  const engine = verify.kernel.getService<Rec>('objectql');
  let on = true;
  engine.registerHook('beforeUpdate', async (ctx: Rec) => {
    if (on && ctx.input?.data?.status === 'submitted' && ctx.previous?.filed_for === id) {
      throw Object.assign(new Error('Receipts are missing.'), { code: 'VALIDATION_FAILED', status: 400 });
    }
  }, { object: 'hr_expense_report', priority: 900 });
  const pending = async (): Promise<number> => (await verify.rows('sys_approval_request', { status: 'pending' })).length;
  const before = await pending();
  const own = await expense(mark);
  const theirs = await expense(mark, { filed_for: id });
  const sent = await submit(mark, [own, theirs]);
  on = false;
  await settle();
  expect(sent.status, JSON.stringify(sent.body)).toBe(409);
  expect(JSON.stringify(sent.body)).toContain('1 other report was submitted.');
  expect((await stored('hr_expense_report', await reportOf(own))).status).toBe('submitted');
  expect((await stored('hr_expense_report', await reportOf(theirs))).status).toBe('draft');
  expect(await pending(), 'one approval, none of the report that was undone').toBe(before + 1);
});

describe('deciding', () => {
  it('a large report: the manager, then finance without the worker who got an account', async () => {
    const id = await worker();
    const report = await filed(id, { amount: LARGE });
    expect((await edit(id, { user: finance2.id })).status).toBe(200);
    expect(await decide(nina, report)).toBe(200);
    expect(await waiting(report)).toMatchObject({ step: 'finance_review', asked: ids(finance) });
    expect(await decide(finance, report)).toBe(200);
    expect((await stored('hr_expense_report', report)).status).toBe('approved');
    expect((await edit(id, { user: null })).status).toBe(200);
  });

  it('an approval by the worker does not count, at the first step or at the finance step', async () => {
    const first = await worker({ manager: null });
    const small = await filed(first);
    expect((await edit(first, { user: finance2.id })).status).toBe(200);
    expect(await decide(finance2, small), 'asked before they had the account').toBe(200);
    expect(await waiting(small)).toMatchObject({ step: 'finance_review', asked: ids(finance) });
    expect(await decide(finance, small)).toBe(200);
    expect((await stored('hr_expense_report', small)).status).toBe('approved');
    expect((await edit(first, { user: null })).status).toBe(200);

    for (const [action, end] of [['reject', 'rejected'], ['recall', 'draft'], ['approve', 'approved']] as const) {
      const second = await worker();
      const large = await filed(second, { amount: LARGE });
      expect(await decide(nina, large)).toBe(200);
      expect((await edit(second, { user: finance2.id })).status).toBe(200);
      expect(await decide(finance2, large)).toBe(200);
      expect(await waiting(large)).toMatchObject({ step: 'finance_again', asked: ids(finance) });
      expect(await decide(finance, large, 'reassign', { to: finance2.id }), 'nor is it handed to them').toBe(400);
      expect(await decide(action === 'recall' ? mark : finance, large, action, action === 'reject' ? { comment: 'Asked again, and no.' } : {})).toBe(200);
      expect((await stored('hr_expense_report', large)).status).toBe(end);
      if (action === 'reject') expect((await stored('hr_expense_report', large)).rejection_reason, 'the words of the step that rejected').toBe('Asked again, and no.');
      expect((await edit(second, { user: null })).status).toBe(200);
    }
  });

  it('a large report whose first step finance or the last administrator took is not asked about twice', async () => {
    const approvedOnce = async (report: string): Promise<void> => {
      expect((await stored('hr_expense_report', report)).status).toBe('approved');
      expect(await verify.rows('sys_approval_action', { record_id: report, action: 'approve' })).toHaveLength(1);
    };
    const byFinance = await filed(await worker({ manager: finance.id }), { amount: LARGE });
    expect(await decide(finance, byFinance)).toBe(200);
    await approvedOnce(byFinance);

    // The worker becomes the only Finance Manager: kept out of the step, so it would come back to the administrator.
    const id = await worker();
    const byAdmin = await filed(id, { amount: LARGE });
    expect((await edit(id, { user: finance2.id })).status).toBe(200);
    const [position] = await verify.rows('sys_user_position', { user_id: finance.id, position: 'hr_finance_manager' });
    expect((await call(admin, 'DELETE', `/data/sys_user_position/${position!.id}`)).status).toBe(200);
    expect(await decide(admin, byAdmin)).toBe(200);
    await approvedOnce(byAdmin);
    expect((await call(admin, 'POST', '/data/sys_user_position', { user_id: finance.id, position: 'hr_finance_manager' })).status).toBe(201);
    expect((await edit(id, { user: null })).status).toBe(200);
  });

  it('a manager who is switched off is passed over: for a worker, on one\'s own report, on a travel request', async () => {
    const off = await signUpPerson(verify, 'off@worker-expenses.test', { name: 'off', positions: ['hr_employee'] });
    const under = await signUpPerson(verify, 'under@worker-expenses.test', { name: 'under', positions: ['hr_employee'] });
    await systemUpdate(verify, 'sys_user', { id: under.id, manager_id: off.id });
    const led = await worker({ manager: off.id });
    await systemUpdate(verify, 'sys_user', { id: off.id, banned: true });
    const request = await verify.hooks.run('hr_expense_request', 'insert', { name: 'Trip', destination: 'Here', start_date: '2026-12-01', end_date: '2026-12-02', estimated_amount: 5, status: 'submitted' }, { as: under.token }) as Rec;
    await settle();
    for (const record of [await filed(led), await filed(undefined, {}, under), String(request.id)]) {
      expect((await waiting(record))!.asked).toEqual(ids(finance, finance2));
    }
  });
});

it('a report with no owner still goes to finance', async () => {
  const report = await filed(undefined, {}, li);
  expect(await decide(li, report, 'recall')).toBe(200);
  await systemUpdate(verify, 'hr_expense_report', { id: report, owner_id: null });
  await systemUpdate(verify, 'hr_expense_report', { id: report, status: 'submitted' });
  await settle();
  expect((await waiting(report))!.asked).toEqual(ids(finance, finance2));
});

describe('a former filer', () => {
  it('cannot change or send what is left, and deletes it: a draft, a recalled and a rejected report', async () => {
    const id = await worker();
    const draft = await expense(mark, { filed_for: id });
    const running = await filed(id);
    const recalled = await filed(id);
    expect(await decide(mark, recalled, 'recall')).toBe(200);
    const rejected = await filed(id);
    expect(await decide(nina, rejected, 'reject')).toBe(200);
    expect((await edit(id, { expense_filer: li.id })).status).toBe(200);

    expect((await enter(mark, { filed_for: id })).status).toBe(403);
    expect((await call(mark, 'PATCH', `${EXPENSE}/${draft}`, { amount: 1 })).status).toBe(403);
    expect((await call(mark, 'DELETE', `${EXPENSE}/${draft}`)).status).toBe(200);
    const again = await call(mark, 'PATCH', `${REPORT}/${recalled}`, { status: 'submitted' });
    expect(again.status).toBe(403);
    expect(JSON.stringify(again.body)).toContain('any more');
    expect((await call(mark, 'PATCH', `${REPORT}/${rejected}`, { status: 'draft' })).status).toBe(200);
    for (const report of [recalled, rejected]) expect((await call(mark, 'DELETE', `${REPORT}/${report}`)).status, report).toBe(200);
    for (const row of await verify.rows('hr_expense', { filed_for: id, status: 'draft' })) {
      expect((await call(mark, 'DELETE', `${EXPENSE}/${row.id}`)).status).toBe(200);
    }
    expect(await decide(nina, running), 'what was sent goes on').toBe(200);
    expect((await call(mark, 'GET', `${REPORT}/${running}`)).body.record.status).toBe('approved');
  });
});

it('no flow run failed', async () => {
  const failed = (await verify.rows('sys_automation_run', { status: 'failed' })).map((r) => [r.flow_name, r.error]);
  expect(failed).toEqual([]);
});
