// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { beforeAll, describe, expect, it } from 'vitest';
import type { VerifyStack } from '@objectstack/verify';
import stack from './helpers/composed-stack';
import { hothrStack, signUpPerson, systemUpdate, type Person } from './helpers/verify-stack';

/**
 * ═══ Expenses for a worker without an account (docs/phases/03/design.md) ═══
 *
 * Driven through REST as each person: what one submit makes, who decides, and what
 * is left when the filer changes or the worker gets an account. Whom HR may name is
 * in `employee-filer.test.ts`, the design's own example in `worker-expenses-example.test.ts`.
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

  it('an expense for a worker holds the amount and currency on the receipt too (#87)', async () => {
    const id = await worker();
    const mine = await expense(mark, { filed_for: id, original_amount: 12.5, original_currency: 'EUR' });
    expect(await stored('hr_expense', mine)).toMatchObject({ filed_for: id, original_amount: 12.5, original_currency: 'EUR' });
    const alone = await enter(mark, { filed_for: id, original_amount: 12.5 });
    expect([alone.status, alone.body.error]).toEqual([400, 'Original Amount needs its currency. Choose the Original Currency on the receipt, such as EUR.']);
    const empty = await expense(mark, { filed_for: id, original_currency: 'USD' });
    expect((await stored('hr_expense', empty)).original_currency).toBeNull();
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

/** Somebody with an employee record of their own, the worker they file for, a draft and a recalled report. */
const filerWithWork = async (name: string): Promise<{ filer: Person; record: string; id: string; draft: string; recalled: string }> => {
  const filer = await signUpPerson(verify, `${name}@worker-expenses.test`, { name, positions: ['hr_employee'] });
  const own = await employee({ user: filer.id });
  expect(own.status).toBe(201);
  const id = await worker({ expense_filer: filer.id });
  const draft = await expense(filer, { filed_for: id });
  const recalled = await filed(id, {}, filer);
  expect(await decide(filer, recalled, 'recall')).toBe(200);
  return { filer, record: String(own.body.id), id, draft, recalled };
};

