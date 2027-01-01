// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import { describe, it, expect, beforeAll, afterEach, vi } from 'vitest';
import type { VerifyStack } from '@objectstack/verify';
import { hothrStack, signUpPerson, systemUpdate, type Person } from './helpers/verify-stack';

/**
 * What an expense holds and when it was paid (hothr#5).
 *
 *   - An amount has at most two decimals. Judged when the amount is written,
 *     so an older expense with more of them can still be changed elsewhere.
 *   - Paid By is always filled. Cleared, the expense left To Pay Back.
 *   - Paid On is not in the future. The latest day taken is today in UTC+14.
 *
 * Every sentence and number below is the card's or is written out here, never
 * read back from the app. On the shipped app booted by `@objectstack/verify`.
 */

type Rec = Record<string, any>;
let verify: VerifyStack;
let manager: Person;
let spender: Person;
let accountant: Person;
let k = 0;

const DECIMALS: Record<string, string> = {
  en: 'Amount can have at most two decimals.',
  'zh-CN': '金额最多两位小数。',
  'ja-JP': '金額は小数点以下2桁までです。',
  'es-ES': 'El importe admite como máximo dos decimales.',
};
const FUTURE: Record<string, string> = {
  en: 'Paid On cannot be in the future. Enter the day the payment was made.',
  'zh-CN': '付款日期不能晚于今天。请填写实际付款的日期。',
  'ja-JP': '支払日に未来の日付は指定できません。実際に支払った日を入力してください。',
  'es-ES': 'La fecha de «Pagado el» no puede ser futura. Indica el día en que se hizo el pago.',
};

beforeAll(async () => {
  verify = await hothrStack();
  manager = await signUpPerson(verify, 'manager@expense-entry-rules.test', { name: 'Rules Manager', positions: ['hr_employee'] });
  spender = await signUpPerson(verify, 'spender@expense-entry-rules.test', { name: 'Rules Spender', positions: ['hr_employee'] });
  accountant = await signUpPerson(verify, 'accountant@expense-entry-rules.test', { name: 'Rules Accountant', positions: ['hr_expense_accountant'] });
  await systemUpdate(verify, 'sys_user', { id: spender.id, manager_id: manager.id });
}, 180_000);

