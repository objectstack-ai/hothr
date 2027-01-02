// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { MCPServerPlugin } from '@objectstack/mcp';
import { bootStackOnce, type VerifyStack } from '@objectstack/verify';
import artifact from '../objectstack.config';
import { BOOT, signUpPerson, systemUpdate, type Person } from './helpers/verify-stack';

/**
 * An expense of 0, or dated in the future, is refused (hothr#147).
 *
 *   - 0.01 is the smallest amount, and the latest day is today in UTC+14, as for Paid On.
 *   - Each is judged only when its own value is new or changes, so an older expense stays editable.
 *   - The same for a worker's expense, an import and an assistant.
 */
type Rec = Record<string, any>;
const HOUR = 60 * 60 * 1000;
const ZERO: Record<string, string> = {
  en: 'Amount cannot be 0. Enter what was paid.',
  'zh-CN': '金额不能为 0。请填写实际支付的金额。',
  'ja-JP': '金額に 0 は指定できません。実際に支払った金額を入力してください。',
  'es-ES': 'El importe no puede ser 0. Indique lo que se pagó.',
};
const FUTURE: Record<string, string> = {
  en: 'Date cannot be in the future. Enter the day the money was spent, also when it was paid in advance.',
  'zh-CN': '日期不能晚于今天。请填写实际花钱的日期，预付的也填付款的那天。',
  'ja-JP': '日付を未来の日にすることはできません。実際にお金を使った日を入力してください。前払いの場合も、支払った日です。',
  'es-ES': 'La fecha no puede ser futura. Indique el día en que se gastó el dinero, también si se pagó por adelantado.',
};

let verify: VerifyStack;
let spender: Person;
let sam: string; // a worker without an account, whose filer is the spender
let k = 0;

