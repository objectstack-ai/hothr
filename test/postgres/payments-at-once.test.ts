// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { expectOk, startApp, type Answer, type RunningApp, type User } from '../kit/app';
import { people, type Person } from '../kit/people';

/**
 * Payments of the same moment (#59): several reports marked at once, and a mark taken
 * back, against each other, against a late report and against a recall. One of two is
 * carried out, or both, and nobody is stopped by the database.
 */
let app: RunningApp;
let employee: Person;
let finance: Person;
let accountants: [Person, Person];
beforeAll(async () => {
  app = await startApp('objectstack.config.ts');
  [employee] = (await people(app, 1, 'hr_employee')) as [Person];
  [finance] = (await people(app, 1, 'hr_finance_manager')) as [Person];
  accountants = (await people(app, 2, 'hr_expense_accountant')) as [Person, Person];
});
afterAll(() => app?.stop());

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
type Row = { id: string };
const one = async <T>(query: string): Promise<T> => (await app.database.query<T & Record<string, unknown>>(query))[0] as T;
let made = 0;
const newExpense = async (): Promise<string> =>
  (await employee.user.create('hr_expense', { name: `Taxi ${++made}`, expense_date: '2026-11-02', category: 'travel', amount: 40 })).id;
const decide = async (who: Person, record: string, decision: 'approve' | 'recall') => {
  for (const deadline = Date.now() + 20_000; Date.now() < deadline; await wait(20)) {
    const open = await one<Row | undefined>(`select id from sys_approval_request where record_id = '${record}' and status = 'pending'`);
    if (open) return expectOk(await who.user.call('POST', `/approvals/requests/${open.id}/${decision}`, { comment: 'ok' }), decision);
  }
  throw new Error('Waited too long for the approval.');
};
/** An approved trip that is over. */
const newTrip = async (): Promise<string> => {
  const { id } = await employee.user.create('hr_expense_request', {
    name: `Trip ${++made}`, destination: 'Beijing', start_date: '2026-12-01', end_date: '2026-12-03', estimated_amount: 500,
  });
  expectOk(await employee.user.call('PATCH', `/data/hr_expense_request/${id}`, { status: 'submitted' }), 'submit the trip');
  await decide(finance, id, 'approve');
  return id;
};
const sendLate = (expense: string, trip: string) =>
  employee.user.action('hr_expense', 'submit_trip_for_reimbursement', { _selectedIds: [expense], hr_expense_request: trip });
/** A report of 40.00, submitted or approved. */
const report = async (trip?: string, now: 'submitted' | 'approved' = 'approved'): Promise<string> => {
  const expense = await newExpense();
  expectOk(trip ? await sendLate(expense, trip) : await employee.user.action('hr_expense', 'submit_for_reimbursement', { _selectedIds: [expense] }), 'submit');
  const { id } = await one<Row>(`select hr_expense_report as id from hr_expense where id = '${expense}'`);
  if (now === 'approved') await decide(finance, id, 'approve');
  return id;
};
const payOne = (id: string, reference: string, who = accountants[0]) =>
  who.user.action('hr_expense_report', 'mark_expense_report_paid', { payment_date: '2026-12-10', payment_reference: reference }, id);
const pay = (ids: string[], reference: string, who = accountants[0]) =>
  who.user.action('hr_expense_report', 'mark_expense_reports_paid', { _selectedIds: ids, payment_date: '2026-12-10', payment_reference: reference });
const undo = (id: string, who: User = app.owner) => who.action('hr_expense_report', 'undo_expense_report_paid', {}, id);

const stored = (id: string) => one<{ status: string; payment_reference: string | null }>(`select status, payment_reference from hr_expense_report where id = '${id}'`);
const tripNow = async (id: string) => (await one<{ status: string }>(`select status from hr_expense_request where id = '${id}'`)).status;
const said = (answer: Answer) => (answer.ok ? 200 : [answer.status, answer.code]);
/** Sends both while the row is held, so that they wait for it in this order and then go on. */
const inOrder = async (object: string, id: string, first: () => Promise<Answer>, second: () => Promise<Answer>) => {
  const letGo = await app.database.hold(`select id from ${object} where id = '${id}' for update`);
  const calls: Promise<Answer>[] = [];
  try {
    for (const call of [first, second]) {
      calls.push(call());
      await app.database.waiting(calls.length);
    }
  } finally {
    await letGo();
  }
  return Promise.all(calls);
};
const CONFLICT = [409, 'CONFLICT'];