it.each([
  ['has left', 'an employee record of your own with the status Active', async ({ record }: Rec) => {
    expect((await edit(record, { status: 'left', last_day: '2026-12-31' })).status).toBe(200);
  }],
  ['holds the permission set of HR without the position', 'HR position', async ({ filer }: Rec) => {
    await verify.seed('sys_user_permission_set', [{ user_id: filer.id, permission_set: 'hr_specialist' }]);
  }],
] as const)('a filer who %s since they were named enters, changes and sends nothing', async (what, why, change) => {
  const made = await filerWithWork(what.replace(/\W+/g, '-'));
  await change(made);
  const { filer, id, draft, recalled } = made;
  const answers = [
    await enter(filer, { filed_for: id }),
    await call(filer, 'PATCH', `${EXPENSE}/${draft}`, { amount: 1 }),
    await submit(filer, [draft]),
    await call(filer, 'PATCH', `${REPORT}/${recalled}`, { status: 'submitted' }),
  ];
  expect(answers.map((a) => a.status)).toEqual([403, 403, 400, 403]);
  for (const a of answers) expect(JSON.stringify(a.body)).toContain(why);
  const own = await submit(filer, [await expense(filer)]);
  expect(own.status, 'their own goes on').toBe(200);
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
    expect(own).toMatchObject({ name: `mark · ${own.report_number} · 2026-11-02`, pay_to: 'mark', approver: boss.id });
    expect(own.filed_for ?? null).toBeNull();
    const sams = await stored('hr_expense_report', reports[1]!);
    expect(sams).toMatchObject({ filed_for: managed, owner_id: mark.id, pay_to: await name(managed), approver: nina.id, total_amount: 60.5 });
    expect(sams.name).toBe(`${await name(managed)} · ${sams.report_number} · 2026-11-02 – 2026-11-03`);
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

  it('the answer adds up the signs of every report of the submit', async () => {
    const [one, other] = [await worker(), await worker()];
    const list = [
      await expense(mark, { receipt_number: 'SUM-1' }),
      await expense(mark, { filed_for: one, receipt_number: 'sum- 1' }),
      await expense(mark, { filed_for: other, receipt_number: 'SUM-2' }),
    ];
    const sent = await submit(mark, list);
    expect(sent.status, JSON.stringify(sent.body)).toBe(200);
    expect(sent.body.data).toMatchObject({ count: 3, no_receipt: 3, outcome: 'several_both_signs' });
    const signs = await Promise.all(list.map(async (id) => (await stored('hr_expense_report', await reportOf(id))).expenses_with_repeated_number));
    expect(signs.filter(Boolean).length, 'on more than one report').toBeGreaterThan(1);
    expect(sent.body.data.repeated).toBe(signs.reduce((sum: number, n: number) => sum + n, 0));
  });

  it('more than one report is said, and one is not (#128)', async () => {
    const id = await worker();
    const clean = async (extra: Rec = {}): Promise<string> => {
      const made = await expense(mark, extra);
      await verify.seed('sys_attachment', [{ parent_object: 'hr_expense', parent_id: made, file_name: 'r.pdf', file_id: `several-${made}`, uploaded_by: mark.id }]);
      await expect.poll(async () => Boolean((await stored('hr_expense', made)).no_receipt), { timeout: 5_000 }).toBe(false);
      return made;
    };
    const both = await submit(mark, [await clean(), await clean({ filed_for: id })]);
    expect(both.body.data).toMatchObject({ count: 2, no_receipt: 0, repeated: 0, outcome: 'several' });
    const unsigned = await submit(mark, [await expense(mark), await expense(mark, { filed_for: id })]);
    expect(unsigned.body.data).toMatchObject({ count: 2, no_receipt: 2, outcome: 'several_no_receipt' });
    expect((await submit(mark, [await clean({ filed_for: id })])).body.data.outcome, 'one report').toBeUndefined();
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
      expect(await waiting(large)).toMatchObject({ step: 'finance_review', asked: ids(finance) });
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

  /** The company without the Finance Managers, for as long as `work` runs. */
  const withoutFinance = async (people: Person[], work: () => Promise<void>): Promise<void> => {
    for (const p of people) {
      const [held] = await verify.rows('sys_user_position', { user_id: p.id, position: 'hr_finance_manager' });
      expect((await call(admin, 'DELETE', `/data/sys_user_position/${held!.id}`)).status).toBe(200);
    }
    try {
      await work();
    } finally {
      for (const p of people) expect((await call(admin, 'POST', '/data/sys_user_position', { user_id: p.id, position: 'hr_finance_manager' })).status).toBe(201);
    }
  };
  const adminId = async (): Promise<string> => String((await verify.contextFor(admin)).userId);

  it('an administrator decides when there is no manager, and no Finance Manager besides the filer and the worker', async () => {
    const administrator = await adminId();
    await withoutFinance([finance, finance2], async () => {
      const small = await filed(await worker({ manager: null }));
      expect((await waiting(small))!.asked).toEqual([administrator]);
      expect(await decide(admin, small)).toBe(200);
      expect((await stored('hr_expense_report', small)).status).toBe('approved');
    });
    await withoutFinance([finance2], async () => {
      const id = await worker({ manager: null, expense_filer: finance.id });
      const report = await filed(id, {}, finance);
      expect((await waiting(report))!.asked, 'the filer is the only Finance Manager').toEqual([administrator]);
      expect(await decide(finance, report)).toBe(403);
      expect(await decide(admin, report)).toBe(200);
    });
  });

  it('with nobody left the report waits, and an administrator who is the worker does not decide', async () => {
    const administrator = await adminId();
    const id = await worker();
    const report = await filed(id, { amount: LARGE });
    expect((await edit(id, { user: administrator })).status).toBe(200);
    await withoutFinance([finance, finance2], async () => {
      expect(await decide(nina, report)).toBe(200);
      expect(await decide(admin, report)).toBe(403);
      expect((await stored('hr_expense_report', report)).status).toBe('submitted');
    });
    expect(await decide(mark, report, 'recall')).toBe(200);
    expect((await edit(id, { user: null })).status).toBe(200);
  });

  it('a filer who is a Finance Manager is left out at either step, also of a report the system sent', async () => {
    const draft = async (doc: Rec): Promise<string> => {
      const report = await filed(await worker({ expense_filer: finance.id, ...doc }), { amount: LARGE }, finance);
      expect(await decide(finance, report, 'recall')).toBe(200);
      await systemUpdate(verify, 'hr_expense_report', { id: report, status: 'submitted' });
      await settle();
      return report;
    };
    const first = await draft({ manager: null });
    expect(await waiting(first)).toMatchObject({ step: 'approver_review', asked: ids(finance2) });
    const second = await draft({});
    expect(await decide(nina, second)).toBe(200);
    expect(await waiting(second)).toMatchObject({ step: 'finance_review', asked: ids(finance2) });
  });

  it('an approval by the worker does not count however often they come to give it', async () => {
    const finance3 = await signUpPerson(verify, 'finance3@worker-expenses.test', { name: 'finance3', positions: ['hr_employee', 'hr_finance_manager'] });
    const id = await worker();
    const report = await filed(id, { amount: LARGE });
    expect(await decide(nina, report)).toBe(200);
    for (const [now, left] of [[finance2, [finance, finance3]], [finance3, [finance, finance2]]] as const) {
      expect((await edit(id, { user: null })).status).toBe(200);
      expect((await edit(id, { user: now.id })).status).toBe(200);
      expect(await decide(now, report), 'asked before they had the account').toBe(200);
      expect(await waiting(report)).toMatchObject({ step: 'finance_review', asked: ids(...left) });
    }
    expect((await edit(id, { user: null })).status).toBe(200);
    expect(await decide(finance2, report)).toBe(200);
    expect((await stored('hr_expense_report', report)).status).toBe('approved');
    const [held] = await verify.rows('sys_user_position', { user_id: finance3.id, position: 'hr_finance_manager' });
    expect((await call(admin, 'DELETE', `/data/sys_user_position/${held!.id}`)).status).toBe(200);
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

describe('paying', () => {
  const pay = (action: string, as: Person | string, body: Rec): Promise<Answer> => call(as, 'POST', `/actions/hr_expense_report/${action}`, body);
  const bank = async (owner: string, account_number: string): Promise<void> => {
    const doc = { employee: owner, account_holder: 'Holder', bank_name: 'Example Bank', account_number };
    expect((await call(hr, 'POST', '/data/hr_employee_bank_account', doc)).status).toBe(201);
  };
  /** What the window of Mark as Paid shows: Pay To, and the numbers under Bank Account. */
  const shown = async (id: string): Promise<[string, string[]]> => {
    const window = ((stack as Rec).actions as Rec[]).find((a) => a.name === 'mark_expense_report_paid')!;
    const row = (await call(accountant, 'GET', `${REPORT}/${id}`)).body.record as Rec;
    const url = String(window.preflight.read.url).replace('/api/v1', '').replace(/\$\{ctx\.record\.(\w+)\}/g, (_, field) => String(row[field]));
    const { status, body } = await call(accountant, 'GET', encodeURI(url));
    expect(status, JSON.stringify(body)).toBe(200);
    return [row[(window.params as Rec[]).find((p) => p.name === 'payee')!.field], (body.records as Rec[]).map((r) => r.account_number)];
  };
  /** The notices a person got about a report's payment, oldest first. */
  const told = async (who: Person, id: string): Promise<string[]> => {
    await settle();
    const { report_number } = await stored('hr_expense_report', id);
    return (await verify.rows('sys_inbox_message', { user_id: who.id }))
      .filter((m) => String(m.title).includes(report_number) && !String(m.topic).startsWith('approval')).map((m) => String(m.body_md));
  };

  it('the window shows the worker and the worker\'s bank account, never the filer\'s; the filer is told, about whom', async () => {
    const [record] = await verify.rows('hr_employee', { user: mark.id });
    await bank(String(record!.id), '1111111111');
    const id = await worker();
    await bank(id, '2222222222');
    const without = await worker();
    const reports = [await filed(id, { amount: 42 }), await filed(without, { amount: 8 }), await filed(undefined, { amount: 64 })];
    for (const [i, as] of [nina, nina, boss].entries()) expect(await decide(as, reports[i]!)).toBe(200);
    const name = (await stored('hr_employee', id)).name as string;
    const other = (await stored('hr_employee', without)).name as string;
    expect(await shown(reports[0]!)).toEqual([name, ['2222222222']]);
    expect(await shown(reports[1]!), 'none, and not the filer\'s').toEqual([other, []]);
    expect(await shown(reports[2]!)).toEqual(['mark', ['1111111111']]);

    // One alone, the other two at once.
    expect((await pay('mark_expense_report_paid', accountant, { recordId: reports[0], params: { payment_date: '2026-12-10' } })).status).toBe(200);
    const several = await pay('mark_expense_reports_paid', accountant, { params: { payment_date: '2026-12-10', _selectedIds: reports.slice(1) } });
    expect(several.body.data).toMatchObject({ count: 2, total: 72 });
    expect(await told(mark, reports[0]!)).toEqual([`Paid back to ${name} on December 10, 2026: 42.00. Please tell them.`]);
    expect(await told(mark, reports[1]!)).toEqual([`Paid back to ${other} on December 10, 2026: 8.00. Please tell them.`]);
    expect(await told(mark, reports[2]!)).toEqual(['Paid back to you on December 10, 2026: 64.00.']);

    expect((await pay('undo_expense_report_paid', admin, { recordId: reports[0], params: {} })).status).toBe(200);
    expect(await told(mark, reports[0]!)).toHaveLength(2);
    expect((await told(mark, reports[0]!)).join()).toContain(`The payment of 42.00 to ${name} on December 10, 2026 was marked by mistake.`);
    expect(await told(nina, reports[0]!), 'nobody else').toEqual([]);
  });

  it('a report from before Pay To: approved, the window names who submitted it, and the payment fills it in; rejected, the next sending does', async () => {
    const before = async (id: string): Promise<unknown> => systemUpdate(verify, 'hr_expense_report', { id, pay_to: null });
    const [approved, rejected] = [await filed(undefined), await filed(undefined)];
    expect(await decide(boss, approved)).toBe(200);
    expect(await decide(boss, rejected, 'reject')).toBe(200);
    await before(approved);
    await before(rejected);
    expect((await shown(approved))[0]).toBe('mark');
    expect((await pay('mark_expense_report_paid', accountant, { recordId: approved, params: { payment_date: '2026-12-10' } })).status).toBe(200);
    expect((await stored('hr_expense_report', approved)).pay_to).toBe('mark');
    expect((await pay('reopen_expense_report', mark, { recordId: rejected, params: {} })).status).toBe(200);
    await before(rejected);
    expect((await pay('submit_expense_report', mark, { recordId: rejected, params: {} })).status).toBe(200);
    expect((await stored('hr_expense_report', rejected)).pay_to).toBe('mark');
  });

  it('somebody without a name is named by their email address', async () => {
    const nameless = await signUpPerson(verify, 'nameless@worker-expenses.test', { name: 'nameless', positions: ['hr_employee'] });
    // As an import can leave it: the platform asks for a name everywhere else.
    await verify.kernel.getService<Rec>('objectql').getDriverForObject('sys_user').update('sys_user', nameless.id, { name: ' ' });
    expect((await stored('hr_expense_report', await filed(undefined, {}, nameless))).pay_to).toBe('nameless@worker-expenses.test');
  });

  it('a worker who got an account since then is paid on the same bank account', async () => {
    const id = await worker();
    await bank(id, '3333333333');
    const report = await filed(id);
    expect(await decide(nina, report)).toBe(200);
    const joined = await signUpPerson(verify, 'joined@worker-expenses.test', { name: 'joined', positions: ['hr_employee'] });
    expect((await edit(id, { user: joined.id, expense_filer: null })).status).toBe(200);
    expect((await shown(report))[1]).toEqual(['3333333333']);
  });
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
    const left = await worker();
    const abandoned = await expense(mark, { filed_for: left });
    expect((await edit(left, { expense_filer: li.id })).status).toBe(200);
    expect((await call(admin, 'DELETE', `${EXPENSE}/${abandoned}`)).status, 'or an administrator does').toBe(200);
    expect(await decide(nina, running), 'what was sent goes on').toBe(200);
    expect((await call(mark, 'GET', `${REPORT}/${running}`)).body.record.status).toBe('approved');
  });
});

it('no flow run failed', async () => {
  const failed = (await verify.rows('sys_automation_run', { status: 'failed' })).map((r) => [r.flow_name, r.error]);
  expect(failed).toEqual([]);
});