const call = async (method: string, path: string, body: Rec, locale = 'en'): Promise<{ status: number; body: Rec }> => {
  const res = await verify.raw(`/api/v1${path}`, {
    method,
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', authorization: `Bearer ${spender.token}`, 'accept-language': locale },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: (await res.json()) as Rec };
};
const taxi = (extra: Rec = {}): Rec => ({ name: `Zero taxi ${++k}`, expense_date: '2026-11-02', category: 'travel', amount: 40, ...extra });
const create = (extra: Rec = {}, locale = 'en') => call('POST', '/data/hr_expense', taxi(extra), locale);
const change = (id: string, patch: Rec, locale = 'en') => call('PATCH', `/data/hr_expense/${id}`, patch, locale);
const stored = async (id: string): Promise<Rec> => (await verify.rows('hr_expense', { id }))[0]!;
const made = async (extra: Rec = {}): Promise<Rec> => {
  const res = await create(extra);
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return stored(res.body.id as string);
};
/** An expense from before the rule: the two values put in the database, past the engine. */
const older = async (patch: Rec): Promise<string> => {
  const { id } = await made();
  const ql = verify.kernel.getService<Rec>('objectql');
  await ql.getDriverForObject('hr_expense').update('hr_expense', id, patch);
  expect(await stored(id), 'anti-phantom: the older value is in the row').toMatchObject(patch);
  return id;
};
/** The calendar day at `instant` for a person `hours` ahead of UTC. */
const dayAt = (instant: number, hours: number): string => new Date(instant + hours * HOUR).toISOString().slice(0, 10);
const inThreeDays = (): string => dayAt(Date.now(), 72);
const refused = (sentence: string, field: string) => [400, 'VALIDATION_FAILED', sentence, [field]];
const said = ({ status, body }: { status: number; body: Rec }) => [status, body.code, body.error, (body.fields as Rec[] | undefined)?.map((f) => f.field)];

beforeAll(async () => {
  verify = await bootStackOnce(artifact, { ...BOOT, extraPlugins: [...(BOOT.extraPlugins ?? []), new MCPServerPlugin()] });
  const person = (name: string, ...positions: string[]) => signUpPerson(verify, `${name}@zero-and-future.test`, { name, positions: ['hr_employee', ...positions] });
  const manager = await person('manager');
  const hr = await person('hr', 'hr_specialist');
  spender = await person('spender');
  await systemUpdate(verify, 'sys_user', { id: spender.id, manager_id: manager.id });
  const employee = async (doc: Rec): Promise<string> => {
    const res = await verify.apiAs(hr.token, 'POST', '/data/hr_employee', { hire_date: '2025-01-06', ...doc });
    expect(res.status, await res.clone().text()).toBe(201);
    return String(((await res.json()) as Rec).id);
  };
  await employee({ employee_number: 'Z1', name: 'Spender', user: spender.id });
  sam = await employee({ employee_number: 'Z2', name: 'Sam', manager: manager.id, expense_filer: spender.id });
}, 180_000);
afterEach(() => { vi.useRealTimers(); });

describe('an amount of 0 is refused', () => {
  it('on a new expense and on a change, on the amount, in the person\'s language', async () => {
    const { id } = await made();
    for (const [locale, sentence] of Object.entries(ZERO)) {
      expect(said(await create({ name: 'Zero new', amount: 0 }, locale)), locale).toEqual(refused(sentence, 'amount'));
      expect(said(await change(id, { amount: 0 }, locale)), locale).toEqual(refused(sentence, 'amount'));
    }
    expect(said(await create({ name: 'Zero new', amount: '0.00' })), 'as text').toEqual(refused(ZERO.en!, 'amount'));
    expect(said(await create({ name: 'Zero new', amount: 0.000000001 })), 'what the decimals let through as 0').toEqual(refused(ZERO.en!, 'amount'));
    expect(await verify.rows('hr_expense', { name: 'Zero new' })).toHaveLength(0);
    expect((await stored(id)).amount).toBe(40);
  });

  it('0.01 is saved, also beside an original amount that is worth less', async () => {
    expect((await made({ amount: 0.01 })).amount).toBe(0.01);
    expect(await made({ amount: 0.01, original_amount: 0.5, original_currency: 'JPY' })).toMatchObject({ amount: 0.01, original_amount: 0.5 });
  });

  it('an amount below 0 is refused as before', async () => {
    const res = await create({ amount: -5 });
    expect([res.status, res.body.code, (res.body.fields as Rec[]).map((f) => f.field)]).toEqual([400, 'VALIDATION_FAILED', ['amount']]);
    expect(res.body.error).not.toBe(ZERO.en);
  });
});

describe('a date in the future is refused', () => {
  it('on a new expense and on a change, on the date, in the person\'s language', async () => {
    const { id } = await made();
    for (const [locale, sentence] of Object.entries(FUTURE)) {
      expect(said(await create({ name: 'Future new', expense_date: inThreeDays() }, locale)), locale).toEqual(refused(sentence, 'expense_date'));
      expect(said(await change(id, { expense_date: '2099-01-01' }, locale)), locale).toEqual(refused(sentence, 'expense_date'));
    }
    expect(await verify.rows('hr_expense', { name: 'Future new' })).toHaveLength(0);
    expect((await stored(id)).expense_date).toBe('2026-11-02');
  });

  it('today is taken in UTC, 12 hours behind it and 14 ahead, and so is a day long ago', async () => {
    for (const day of [dayAt(Date.now(), 0), dayAt(Date.now(), -12), dayAt(Date.now(), 14), '2019-02-28']) {
      expect((await made({ expense_date: day })).expense_date).toBe(day);
    }
  });

  it('the next day is taken from 10:00 UTC, when it begins in UTC+14, and not a minute earlier', async () => {
    const midnight = Date.parse(`${dayAt(Date.now(), 0)}T00:00:00.000Z`);
    const [tomorrow, dayAfter] = [dayAt(midnight, 24), dayAt(midnight, 48)];
    vi.useFakeTimers({ toFake: ['Date'], now: midnight + 10 * HOUR - 60_000 });
    expect(said(await create({ expense_date: tomorrow })), '09:59 UTC').toEqual(refused(FUTURE.en!, 'expense_date'));
    vi.setSystemTime(midnight + 10 * HOUR);
    expect(said(await create({ expense_date: dayAfter })), '10:00 UTC, the day after that').toEqual(refused(FUTURE.en!, 'expense_date'));
    expect((await made({ expense_date: tomorrow })).expense_date).toBe(tomorrow);
  });
});

describe('whoever files, and however', () => {
  it('a worker\'s expense', async () => {
    expect(said(await create({ filed_for: sam, amount: 0 }))).toEqual(refused(ZERO.en!, 'amount'));
    expect(said(await create({ filed_for: sam, expense_date: inThreeDays() }))).toEqual(refused(FUTURE.en!, 'expense_date'));
    expect(await made({ filed_for: sam, amount: 0.01 })).toMatchObject({ amount: 0.01, filed_for: sam });
  });

  it('an import, row by row', async () => {
    const rows = [taxi({ name: 'Import zero', amount: '0' }), taxi({ name: 'Import future', expense_date: inThreeDays() }), taxi({ name: 'Import fine', amount: '0.01' })];
    const res = await call('POST', '/data/hr_expense/import', { format: 'json', rows });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect((res.body.results as Rec[]).map((r) => [r.ok, r.field, r.error])).toEqual([
      [false, 'amount', ZERO.en], [false, 'expense_date', FUTURE.en], [true, undefined, undefined],
    ]);
  });

  it('an assistant', async () => {
    const ask = async (extra: Rec): Promise<string> =>
      JSON.stringify((await call('POST', '/mcp', { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'create_record', arguments: { objectName: 'hr_expense', data: taxi({ source: 'agent', ...extra }) } } })).body);
    expect(await ask({ name: 'Agent zero', amount: 0 })).toContain(ZERO.en);
    expect(await ask({ name: 'Agent future', expense_date: inThreeDays() })).toContain(FUTURE.en);
    await ask({ name: 'Agent fine', amount: 0.01 });
    expect(await verify.rows('hr_expense', { name: 'Agent zero' })).toHaveLength(0);
    expect(await verify.rows('hr_expense', { name: 'Agent future' })).toHaveLength(0);
    expect(await verify.rows('hr_expense', { name: 'Agent fine' })).toHaveLength(1);
  });
});

describe('an older expense of 0 or with a future date', () => {
  it('gets another description, also when the form sends the old value along', async () => {
    const id = await older({ amount: 0, expense_date: '2099-01-01' });
    expect((await change(id, { name: 'Older, described' })).status).toBe(200);
    expect((await change(id, { name: 'Older, all sent', amount: 0, expense_date: '2099-01-01' })).status).toBe(200);
    expect(await stored(id)).toMatchObject({ name: 'Older, all sent', amount: 0, expense_date: '2099-01-01' });
  });

  it('can be corrected one value at a time, and not to another wrong one', async () => {
    const id = await older({ amount: 0, expense_date: '2099-01-01' });
    expect(said(await change(id, { expense_date: '2099-01-02' }))).toEqual(refused(FUTURE.en!, 'expense_date'));
    expect((await change(id, { amount: 12.5 })).status).toBe(200);
    expect(said(await change(id, { amount: 0 }))).toEqual(refused(ZERO.en!, 'amount'));
    expect((await change(id, { expense_date: '2026-11-02' })).status).toBe(200);
    expect(await stored(id)).toMatchObject({ amount: 12.5, expense_date: '2026-11-02' });
  });

  it('is still submitted, as before', async () => {
    const id = await older({ amount: 0, expense_date: '2099-01-01' });
    const sent = (await verify.actions.run('hr_expense', 'submit_for_reimbursement', { as: spender.token, recordId: id })) as Rec;
    expect((await verify.rows('hr_expense_report', { id: sent.reports[0] }))[0]).toMatchObject({ status: 'submitted', total_amount: 0 });
    expect((await stored(id)).status).toBe('submitted');
  });
});