describe('two accountants', () => {
  test('mark the same three reports: the first is carried out, the second is refused whole and each report is named', async () => {
    const ids = [await report(), await report(), await report()];
    const [first, second] = await inOrder('hr_expense_report', [...ids].sort()[0]!, () => pay(ids, 'first'), () => pay([...ids].reverse(), 'second', accountants[1]));
    expect([first, second].map(said)).toEqual([200, CONFLICT]);
    expect(second.message!.split('\n')).toHaveLength(4);
    for (const id of ids) expect(await stored(id)).toEqual({ status: 'paid', payment_reference: 'first' });
  });

  test('mark overlapping selections, in both orders of the rows and over two trips: one is carried out, and the other leaves its own report Approved', async () => {
    for (let round = 0; round < 6; round += 1) {
      const [x, y] = [await newTrip(), await newTrip()];
      const [a, shared, b] = [await report(x), await report(round % 2 ? y : x), await report(y)];
      const answers = await Promise.all([pay([a, shared], 'one'), wait((round % 3) * 8).then(() => pay([b, shared], 'two', accountants[1]))]);
      expect(answers.map(said).sort(), JSON.stringify(answers)).toEqual([200, CONFLICT]);
      const won = answers[0]!.ok ? 'one' : 'two';
      expect((await stored(shared)).payment_reference).toBe(won);
      expect([(await stored(a)).status, (await stored(b)).status]).toEqual(won === 'one' ? ['paid', 'approved'] : ['approved', 'paid']);
    }
  });

  test('mark one report alone and among others: whoever is second is refused', async () => {
    for (const first of ['alone', 'among']) {
      const [id, other] = [await report(), await report()];
      const calls = [() => payOne(id, 'alone'), () => pay([other, id], 'among', accountants[1])] as const;
      const [p, q] = first === 'alone' ? calls : [calls[1], calls[0]];
      expect((await inOrder('hr_expense_report', id, p, q)).map(said)).toEqual([200, CONFLICT]);
      expect(await stored(id)).toEqual({ status: 'paid', payment_reference: first });
      expect((await stored(other)).status).toBe(first === 'alone' ? 'approved' : 'paid');
    }
  });

  test('mark one report of a trip alone and among others: both wait for the trip first, so neither holds what the other needs', async () => {
    const trip = await newTrip();
    const [id, other] = [await report(trip), await report(trip)];
    expect((await inOrder('hr_expense_request', trip, () => payOne(id, 'alone'), () => pay([other, id], 'among', accountants[1]))).map(said)).toEqual([200, CONFLICT]);
    expect([(await stored(id)).payment_reference, (await stored(other)).status, await tripNow(trip)]).toEqual(['alone', 'approved', 'approved']);
  });
});

describe('a mark is taken back', () => {
  test('by two administrators at once: one is refused, and the employee is told once', async () => {
    const id = await report();
    expectOk(await payOne(id, 'wrong'), 'pay');
    expect((await inOrder('hr_expense_report', id, () => undo(id), () => undo(id))).map(said)).toEqual([200, CONFLICT]);
    expect(await stored(id)).toEqual({ status: 'approved', payment_reference: null });
    await wait(600);
    const { number } = await one<{ number: string }>(`select report_number as number from hr_expense_report where id = '${id}'`);
    const titles = await app.database.query<{ title: string }>(`select title from sys_inbox_message where title like 'Expense report ${number} %' order by title`);
    expect(titles.map((m) => m.title)).toEqual([`Expense report ${number} is no longer marked as paid`, `Expense report ${number} is paid`]);
  });

  test('while it is marked again, in both orders', async () => {
    const [back, kept] = [await report(), await report()];
    for (const id of [back, kept]) expectOk(await payOne(id, 'wrong'), 'pay');
    expect((await inOrder('hr_expense_report', back, () => undo(back), () => pay([back], 'right'))).map(said)).toEqual([200, 200]);
    expect(await stored(back)).toEqual({ status: 'paid', payment_reference: 'right' });
    expect((await inOrder('hr_expense_report', kept, () => pay([kept], 'right'), () => undo(kept))).map(said)).toEqual([CONFLICT, 200]);
    expect(await stored(kept)).toEqual({ status: 'approved', payment_reference: null });
  });

  test('while a late report of its closed trip is sent, in both orders and with any gap: both go through, and the trip is open', async () => {
    for (const gap of ['undo', 'late', 0, 20, 60] as const) {
      const trip = await newTrip();
      const id = await report(trip);
      expectOk(await payOne(id, 'wrong'), 'pay');
      expect(await tripNow(trip)).toBe('closed');
      const late = await newExpense();
      const calls = [() => undo(id), () => sendLate(late, trip)] as const;
      const answers = typeof gap === 'number'
        ? await Promise.all([calls[0](), wait(gap).then(calls[1])])
        : await inOrder('hr_expense_request', trip, ...(gap === 'undo' ? calls : ([calls[1], calls[0]] as const)));
      expect(answers.map(said), String(gap)).toEqual([200, 200]);
      expect(await tripNow(trip), String(gap)).toBe('approved');
    }
  });

  test('while another report of its trip is paid: both go through, and the trip is open', async () => {
    for (const first of ['undo', 'pay']) {
      const trip = await newTrip();
      const [id, other] = [await report(trip), await report(trip)];
      expectOk(await payOne(id, 'wrong'), 'pay');
      const calls = [() => undo(id), () => pay([other], 'right')] as const;
      const [p, q] = first === 'undo' ? calls : [calls[1], calls[0]];
      expect((await inOrder('hr_expense_request', trip, p, q)).map(said)).toEqual([200, 200]);
      expect([await tripNow(trip), (await stored(id)).status, (await stored(other)).status], first).toEqual(['approved', 'approved', 'paid']);
    }
  });
});

