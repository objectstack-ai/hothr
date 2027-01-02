// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { VerifyStack } from '@objectstack/verify';
import stack, { localePacks, type AnyRec } from './helpers/composed-stack';
import { conditionHolds, hothrStack, signUpPerson, systemUpdate, type Person } from './helpers/verify-stack';

/**
 * A trip closes when its last open report is paid after its end date, and a closed
 * one still takes a late report, which sets it back to Approved (#56). What two
 * people do in the same moment is in `postgres/report-moves-at-once.test.ts`.
 */
let verify: VerifyStack;
let traveler: Person;
let other: Person;
let manager: Person;
let finance: Person;
let accountant: Person;
let admin: string;
let k = 0;

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const REOPEN = 'A closed travel request goes back to Approved when its traveler submits a late expense for it with Submit for a Trip, or when an administrator undoes the payment that closed it, and in no other way.';
const dayAt = (instant: number): string => new Date(instant).toISOString().slice(0, 10);
const inDays = (days: number): string => dayAt(Date.now() + days * DAY);

beforeAll(async () => {
  verify = await hothrStack();
  admin = await verify.signIn();
  const person = (name: string, position: string): Promise<Person> =>
    signUpPerson(verify, `${name.toLowerCase()}@late-report.test`, { name: `Late ${name}`, positions: [position] });
  manager = await person('Manager', 'hr_employee');
  traveler = await person('Traveler', 'hr_employee');
  other = await person('Other', 'hr_employee');
  finance = await person('Finance', 'hr_finance_manager');
  accountant = await person('Accountant', 'hr_expense_accountant');
  for (const { id } of [traveler, other]) await systemUpdate(verify, 'sys_user', { id, manager_id: manager.id });
}, 180_000);
afterEach(() => {
  vi.useRealTimers();
});

const call = async (token: string, method: string, path: string, body?: AnyRec): Promise<{ status: number; body: AnyRec }> => {
  const res = await verify.apiAs(token, method, path, body);
  return { status: res.status, body: ((await res.json().catch(() => ({}))) ?? {}) as AnyRec };
};
const row = async (object: string, id: string): Promise<AnyRec> => (await verify.rows(object, { id }))[0]!;
const tripStatus = async (id: string): Promise<string> => (await row('hr_expense_request', id)).status;
const decide = async (record: string, action: 'approve' | 'reject' | 'recall', as: Person = manager): Promise<void> => {
  const [request] = await verify.rows('sys_approval_request', { record_id: record, status: 'pending' });
  const { status, body } = await call(as.token, 'POST', `/approvals/requests/${request!.id}/${action}`, { comment: action });
  expect(status, JSON.stringify(body)).toBe(200);
};
/** An approved trip from two days before the day given to that day. */
const trip = async (end_date: string, as: Person = traveler): Promise<string> => {
  const { id } = await verify.hooks.run('hr_expense_request', 'insert', {
    name: `Trip ${++k}`, destination: 'Beijing', start_date: dayAt(Date.parse(end_date) - 2 * DAY), end_date, estimated_amount: 2000,
  }, { as: as.token });
  await verify.hooks.run('hr_expense_request', 'update', { id, status: 'submitted' }, { as: as.token });
  await decide(id, 'approve');
  return id;
};
const expense = async (amount: number): Promise<string> =>
  (await verify.hooks.run('hr_expense', 'insert', { name: `Late ${++k}`, expense_date: '2026-12-02', category: 'travel', amount }, { as: traveler.token })).id;
const send = async (amount: number, request: string): Promise<string> => {
  const made = (await verify.actions.run('hr_expense', 'submit_trip_for_reimbursement', {
    as: traveler.token, recordId: await expense(amount), params: { hr_expense_request: request },
  })) as AnyRec;
  return made.id;
};
const pay = (id: string): Promise<unknown> =>
  verify.actions.run('hr_expense_report', 'mark_expense_report_paid', { as: accountant.token, recordId: id, params: { payment_date: '2026-12-10' } });