/** What a form, an import and an agent send: REST, in the caller's language. */
const call = async (as: Person, method: string, path: string, body: Rec, locale = 'en'): Promise<{ status: number; body: Rec }> => {
  const res = await verify.raw(`/api/v1${path}`, {
    method,
    headers: { 'content-type': 'application/json', authorization: `Bearer ${as.token}`, 'accept-language': locale },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: (await res.json()) as Rec };
};
const taxi = (extra: Rec = {}): Rec => ({ name: `Rules taxi ${++k}`, expense_date: '2026-11-02', category: 'travel', amount: 40, ...extra });
const create = (extra: Rec = {}, locale = 'en') => call(spender, 'POST', '/data/hr_expense', taxi(extra), locale);
const change = (id: string, patch: Rec, locale = 'en') => call(spender, 'PATCH', `/data/hr_expense/${id}`, patch, locale);
const made = async (extra: Rec = {}): Promise<Rec> => {
  const res = await create(extra);
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return stored(res.body.id as string);
};
const stored = async (id: string): Promise<Rec> => (await verify.rows('hr_expense', { id }))[0]!;
const report = async (id: string): Promise<Rec> => (await verify.rows('hr_expense_report', { id }))[0]!;
const submit = async (id: string): Promise<string> =>
  ((await verify.actions.run('hr_expense', 'submit_for_reimbursement', { as: spender.token, recordId: id })) as Rec).reports[0];
const decide = async (reportId: string, as: Person, action: 'approve' | 'recall'): Promise<void> => {
  const [request] = await verify.rows('sys_approval_request', { record_id: reportId, status: 'pending' });
  const res = await verify.apiAs(as.token, 'POST', `/approvals/requests/${request!.id}/${action}`, { comment: `${action} in test.` });
  expect(res.status, await res.clone().text()).toBe(200);
};
const importRows = async (rows: Rec[], extra: Rec = {}): Promise<Rec[]> => {
  const res = await call(spender, 'POST', '/data/hr_expense/import', { format: 'json', rows, ...extra });
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return res.body.results as Rec[];
};
/** A value that the rules refuse today, put in the row the way an older version left it: in the database, past the engine. */
const writeAsBefore = async (id: string, patch: Rec): Promise<void> => {
  const ql = verify.kernel.getService<Rec>('objectql');
  await ql.getDriverForObject('hr_expense').update('hr_expense', id, patch);
  expect(await stored(id), 'anti-phantom: the older value is in the row').toMatchObject(patch);
};

describe('an amount has at most two decimals', () => {
  it('10.999 and 0.005 are refused on the amount, typed or sent as text, and nothing is saved', async () => {
    for (const amount of [10.999, 0.005, 1.005, 0.0000001, '10.999']) {
      const name = `Rules refused ${String(amount)}`;
      const res = await create({ name, amount });
      expect([res.status, res.body.code, res.body.error], String(amount)).toEqual([400, 'VALIDATION_FAILED', DECIMALS.en]);
      expect((res.body.fields as Rec[]).map((f) => f.field), 'the form marks the amount').toEqual(['amount']);
      expect(await verify.rows('hr_expense', { name })).toHaveLength(0);
    }
  });

  it('1.1, 33.33 and 1,999.99 are saved as they are, and so are whole, large and added-up amounts', async () => {
    for (const amount of [1.1, 33.33, 1999.99, 0, 40, 4.35, 1.15, 1234567.89, 9999999999.99, 0.1 + 0.2, 1.1 + 2.2]) {
      expect((await made({ amount })).amount, String(amount)).toBeCloseTo(amount, 9);
    }
  });

  it('a change of the amount is judged too, in the caller\'s language', async () => {
    const { id } = await made({ amount: 33.33 });
    for (const [locale, sentence] of Object.entries(DECIMALS)) {
      const res = await change(id, { amount: 10.999 }, locale);
      expect([res.status, res.body.code, res.body.error], locale).toEqual([400, 'VALIDATION_FAILED', sentence]);
    }
    expect((await stored(id)).amount).toBe(33.33);
    expect((await change(id, { amount: 1999.99 })).status).toBe(200);
    expect((await stored(id)).amount).toBe(1999.99);
  });

  it('an amount raised from 33.33 to 40.001 is refused', async () => {
    const { id } = await made({ amount: 33.33 });
    const res = await change(id, { amount: 40.001 });
    expect([res.status, res.body.code, res.body.error]).toEqual([400, 'VALIDATION_FAILED', DECIMALS.en]);
    expect((await stored(id)).amount).toBe(33.33);
  });

  it('a large amount is held to the cent too: 99,999,999.995 is refused', async () => {
    const name = 'Rules refused large';
    const res = await create({ name, amount: 99999999.995 });
    expect([res.status, res.body.code, res.body.error]).toEqual([400, 'VALIDATION_FAILED', DECIMALS.en]);
    expect(await verify.rows('hr_expense', { name })).toHaveLength(0);
  });

  it('99.99 added up 100 times without rounding is saved', async () => {
    let amount = 0;
    for (let n = 0; n < 100; n += 1) amount += 99.99;
    expect(amount, 'anti-phantom: the sum is not exactly 9,999').not.toBe(9999);
    expect((await made({ amount })).amount).toBeCloseTo(9999, 9);
  });

  it('an import is judged row by row', async () => {
    const results = await importRows([taxi({ name: 'Rules import a', amount: '10.999' }), taxi({ name: 'Rules import b', amount: '33.33' })]);
    expect(results.map((r) => r.ok)).toEqual([false, true]);
    expect([results[0]!.field, results[0]!.error]).toEqual(['amount', DECIMALS.en]);
    expect(await verify.rows('hr_expense', { name: 'Rules import a' })).toHaveLength(0);
    expect((await verify.rows('hr_expense', { name: 'Rules import b' }))[0]).toMatchObject({ amount: 33.33, paid_by: 'employee' });
  });

  it('an expense saved with more decimals before the rule can be edited, sent and recalled; only a new amount must fit', async () => {
    const { id } = await made();
    await writeAsBefore(id, { amount: 10.999 });
    expect((await change(id, { name: 'Rules older, renamed' })).status, 'another field alone').toBe(200);
    expect((await change(id, { notes: 'Seen', amount: 10.999 })).status, 'a form that sends the amount back unchanged').toBe(200);
    expect(await stored(id)).toMatchObject({ name: 'Rules older, renamed', notes: 'Seen', amount: 10.999 });
    const reportId = await submit(id);
    expect((await report(reportId)).status).toBe('submitted');
    await decide(reportId, spender, 'recall');
    expect(await stored(id)).toMatchObject({ status: 'draft', amount: 10.999 });
    expect((await change(id, { amount: 10.998 })).status).toBe(400);
    expect((await change(id, { amount: 11 })).status).toBe(200);
  });
});

describe('Paid By is always filled', () => {
  it('an expense created without it, or with null, is paid by the employee', async () => {
    expect((await made()).paid_by).toBe('employee');
    expect((await made({ paid_by: null })).paid_by).toBe('employee');
    expect((await made({ paid_by: 'company' })).paid_by).toBe('company');
  });

  it('clearing it is refused in every language, and To Pay Back does not change', async () => {
    const { id } = await made({ amount: 33.33 });
    const reportId = await submit(id);
    await decide(reportId, spender, 'recall');
    expect(await report(reportId)).toMatchObject({ status: 'draft', total_amount: 33.33, reimbursable_amount: 33.33 });
    for (const [locale, label] of [['en', 'Paid By'], ['zh-CN', '付款方'], ['ja-JP', '支払者'], ['es-ES', 'Pagado por']] as const) {
      for (const empty of [null, '']) {
        const res = await change(id, { paid_by: empty }, locale);
        expect([res.status, res.body.code], `${locale} ${String(empty)}`).toEqual([400, 'VALIDATION_FAILED']);
        expect((res.body.fields as Rec[]).map((f) => [f.field, f.code])).toEqual([['paid_by', 'required']]);
        expect(res.body.error, 'the field is named in the caller\'s language').toContain(label);
      }
    }
    expect((await stored(id)).paid_by).toBe('employee');
    expect(await report(reportId)).toMatchObject({ total_amount: 33.33, reimbursable_amount: 33.33 });
  });

  it('an empty cell in an import is the employee on a new expense, and leaves an existing one as it is', async () => {
    const results = await importRows([taxi({ name: 'Rules blank a', paid_by: '' }), taxi({ name: 'Rules blank b', paid_by: null })]);
    expect(results.map((r) => r.ok)).toEqual([true, true]);
    for (const name of ['Rules blank a', 'Rules blank b']) expect((await verify.rows('hr_expense', { name }))[0]!.paid_by, name).toBe('employee');
    const { id } = await made({ name: 'Rules blank c', paid_by: 'company' });
    const [updated] = await importRows([{ name: 'Rules blank c', amount: 1.1, paid_by: '' }], { writeMode: 'update', matchFields: ['name'] });
    expect(updated, 'anti-phantom: the row was updated').toMatchObject({ ok: true, action: 'updated', id });
    expect(await stored(id)).toMatchObject({ amount: 1.1, paid_by: 'company' });
  });

  it('an older expense that reads empty is still sent, as the employee\'s, and is paid back', async () => {
    const { id } = await made({ amount: 1.1 });
    await writeAsBefore(id, { paid_by: null });
    const reportId = await submit(id);
    expect((await stored(id)).paid_by).toBe('employee');
    expect(await report(reportId)).toMatchObject({ status: 'submitted', reimbursable_amount: 1.1 });
  });
});

describe('Paid On is not in the future', () => {
  const HOUR = 60 * 60 * 1000;
  const approved = async (): Promise<string> => {
    const reportId = await submit((await made()).id);
    await decide(reportId, manager, 'approve');
    return reportId;
  };
  const markPaid = async (id: string, day: string, locale = 'en') => {
    const res = await call(accountant, 'POST', '/actions/hr_expense_report/mark_expense_report_paid', { recordId: id, params: { payment_date: day } }, locale);
    return { status: res.status, error: (res.body.error ?? {}) as Rec };
  };
  /** The calendar day at `instant` for a person `hours` ahead of UTC. */
  const dayAt = (instant: number, hours: number): string => new Date(instant + hours * HOUR).toISOString().slice(0, 10);

  afterEach(() => { vi.useRealTimers(); });

  it('2099-01-01 is refused in every language, and the report stays Approved and unpaid', async () => {
    const id = await approved();
    for (const [locale, sentence] of Object.entries(FUTURE)) {
      const res = await markPaid(id, '2099-01-01', locale);
      expect([res.status, res.error.code, res.error.message, res.error.userMessage], locale).toEqual([400, 'VALIDATION_FAILED', sentence, sentence]);
    }
    expect(await report(id)).toMatchObject({ status: 'approved', payment_date: null, payment_reference: null });
  });

  it('2099-01-01 with a payment reference is refused as well, and neither is kept', async () => {
    const id = await approved();
    const res = await call(accountant, 'POST', '/actions/hr_expense_report/mark_expense_report_paid',
      { recordId: id, params: { payment_date: '2099-01-01', payment_reference: 'TRF-2099' } });
    expect([res.status, res.body.error?.code, res.body.error?.message]).toEqual([400, 'VALIDATION_FAILED', FUTURE.en]);
    expect(await report(id)).toMatchObject({ status: 'approved', payment_date: null, payment_reference: null });
  });

  it('today is taken in UTC, 12 hours behind it and 14 ahead', async () => {
    for (const hours of [0, -12, 14]) {
      const id = await approved();
      const today = dayAt(Date.now(), hours);
      const res = await markPaid(id, today);
      expect(res.status, `UTC${hours}: ${JSON.stringify(res.error)}`).toBe(200);
      expect(await report(id)).toMatchObject({ status: 'paid', payment_date: today });
    }
  });

  it('the next day is taken from 10:00 UTC, when it begins in UTC+14, and not a minute earlier', async () => {
    const id = await approved();
    const midnight = `${dayAt(Date.now(), 0)}T00:00:00.000Z`;
    const tomorrow = dayAt(Date.parse(midnight), 24);
    const dayAfter = dayAt(Date.parse(midnight), 48);
    vi.useFakeTimers({ toFake: ['Date'], now: Date.parse(midnight) + 10 * HOUR - 60_000 });
    expect((await markPaid(id, tomorrow)).status, '09:59 UTC').toBe(400);
    vi.setSystemTime(Date.parse(midnight) + 10 * HOUR);
    expect((await markPaid(id, dayAfter)).status, '10:00 UTC, the day after that').toBe(400);
    expect((await report(id)).status).toBe('approved');
    expect((await markPaid(id, tomorrow)).status, '10:00 UTC').toBe(200);
    expect(await report(id)).toMatchObject({ status: 'paid', payment_date: tomorrow });
  });
});