describe('several reports are marked', () => {
  test('while a late report of one of their trips is sent: both go through, and only the trip without it closes', async () => {
    for (const gap of [0, 20, 60]) {
      const trips = [await newTrip(), await newTrip()] as const;
      const ids = [await report(trips[0]), await report(trips[1])];
      const late = await newExpense();
      const answers = await Promise.all([pay(ids, 'both'), wait(gap).then(() => sendLate(late, trips[1]))]);
      expect(answers.map(said), `${gap} ms`).toEqual([200, 200]);
      expect([await tripNow(trips[0]), await tripNow(trips[1])], `${gap} ms`).toEqual(['closed', 'approved']);
    }
  });

  test('while another report of their trip is recalled, and while one of them still waits for approval: no lock is met', async () => {
    for (const gap of [0, 20]) {
      const trip = await newTrip();
      const [ready, waiting] = [await report(trip), await report(trip, 'submitted')];
      const [paid] = await Promise.all([pay([ready], 'ready'), wait(gap).then(() => decide(employee, waiting, 'recall'))]);
      expect(said(paid!)).toBe(200);
      expect([(await stored(ready)).status, (await stored(waiting)).status, await tripNow(trip)]).toEqual(['paid', 'draft', 'approved']);

      const [fine, sent] = [await report(trip), await report(trip, 'submitted')];
      const [refused] = await Promise.all([pay([fine, sent], 'none'), wait(gap).then(() => decide(employee, sent, 'recall'))]);
      expect(said(refused!)).toEqual(CONFLICT);
      expect([(await stored(fine)).status, (await stored(sent)).status]).toEqual(['approved', 'draft']);
    }
  });

  test('a hundred of them are marked within the time an action has, without a date, which is today', async () => {
    // Filed as approved already, as an administrator brings in reports of before.
    const ids: string[] = [];
    for (let i = 0; i < 100; i += 1) {
      ids.push((await app.owner.create('hr_expense_report', { name: `Of before ${i}`, owner_id: employee.id, status: 'approved' })).id);
    }
    const many = { _selectedIds: ids, payment_reference: 'many' };
    expectOk(await accountants[0].user.action('hr_expense_report', 'mark_expense_reports_paid', many), 'pay a hundred');
    expect(await one(`select count(*)::int as paid from hr_expense_report where payment_reference = 'many' and status = 'paid' and payment_date = (now() at time zone 'utc')::date`)).toEqual({ paid: 100 });
  });
});

test('a bank account is written to no table but its own, whatever is paid, taken back and told', async () => {
  const number = '6222020200112233445';
  const [hr] = (await people(app, 1, 'hr_specialist')) as [Person];
  const { id: record } = await hr.user.create('hr_employee', { employee_number: 'P1', name: 'Paid Person', hire_date: '2025-01-06', user: employee.id });
  await hr.user.create('hr_employee_bank_account', { employee: record, account_holder: 'Paid Person', bank_name: 'Example Bank', account_number: number });
  const tables = (await app.database.query<{ name: string }>(
    `select table_name as name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE'`)).map((t) => t.name);
  const holding = async () => {
    const found: Record<string, number> = {};
    for (const name of tables) {
      const { rows } = await one<{ rows: number }>(`select count(*)::int as rows from "${name}" t where t::text like '%${number}%'`);
      if (rows) found[name] = rows;
    }
    return found;
  };
  await wait(600);
  const before = await holding();
  expect(before.hr_employee_bank_account).toBe(1);
  const id = await report();
  const shown = await accountants[0].user.call('GET', `/data/hr_employee_bank_account?filter=${encodeURIComponent(`{"employee":{"user":"${employee.id}"}}`)}`);
  expect(JSON.stringify(shown), 'the accountant has it on the screen').toContain(number);
  for (const call of [() => payOne(id, 'one'), () => undo(id), () => pay([id], 'several')]) expectOk(await call(), 'pay and take back');
  await wait(1_000);
  expect((await one<{ told: number }>(`select count(*)::int as told from sys_inbox_message where action_url like '%${id}%' and title like 'Expense report %'`)).told).toBe(3);
  expect(await holding()).toEqual(before);
});