const sendAndPay = async (amount: number, request: string): Promise<string> => {
  const id = await send(amount, request);
  await decide(id, 'approve');
  await pay(id);
  return id;
};
const run = (object: string, action: string, id: string, as: Person = traveler): Promise<unknown> => verify.actions.run(object, action, { as: as.token, recordId: id });
/** A trip of last month that its only report closed when it was paid. */
const closedTrip = async (as: Person = traveler): Promise<string> => {
  const id = await trip('2026-12-03', as);
  if (as === traveler) await sendAndPay(100, id);
  else await run('hr_expense_request', 'close_expense_request', id, as);
  expect(await tripStatus(id)).toBe('closed');
  return id;
};
const at = (instant: number): void => {
  vi.useFakeTimers({ toFake: ['Date'], now: instant });
};

describe('a trip closes only after its end date', () => {
  it('the ticket is paid before the trip and the hotel after it: Approved in between, both in the sum, Closed in the end', async () => {
    const id = await trip(inDays(1));
    await sendAndPay(553, id);
    expect(await row('hr_expense_request', id)).toMatchObject({ status: 'approved', reported_amount: 553 });
    at(Date.now() + 3 * DAY);
    const hotel = await send(620.5, id);
    await decide(hotel, 'approve');
    expect(await row('hr_expense_request', id)).toMatchObject({ status: 'approved', reported_amount: 1173.5 });
    await pay(hotel);
    expect(await row('hr_expense_request', id)).toMatchObject({ status: 'closed', reported_amount: 1173.5 });
  });

  it('the end date has passed when it is over in every time zone: at 12:00 UTC on the day after', async () => {
    const end = inDays(0);
    const midnight = Date.parse(`${end}T00:00:00.000Z`);
    for (const [hours, status] of [[14, 'approved'], [23.99, 'approved'], [35.99, 'approved'], [36, 'closed']] as const) {
      const id = await trip(end);
      const report = await send(40, id);
      await decide(report, 'approve');
      at(midnight + hours * HOUR);
      await pay(report);
      vi.useRealTimers();
      expect(await tripStatus(id), `${hours} hours after the last day began in UTC`).toBe(status);
    }
  });

  it('the last payment after the end date closes it, and one before it does not while another report is open', async () => {
    const id = await trip('2026-12-03');
    const [first, second] = [await send(300, id), await send(200, id)];
    for (const report of [first, second]) await decide(report, 'approve');
    await pay(first);
    expect(await tripStatus(id)).toBe('approved');
    await pay(second);
    expect(await tripStatus(id)).toBe('closed');
  });

  it('a report in Draft holds it open as well; sent, approved and paid, it closes the trip', async () => {
    const id = await trip('2026-12-03');
    const draft = await send(30, id);
    await decide(draft, 'recall', traveler);
    await sendAndPay(100, id);
    expect(await row('hr_expense_request', id)).toMatchObject({ status: 'approved', reported_amount: 100 });
    await run('hr_expense_report', 'submit_expense_report', draft);
    await decide(draft, 'approve');
    await pay(draft);
    expect(await row('hr_expense_request', id)).toMatchObject({ status: 'closed', reported_amount: 130 });
  });

  it('the end date of an approved trip is not changed by anybody; one corrected in the database counts from the next payment on', async () => {
    const id = await trip(inDays(5));
    await sendAndPay(50, id);
    for (const token of [traveler.token, admin]) await call(token, 'PATCH', `/data/hr_expense_request/${id}`, { start_date: '2026-12-01', end_date: '2026-12-03' });
    expect((await row('hr_expense_request', id)).end_date).toBe(inDays(5));
    const correct = (values: AnyRec) => verify.kernel.getService<AnyRec>('objectql').getDriverForObject('hr_expense_request').update('hr_expense_request', id, values);
    await correct({ start_date: '2026-12-01', end_date: '2026-12-03' });
    expect(await tripStatus(id)).toBe('approved');
    await sendAndPay(60, id);
    expect(await tripStatus(id)).toBe('closed');
    await correct({ end_date: inDays(5) });
    expect(await tripStatus(id)).toBe('closed');
    await sendAndPay(70, id);
    expect(await row('hr_expense_request', id)).toMatchObject({ status: 'approved', reported_amount: 180 });
  });

  it('the traveler closes it by hand before its end date; a late report opens it, and its payment leaves it open until that date', async () => {
    const id = await trip(inDays(5));
    await run('hr_expense_request', 'close_expense_request', id);
    expect(await tripStatus(id)).toBe('closed');
    await sendAndPay(50, id);
    expect(await tripStatus(id)).toBe('approved');
  });
});

