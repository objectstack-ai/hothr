// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { describe, it, expect, beforeAll } from 'vitest';
import type { VerifyStack } from '@objectstack/verify';
import stack from './helpers/composed-stack';
import { hothrStack, signUpPerson, systemUpdate, type Person } from './helpers/verify-stack';

/**
 * The amount and the currency on a receipt in another currency (hothr#87).
 *
 * They stand beside Amount for whoever checks the receipt. Amount is what is paid back, and no
 * total reads the other two. Every sentence and number below is the card's or is written out here.
 */

type Rec = Record<string, any>;
let verify: VerifyStack;
let manager: Person;
let spender: Person;
let accountant: Person;
let k = 0;

const NEEDS_CURRENCY: Record<string, string> = {
  en: 'Original Amount needs its currency. Choose the Original Currency on the receipt, such as EUR.',
  'zh-CN': '填写原币金额时，需要同时选择票据上的原币币种，例如 EUR。',
  'ja-JP': '原通貨の金額には通貨が必要です。領収書の原通貨（EUR など）を選んでください。',
  'es-ES': 'El importe original necesita su moneda. Elija la moneda original del recibo, por ejemplo, EUR.',
};
const NEITHER = { original_amount: null, original_currency: null };

beforeAll(async () => {
  verify = await hothrStack();
  manager = await signUpPerson(verify, 'manager@original-amount.test', { name: 'Original Manager', positions: ['hr_employee'] });
  spender = await signUpPerson(verify, 'spender@original-amount.test', { name: 'Original Spender', positions: ['hr_employee'] });
  accountant = await signUpPerson(verify, 'accountant@original-amount.test', { name: 'Original Accountant', positions: ['hr_expense_accountant'] });
  await systemUpdate(verify, 'sys_user', { id: spender.id, manager_id: manager.id });
}, 180_000);