describe('a closed trip takes a late report', () => {
  it('which sets it to Approved, and its payment closes it again, as often as there is one', async () => {
    const id = await closedTrip();
    for (const [amount, sum] of [[30, 130], [20, 150]] as const) {
      const late = await send(amount, id);
      expect(await row('hr_expense_request', id)).toMatchObject({ status: 'approved', reported_amount: sum });
      expect(await row('hr_expense_report', late)).toMatchObject({ status: 'submitted', hr_expense_request: id, request_reported_amount: sum });
      await decide(late, 'approve');
      await pay(late);
      expect(await row('hr_expense_request', id)).toMatchObject({ status: 'closed', reported_amount: sum });
    }
  });

  it('a refused selection leaves it Closed', async () => {
    const id = await closedTrip();
    const taken = await expense(10);
    const submit = (request: string) => verify.actions.run('hr_expense', 'submit_trip_for_reimbursement', { as: traveler.token, recordId: taken, params: { hr_expense_request: request } });
    await submit(await trip('2026-12-03'));
    await expect(submit(id)).rejects.toThrow(/is already on an expense report/);
    expect(await tripStatus(id)).toBe('closed');
  });

  it('recalled, rejected, back in Draft or deleted, it leaves the trip Approved: Close Trip or the next payment closes it', async () => {
    for (const end of ['recall', 'reject', 'delete'] as const) {
      const id = await closedTrip();
      const late = await send(30, id);
      await decide(late, end === 'reject' ? 'reject' : 'recall', end === 'reject' ? manager : traveler);
      if (end === 'reject') await run('hr_expense_report', 'reopen_expense_report', late);
      if (end === 'delete') expect((await call(traveler.token, 'DELETE', `/data/hr_expense_report/${late}`)).status).toBe(200);
      else expect((await row('hr_expense_report', late)).status).toBe('draft');
      expect(await row('hr_expense_request', id), end).toMatchObject({ status: 'approved', reported_amount: 100 });
      if (end === 'recall') await run('hr_expense_request', 'close_expense_request', id);
      else if (end === 'reject') {
        await run('hr_expense_report', 'submit_expense_report', late);
        await decide(late, 'approve');
        await pay(late);
      } else await sendAndPay(40, id);
      expect(await tripStatus(id), end).toBe('closed');
    }
  });

  it('a rejected report does not hold it open; sent again after it closed, it is paid and the trip stays Closed', async () => {
    const id = await trip('2026-12-03');
    const rejected = await send(30, id);
    await decide(rejected, 'reject');
    await sendAndPay(100, id);
    expect(await tripStatus(id)).toBe('closed');
    await run('hr_expense_report', 'reopen_expense_report', rejected);
    await run('hr_expense_report', 'submit_expense_report', rejected);
    expect(await row('hr_expense_request', id)).toMatchObject({ status: 'closed', reported_amount: 130 });
    await decide(rejected, 'approve');
    await pay(rejected);
    expect((await row('hr_expense_report', rejected)).status).toBe('paid');
    expect(await tripStatus(id)).toBe('closed');
  });

  it('somebody else\'s closed trip takes none, from an administrator either, and stays Closed', async () => {
    const id = await closedTrip(other);
    const attempt = (token: string, expenseId: string) =>
      call(token, 'POST', `/actions/hr_expense/submit_trip_for_reimbursement/${expenseId}`, { params: { hr_expense_request: id } });
    const mine = await attempt(traveler.token, await expense(10));
    expect([mine.status, mine.body.error?.code]).toEqual([404, 'RECORD_NOT_FOUND']);
    const own = (await call(admin, 'POST', '/data/hr_expense', { name: 'Of the administrator', expense_date: '2026-12-02', category: 'travel', amount: 5 })).body;
    const theirs = await attempt(admin, own.id);
    expect([theirs.status, theirs.body.error?.message]).toEqual([400, 'The travel request chosen is not yours, or no longer exists.\nNothing was submitted.']);
    expect(await tripStatus(id)).toBe('closed');
  });

  it('a cancelled trip stays final', async () => {
    const id = await trip('2026-12-03');
    await run('hr_expense_request', 'cancel_expense_request', id);
    await expect(send(10, id)).rejects.toThrow(/is cancelled, so it takes no new expense report/);
    for (const token of [traveler.token, admin]) {
      for (const status of ['approved', 'closed']) expect((await call(token, 'PATCH', `/data/hr_expense_request/${id}`, { status })).status, status).toBeGreaterThanOrEqual(400);
    }
    expect(await tripStatus(id)).toBe('cancelled');
  });
});

describe('Cancel Trip, once a report of the trip is paid (#84)', () => {
  it('is refused, from an administrator too, and names Close Trip: the trip and its reports stay as they are', async () => {
    const id = await trip('2026-12-03');
    const waiting = await send(30, id);
    const paid = await sendAndPay(100, id);
    const { name } = await row('hr_expense_request', id);
    const refusal = `Travel request ${name} has an expense report that is already paid, so it can no longer be cancelled. To end the trip, use Close Trip.`;
    await expect(run('hr_expense_request', 'cancel_expense_request', id)).rejects.toThrow(refusal);
    for (const token of [traveler.token, admin]) {
      const { status, body } = await call(token, 'PATCH', `/data/hr_expense_request/${id}`, { status: 'cancelled' });
      expect([status, body.code, body.userMessage ?? body.error]).toEqual([409, 'RECORD_LOCKED', refusal]);
    }
    expect(await row('hr_expense_request', id)).toMatchObject({ status: 'approved', reported_amount: 130 });
    expect((await row('hr_expense_report', waiting)).status).toBe('submitted');
    expect((await row('hr_expense_report', paid)).status).toBe('paid');
    await run('hr_expense_request', 'close_expense_request', id);
    expect(await tripStatus(id)).toBe('closed');
  });

  it('goes through while its reports are in Draft, submitted, rejected or approved, or when another trip was paid', async () => {
    await closedTrip();
    for (const now of ['draft', 'submitted', 'rejected', 'approved'] as const) {
      const id = await trip('2026-12-03');
      const report = await send(30, id);
      if (now === 'draft') await decide(report, 'recall', traveler);
      if (now === 'rejected') await decide(report, 'reject');
      if (now === 'approved') await decide(report, 'approve');
      await run('hr_expense_request', 'cancel_expense_request', id);
      expect(await tripStatus(id), now).toBe('cancelled');
      expect((await row('hr_expense_report', report)).status).toBe(now);
    }
  });

  it('names the button as each language does', () => {
    for (const [locale, { objects, messages, hooks }] of localePacks as unknown as Array<[string, AnyRec]>) {
      const guard = (hooks ?? messages?.hooks)?.expense_request_decision_guard;
      if (locale === 'en') continue; // said above
      expect(guard.refusals.RECORD_LOCKED.reasons.paid.message, locale).toContain(objects.hr_expense_request._actions.close_expense_request.label);
    }
  });
});