const call = async (token: string, method: string, path: string, body?: Rec, locale = 'en'): Promise<{ status: number; body: any }> => {
  const res = await verify.raw(`/api/v1${path}`, {
    method,
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, 'accept-language': locale },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  return { status: res.status, body: await res.json() };
};
const hotel = (extra: Rec = {}): Rec => ({ name: `Original hotel ${++k}`, expense_date: '2026-11-02', category: 'lodging', amount: 100, ...extra });
const create = (extra: Rec = {}, locale = 'en') => call(spender.token, 'POST', '/data/hr_expense', hotel(extra), locale);
const change = (id: string, patch: Rec, token = spender.token) => call(token, 'PATCH', `/data/hr_expense/${id}`, patch);
const stored = async (id: string): Promise<Rec> => (await verify.rows('hr_expense', { id }))[0]!;
const made = async (extra: Rec = {}): Promise<Rec> => {
  const res = await create(extra);
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return stored(res.body.id as string);
};

describe('the amount on a receipt in another currency', () => {
  it('100 with 12.50 EUR is saved, and the approver, the accountant and the export have both', async () => {
    const { id } = await made({ original_amount: 12.5, original_currency: 'EUR' });
    const second = await made({ amount: 20 });
    const sent = (await verify.actions.run('hr_expense', 'submit_for_reimbursement', { as: spender.token, recordId: id })) as Rec;
    const both = { amount: 100, original_amount: 12.5, original_currency: 'EUR' };
    for (const who of [manager, accountant]) {
      const seen = await call(who.token, 'GET', `/data/hr_expense/${id}`);
      expect(seen.status).toBe(200);
      expect(seen.body.record).toMatchObject(both);
    }
    const [report] = await verify.rows('hr_expense_report', { id: sent.reports[0] });
    expect(report, 'the original amount is in no total').toMatchObject({ total_amount: 100, reimbursable_amount: 100 });
    const file = (await call(accountant.token, 'GET', '/data/hr_expense/export?format=json')).body as Rec[];
    expect(file.some((row) => JSON.stringify(row).includes('"EUR"') && Object.values(row).includes(12.5))).toBe(true);
    expect(await stored(second.id), 'an expense without them').toMatchObject(NEITHER);
  });

  it('12.50 without a currency is refused in the caller\'s language, and nothing is saved', async () => {
    for (const [locale, sentence] of Object.entries(NEEDS_CURRENCY)) {
      for (const original_currency of [undefined, null, '']) {
        const name = `Original refused ${locale} ${String(original_currency)}`;
        const res = await create({ name, original_amount: 12.5, original_currency }, locale);
        expect([res.status, res.body.code, res.body.error], name).toEqual([400, 'VALIDATION_FAILED', sentence]);
        expect(await verify.rows('hr_expense', { name })).toHaveLength(0);
      }
    }
  });

  it('XX1 is no currency, and neither is eur', async () => {
    for (const original_currency of ['XX1', 'eur']) {
      const name = `Original refused ${original_currency}`;
      expect((await create({ name, original_amount: 12.5, original_currency })).status, original_currency).toBe(400);
      expect(await verify.rows('hr_expense', { name })).toHaveLength(0);
    }
  });

  it('a currency alone, which the form fills in, is emptied and the expense is saved', async () => {
    expect(await made({ original_currency: 'USD' })).toMatchObject({ amount: 100, ...NEITHER });
  });

  it('a change is judged with what is stored: no amount, no currency; an amount keeps its currency', async () => {
    const { id } = await made({ original_amount: 12.5, original_currency: 'EUR' });
    const refused = await change(id, { original_currency: null });
    expect([refused.status, refused.body.error]).toEqual([400, NEEDS_CURRENCY.en]);
    expect((await change(id, { original_amount: 13 })).status).toBe(200);
    expect(await stored(id)).toMatchObject({ original_amount: 13, original_currency: 'EUR' });
    expect((await change(id, { original_amount: null })).status).toBe(200);
    expect(await stored(id)).toMatchObject(NEITHER);
  });

  it('10.125 KWD is saved as the receipt has it; Amount keeps two decimals', async () => {
    expect(await made({ original_amount: 10.125, original_currency: 'KWD' })).toMatchObject({ original_amount: 10.125, original_currency: 'KWD' });
    expect((await create({ amount: 10.125, original_amount: 10.125, original_currency: 'KWD' })).status).toBe(400);
  });

  it('once the report is sent nobody changes either, an administrator included', async () => {
    const { id } = await made({ original_amount: 12.5, original_currency: 'EUR' });
    await verify.actions.run('hr_expense', 'submit_for_reimbursement', { as: spender.token, recordId: id });
    for (const token of [spender.token, await verify.signIn()]) {
      for (const patch of [{ original_amount: 13 }, { original_currency: 'GBP' }, { original_amount: null }]) {
        const res = await change(id, patch, token);
        expect([res.status, res.body.code], JSON.stringify(patch)).toEqual([409, 'RECORD_LOCKED']);
      }
    }
    expect(await stored(id)).toMatchObject({ original_amount: 12.5, original_currency: 'EUR' });
  });

  it('an import saves both, and refuses only the row with the amount alone', async () => {
    const rows = [
      hotel({ name: 'Original import a', original_amount: '12.50', original_currency: 'EUR' }),
      hotel({ name: 'Original import b', original_amount: '12.50' }),
      hotel({ name: 'Original import c' }),
    ];
    const res = await call(spender.token, 'POST', '/data/hr_expense/import', { format: 'json', rows });
    expect(res.status).toBe(200);
    expect((res.body.results as Rec[]).map((r) => r.ok)).toEqual([true, false, true]);
    expect(res.body.results[1].error).toBe(NEEDS_CURRENCY.en);
    expect((await verify.rows('hr_expense', { name: 'Original import a' }))[0]).toMatchObject({ amount: 100, original_amount: 12.5, original_currency: 'EUR' });
    expect(await verify.rows('hr_expense', { name: 'Original import b' })).toHaveLength(0);
  });

  it('is shown in the currency on the receipt, and not in the organization\'s', () => {
    const expense = ((stack as Rec).objects as Rec[]).find((o) => o.name === 'hr_expense')!;
    expect(expense.fields.original_amount.currencyConfig).toMatchObject({ currencyMode: 'record', currencyField: 'original_currency' });
  });

  it('no figure reads the original amount', () => {
    const datasets = (stack as Rec).datasets as Rec[];
    expect(datasets.length, 'anti-phantom: there are figures').toBeGreaterThan(0);
    expect(JSON.stringify(datasets)).not.toContain('original_');
  });
});