describe('nothing else opens a closed trip', () => {
  it('not its status, written by the traveler or an administrator; finance cannot write it at all', async () => {
    const id = await closedTrip();
    for (const token of [traveler.token, admin]) {
      for (const values of [{ status: 'approved' }, { status: 'approved', notes: 'x' }]) {
        const { status, body } = await call(token, 'PATCH', `/data/hr_expense_request/${id}`, values);
        expect([status, body.code, body.userMessage ?? body.error]).toEqual([403, 'FORBIDDEN', REOPEN]);
      }
    }
    for (const { token } of [finance, accountant, other]) expect((await call(token, 'PATCH', `/data/hr_expense_request/${id}`, { status: 'approved' })).status).toBeGreaterThanOrEqual(400);
    for (const status of ['draft', 'submitted', 'cancelled']) expect((await call(admin, 'PATCH', `/data/hr_expense_request/${id}`, { status })).status, status).toBeGreaterThanOrEqual(400);
    expect(await tripStatus(id)).toBe('closed');
  });

  it('not an import, nor a change of several records at once', async () => {
    const id = await closedTrip();
    const { request_number } = await row('hr_expense_request', id);
    for (const token of [traveler.token, admin]) {
      for (const [key, writeMode] of [['id', 'update'], ['request_number', 'upsert']] as const) {
        const rows = [{ [key]: { id, request_number }[key], status: 'approved' }];
        const { body } = await call(token, 'POST', '/data/hr_expense_request/import', { format: 'json', rows, writeMode, matchFields: [key] });
        expect(body.results, writeMode).toEqual([expect.objectContaining({ ok: false, code: 'FORBIDDEN', error: REOPEN })]);
      }
      const many = { records: [{ id, data: { status: 'approved' } }] };
      expect((await call(token, 'POST', '/data/hr_expense_request/updateMany', many)).status).toBe(405);
      expect((await call(token, 'POST', '/data/hr_expense_request/batch', { operation: 'update', ...many })).status).toBe(405);
      expect(await tripStatus(id)).toBe('closed');
    }
  });

  it('not a report or an expense that is moved to it by hand', async () => {
    const id = await closedTrip();
    const loose = await expense(10);
    const [draft] = (await verify.actions.run('hr_expense', 'submit_for_reimbursement', { as: traveler.token, recordId: loose }) as AnyRec).reports;
    await decide(draft, 'recall', traveler);
    const [paid] = await verify.rows('hr_expense_report', { hr_expense_request: id });
    for (const token of [traveler.token, admin]) {
      await call(token, 'PATCH', `/data/hr_expense_report/${draft}`, { hr_expense_request: id });
      await call(token, 'PATCH', `/data/hr_expense/${loose}`, { hr_expense_report: paid!.id });
      expect((await row('hr_expense_report', draft)).hr_expense_request ?? null).toBeNull();
      expect((await row('hr_expense', loose)).hr_expense_report).toBe(draft);
    }
    expect((await call(traveler.token, 'POST', '/data/hr_expense_report', { name: 'By hand', hr_expense_request: id })).status).toBe(403);
    expect(await row('hr_expense_request', id)).toMatchObject({ status: 'closed', reported_amount: 100 });
  });

  it('a request that nobody approved is not filed as Closed, which a late report would make Approved', async () => {
    const values = { name: 'Never asked', destination: 'Beijing', start_date: '2026-12-01', end_date: '2026-12-03', estimated_amount: 9, status: 'closed' };
    const { status, body } = await call(traveler.token, 'POST', '/data/hr_expense_request', values);
    expect([status, body.code]).toEqual([403, 'FORBIDDEN']);
    await call(traveler.token, 'POST', '/data/hr_expense_request/import', { format: 'json', rows: [values] });
    expect(await verify.rows('hr_expense_request', { name: 'Never asked' })).toHaveLength(0);
    expect((await call(admin, 'POST', '/data/hr_expense_request', values)).status, 'nobody decides their own').toBe(403);
    const before = { ...values, owner_id: traveler.id };
    expect((await call(admin, 'POST', '/data/hr_expense_request', before)).status, 'an administrator brings in the trips of before, of somebody else').toBeLessThan(300);
  });
});

describe('Close Trip', () => {
  const close = ((stack as AnyRec).actions as AnyRec[]).find((a) => a.name === 'close_expense_request')!;

  it('is offered to the traveler of an Approved trip only', () => {
    const offered = (record: AnyRec): boolean => conditionHolds(verify, String(close.visible.source).replaceAll('current_user', 'vars.reader'), { reader: { id: 'me' }, record });
    expect(offered({ owner_id: 'me', status: 'approved' })).toBe(true);
    for (const status of ['draft', 'submitted', 'rejected', 'cancelled', 'closed']) expect(offered({ owner_id: 'me', status }), status).toBe(false);
    expect(offered({ owner_id: 'somebody', status: 'approved' })).toBe(false);
  });

  it('names the trip, and asks first what closing does, naming the button that still takes an expense', () => {
    const LABEL: Record<string, string> = { en: 'Close Trip', 'zh-CN': '结束出差', 'ja-JP': '出張を完了', 'es-ES': 'Cerrar viaje' };
    expect(localePacks.map(([locale]) => locale).sort()).toEqual(Object.keys(LABEL).sort());
    for (const [locale, { objects }] of localePacks) {
      const { label, confirmText } = objects.hr_expense_request._actions.close_expense_request;
      expect(label, locale).toBe(LABEL[locale]);
      expect(confirmText, locale).toContain(objects.hr_expense._actions.submit_trip_for_reimbursement.label);
      expect(confirmText, locale).toContain(objects.hr_expense_request.fields.status.options.approved);
      if (locale === 'en') expect([close.label, close.confirmText]).toEqual([label, { dialect: 'template', source: confirmText }]);
    }
  });
});
