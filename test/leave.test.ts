// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { beforeAll, describe, expect, it } from 'vitest';
import type { VerifyStack } from '@objectstack/verify';
import { hothrStack, signUpPerson, systemUpdate, type Person } from './helpers/verify-stack';

/**
 * The worked example of docs/phases/04/design.md, as far as the prototype goes. The numbers are those of the design.
 * Eve is a second HR person. Nothing here depends on the day it runs, except `started`.
 */
type Rec = Record<string, any>;
type Who = Person | string;
let verify: VerifyStack;
let admin: string;
const P: Record<string, Person> = {};
const E: Record<string, string> = {};
const T: Record<string, string> = {};

const call = async (who: Who, method: string, path: string, body?: unknown) => {
  const answer = await verify.apiAs(typeof who === 'string' ? who : who.token, method, path, body as never);
  return { status: answer.status, body: (await answer.json().catch(() => ({}))) as Rec };
};
const said = (answer: { status: number; body: Rec }): string | number =>
  (answer.status < 300 ? answer.status : `${answer.status} ${answer.body.error?.message ?? answer.body.message ?? answer.body.error ?? ''}`);
const row = async (object: string, id: string): Promise<Rec> => (await verify.rows(object, { id }))[0]!;
const until = async <T>(read: () => Promise<T | undefined | null | false>): Promise<T> => {
  for (let i = 0; i < 100; i++) {
    const found = await read();
    if (found) return found;
    await new Promise((done) => setTimeout(done, 50));
  }
  throw new Error(`nothing came of ${read}`);
};
const create = async (who: Who, object: string, doc: Rec): Promise<string> => {
  const answer = await call(who, 'POST', `/data/${object}`, doc);
  expect(answer.status, JSON.stringify(answer.body)).toBe(201);
  return String(answer.body.id);
};
const patch = async (who: Who, object: string, id: string, doc: Rec) => said(await call(who, 'PATCH', `/data/${object}/${id}`, doc));
const ask = (who: Who, doc: Rec) => create(who, 'hr_leave_request', doc);
const pending = (id: string) => until(async () => (await verify.rows('sys_approval_request', { record_id: id, status: 'pending' }))[0] as Rec | undefined);
const send = async (who: Who, id: string) => {
  const answer = await patch(who, 'hr_leave_request', id, { status: 'submitted' });
  if (answer === 200) await pending(id);
  return answer;
};
const decide = async (who: Who, id: string, decision = 'approve') => {
  const request = await pending(id);
  const answer = said(await call(who, 'POST', `/approvals/requests/${request.id}/${decision}`, { comment: 'Seen' }));
  if (answer === 200) await until(async () => (await row('hr_leave_request', id)).status !== 'submitted');
  return answer;
};
const asked = async (id: string) => {
  const who = String((await pending(id)).pending_approvers);
  return Object.entries(P).filter(([, person]) => who.includes(person.id)).map(([name]) => name);
};
const grant = async (who: Who, params: Rec) => {
  const answer = await call(who, 'POST', '/actions/hr_leave_balance/grant_leave', { params: { leave_type: T.annual, types: ['full_time', 'part_time', 'temporary', 'intern'], ...params } });
  return answer.status === 200 ? answer.body.data ?? answer.body : said(answer);
};
const balanceOf = async (name: string, from: string): Promise<Rec> => (await verify.rows('hr_leave_balance', { employee: E[name], starts_on: from }))[0]!;
const left = async (name: string, from = '2027-01-01') => {
  const { id } = await balanceOf(name, from);
  const { record } = (await call(admin, 'GET', `/data/hr_leave_balance/${id}`)).body;
  return { approved: Number(record.taken ?? 0), waiting: Number(record.waiting ?? 0), remaining: Number(record.remaining) };
};
const reads = async (who: Who, object: string, id: string) => (await call(who, 'GET', `/data/${object}/${id}`)).status;

beforeAll(async () => {
  verify = await hothrStack();
  admin = await verify.signIn();
  for (const [name, ...positions] of [['omar', 'hr_finance_manager'], ['dana', 'hr_specialist'], ['eve', 'hr_specialist'], ['mark'], ['li'], ['ruth', 'hr_expense_accountant']] as string[][]) {
    P[name!] = await signUpPerson(verify, `${name}@leave.test`, { name: name!, positions: ['hr_employee', ...positions] });
  }
  for (const [name, manager] of [['dana', 'omar'], ['eve', 'omar'], ['mark', 'omar'], ['li', 'mark'], ['ruth', 'omar']]) {
    await systemUpdate(verify, 'sys_user', { id: P[name!]!.id, manager_id: P[manager!]!.id });
  }
  let number = 0;
  for (const name of ['omar', 'dana', 'eve', 'mark', 'li', 'ruth', 'sam', 'ana']) {
    E[name] = await create(admin, 'hr_employee', { employee_number: `L${++number}`, name, hire_date: '2025-01-06', ...(P[name] ? { user: P[name].id } : { manager: P.mark!.id }) });
  }
  const worked = '09:00-18:00';
  const calendar = await create(admin, 'sys_work_calendar', {
    code: 'std', name: 'Company', timezone: 'UTC', is_default: true, maintained_from: '2026-01-01', maintained_through: '2028-12-31',
    monday_periods: worked, tuesday_periods: worked, wednesday_periods: worked, thursday_periods: worked, friday_periods: worked,
  });
  for (const day of ['08', '09', '10', '11', '12']) await create(admin, 'sys_work_calendar_exception', { calendar, date: `2027-02-${day}`, kind: 'off' });
  await create(admin, 'sys_work_calendar_exception', { calendar, date: '2027-02-06', kind: 'on', periods: worked });
  // Examples that the app comes with.
  T.annual = (await verify.rows('hr_leave_type', { name: 'Annual Leave' }))[0]!.id;
  T.sick = (await verify.rows('hr_leave_type', { name: 'Sick Leave' }))[0]!.id;
  T.parental = await create(P.dana!, 'hr_leave_type', { name: 'Parental Leave', uses_balance: false, count_by: 'calendar' });
}, 180_000);

describe('leave, in the order of the worked example', () => {
  const made: Record<string, string> = {};

  it('1: HR grants a year, and not to themselves', async () => {
    expect(await grant(P.dana!, { starts_on: '2027-01-01', granted: 10 })).toMatchObject({ made: 7, kept: 0, self: 1, other: 0 });
    expect(await grant(P.dana!, { starts_on: '2027-01-01', granted: 10 })).toMatchObject({ made: 0, kept: 7, self: 1 });
    expect(await grant(P.li!, { starts_on: '2029-01-01', granted: 10 })).toMatch(/^403/);
    const own = { leave_type: T.annual, starts_on: '2027-01-01', ends_on: '2027-12-31', granted: 10 };
    expect(said(await call(P.dana!, 'POST', '/data/hr_leave_balance', { ...own, employee: E.dana }))).toMatch(/^403 Nobody changes their own leave balance/);
    await create(admin, 'hr_leave_balance', { ...own, employee: E.dana });
    expect(await patch(P.dana!, 'hr_leave_balance', (await balanceOf('li', '2027-01-01')).id, { granted: 5 })).toBe(200);
  });

  it('2, 3: days without weekends and holidays, and no more than remain', async () => {
    made.february = await ask(P.li!, { leave_type: T.annual, start_date: '2027-02-05', starts_midday: true, end_date: '2027-02-15' });
    expect((await row('hr_leave_request', made.february)).days).toBe(2.5);
    expect(await send(P.li!, made.february)).toBe(200);
    expect(await asked(made.february)).toEqual(['mark']);
    expect(await decide(P.mark!, made.february)).toBe(200);
    expect(await left('li')).toEqual({ approved: 2.5, waiting: 0, remaining: 2.5 });
    made.march = await ask(P.li!, { leave_type: T.annual, start_date: '2027-03-01', end_date: '2027-03-03' });
    expect(await send(P.li!, made.march)).toMatch(/^409 This takes 3 days of Annual Leave, and 2.5 remain/);
    expect(await patch(P.li!, 'hr_leave_request', made.march, { end_date: '2027-03-02' })).toBe(200);
    expect(await send(P.li!, made.march)).toBe(200);
    expect(await left('li')).toEqual({ approved: 2.5, waiting: 2, remaining: 0.5 });
  });

  it('5, 6, 7: who decides', async () => {
    made.sam = await ask(P.dana!, { employee: E.sam, leave_type: T.sick, start_date: '2027-03-02', end_date: '2027-03-03' });
    expect(await send(P.dana!, made.sam)).toBe(200);
    expect(await asked(made.sam)).toEqual(['mark']);
    expect(await decide(P.dana!, made.sam)).toMatch(/^403/);
    const ana = await ask(P.dana!, { employee: E.ana, leave_type: T.parental, start_date: '2027-03-01', end_date: '2027-06-06' });
    expect((await row('hr_leave_request', ana)).days).toBe(98);
    const omar = await ask(P.omar!, { leave_type: T.sick, start_date: '2027-04-05', end_date: '2027-04-05' });
    expect(await send(P.omar!, omar)).toBe(200);
    expect(await asked(omar)).toEqual(['dana', 'eve']);
    const dana = await ask(P.dana!, { leave_type: T.annual, start_date: '2027-04-12', end_date: '2027-04-13' });
    expect(await send(P.dana!, dana)).toBe(200);
    expect(await asked(dana)).toEqual(['omar']);
    expect(said(await call(P.li!, 'POST', '/data/hr_leave_request', { employee: E.sam, leave_type: T.sick, start_date: '2027-04-05', end_date: '2027-04-06' }))).toMatch(/^403/);
  });

  it('8, 11: no overlap, and no change of the status outside the table', async () => {
    const overlap = await ask(P.li!, { leave_type: T.sick, start_date: '2027-03-02', end_date: '2027-03-04' });
    expect(await send(P.li!, overlap)).toMatch(/^409 This overlaps/);
    for (const who of [P.li!, P.dana!, admin]) {
      for (const status of ['draft', 'submitted', 'rejected']) {
        await patch(who, 'hr_leave_request', made.february!, { status });
        expect((await row('hr_leave_request', made.february!)).status, `${status}`).toBe('approved');
      }
      expect(await patch(who, 'hr_leave_request', made.march!, { status: 'approved' })).not.toBe(200);
    }
  });

  it('10: another manager reads what is not over', async () => {
    const over = await ask(P.li!, { leave_type: T.sick, start_date: '2026-03-02', end_date: '2026-03-02' });
    expect(await send(P.li!, over)).toBe(200);
    expect(await decide(P.mark!, over)).toBe(200);
    await systemUpdate(verify, 'sys_user', { id: P.li!.id, manager_id: P.ruth!.id });
    await until(async () => (await row('hr_leave_request', made.sam!)) && (await reads(P.ruth!, 'hr_leave_request', made.march!)) === 200);
    expect(await reads(P.ruth!, 'hr_leave_request', over)).toBe(404);
    expect(await reads(P.mark!, 'hr_leave_request', over)).toBe(200);
    await systemUpdate(verify, 'sys_user', { id: P.li!.id, manager_id: P.mark!.id });
    await until(async () => (await row('hr_leave_request', made.march!)).manager === P.mark!.id);
  });

  it('13: days carried over are moved on, and never more than remain', async () => {
    const next = { employee: E.mark, leave_type: T.annual, starts_on: '2028-01-01', ends_on: '2028-12-31' };
    const id = await create(P.dana!, 'hr_leave_balance', { ...next, carried: 3 });
    expect([(await left('mark')).remaining, (await left('mark', '2028-01-01')).remaining]).toEqual([7, 3]);
    expect(await patch(P.dana!, 'hr_leave_balance', id, { carried: 11 })).toMatch(/^409 Days that remain in the balance until [\d-]+: 10\./);
    expect(await patch(P.dana!, 'hr_leave_balance', id, { starts_on: '2028-02-01' })).toMatch(/never change/);
    expect(said(await call(P.dana!, 'POST', '/data/hr_leave_balance', { ...next, starts_on: '2028-04-01', ends_on: '2029-03-31' }))).toMatch(/^409 There is a balance/);
  });

  it('a balance from the recycle bin is judged like a new one', async () => {
    const bin = async (who: Who, id: string) => String((await call(who, 'DELETE', `/data/hr_leave_balance/${id}`)).body.recycleBinEntryId);
    const back = async (who: Who, entry: string) => said(await call(who, 'POST', `/data/hr_leave_balance/recycle-bin/${entry}/restore`, {}));
    const old = await balanceOf('mark', '2028-01-01');
    const entry = await bin(admin, old.id);
    expect((await left('mark')).remaining, 'the days are back').toBe(10);
    const doc = { employee: E.mark, leave_type: T.annual, starts_on: '2028-01-01', ends_on: '2028-12-31' };
    const other = await create(P.dana!, 'hr_leave_balance', { ...doc, granted: 1 });
    expect(await back(admin, entry)).toMatch(/There is a balance/);
    await bin(admin, other);
    expect(await back(admin, entry)).toBe(200);
    expect([(await left('mark')).remaining, (await left('mark', '2028-01-01')).remaining]).toEqual([7, 3]);
  });

  it('16: papers are for the employee and HR, also when somebody shares them by hand', async () => {
    const id = await ask(P.li!, { leave_type: T.sick, start_date: '2027-05-03', end_date: '2027-05-04' });
    expect(await send(P.li!, id)).toBe(200);
    const paper = await create(P.li!, 'hr_leave_document', { name: 'Medical note', leave_request: id });
    await verify.seed('sys_record_share', [{ object_name: 'hr_leave_document', record_id: paper, recipient_type: 'user', recipient_id: P.mark!.id, access_level: 'read', source: 'manual' }]);
    for (const [name, status] of [['li', 200], ['dana', 200], ['mark', 404], ['omar', 404], ['ruth', 404]] as const) expect(await reads(P[name]!, 'hr_leave_document', paper), name).toBe(status);
    expect(await reads(P.mark!, 'hr_leave_request', id)).toBe(200);
    expect(said(await call(P.li!, 'DELETE', `/data/hr_leave_document/${paper}`))).toMatch(/^403/);
    expect(said(await call(P.dana!, 'DELETE', `/data/hr_leave_document/${paper}`))).toBe(200);
    const own = await ask(P.dana!, { leave_type: T.sick, start_date: '2027-05-03', end_date: '2027-05-03' });
    const hers = await create(P.dana!, 'hr_leave_document', { name: 'Medical note', leave_request: own });
    expect(await send(P.dana!, own)).toBe(200);
    expect(said(await call(P.dana!, 'DELETE', `/data/hr_leave_document/${hers}`))).toMatch(/^403/);
  });

  it('a request opens for who decides it and not for whom it is shared with by hand', async () => {
    const id = await ask(P.li!, { leave_type: T.sick, start_date: '2027-06-07', end_date: '2027-06-07' });
    const away = { delegator_id: P.mark!.id, delegate_id: P.ruth!.id, valid_from: '2026-01-01T00:00:00Z', valid_until: '2036-01-01T00:00:00Z', reason: 'Away' };
    const delegation = await create(P.mark!, 'sys_approval_delegation', away);
    expect(await send(P.li!, id)).toBe(200);
    expect(await asked(id)).toEqual(['ruth']);
    await verify.seed('sys_record_share', [{ object_name: 'hr_leave_request', record_id: id, recipient_type: 'user', recipient_id: P.omar!.id, access_level: 'read', source: 'manual' }]);
    expect(await reads(P.omar!, 'hr_leave_request', id)).toBe(404);
    expect(await reads(P.ruth!, 'hr_leave_request', id), 'the substitute, while it waits').toBe(200);
    expect(await decide(P.ruth!, id)).toBe(200);
    await call(P.mark!, 'DELETE', `/data/sys_approval_delegation/${delegation}`);
  });

  it('no days beside the balance: the type, another type, somebody else\'s draft, End Early', async () => {
    expect(await patch(P.dana!, 'hr_leave_type', T.annual!, { uses_balance: false })).toMatch(/^409 Leave of this type was asked for/);
    expect(await patch(P.dana!, 'hr_leave_type', T.sick!, { count_by: 'calendar' })).toMatch(/^409/);
    const id = await ask(P.ruth!, { leave_type: T.annual, start_date: '2027-07-05', end_date: '2027-07-06' });
    expect(await patch(admin, 'hr_leave_request', id, { end_date: '2027-07-07' })).toMatch(/^403/);
    expect(await patch(admin, 'hr_leave_request', id, { status: 'submitted' })).toMatch(/^403/);
    expect(await send(P.ruth!, id)).toBe(200);
    expect(said(await call(P.ruth!, 'POST', `/approvals/requests/${(await pending(id)).id}/recall`, {}))).toBe(200);
    await until(async () => (await row('hr_leave_request', id)).status === 'draft');
    expect(await patch(P.ruth!, 'hr_leave_request', id, { leave_type: T.sick, ends_midday: true })).toBe(200);
    expect(await send(P.ruth!, id)).toBe(200);
    expect(await left('ruth')).toEqual({ approved: 0, waiting: 0, remaining: 10 });
    expect(await decide(P.omar!, id)).toBe(200);
    expect(said(await call(P.dana!, 'POST', `/actions/hr_leave_request/end_leave_early/${id}`, { params: { end_date: '2027-07-06' } }))).toMatch(/^409|lies within/);
    const old = await create(P.dana!, 'hr_leave_type', { name: 'Old Leave', uses_balance: false, active: false });
    expect(said(await call(P.li!, 'POST', '/data/hr_leave_request', { leave_type: old, start_date: '2027-08-02', end_date: '2027-08-02' }))).toMatch(/^409 Old Leave is no longer used/);
  });

  it('9: a leave that has started', async () => {
    const day = (from: number) => new Date(Date.now() + from * 86_400_000).toISOString().slice(0, 10);
    const started = await ask(P.mark!, { leave_type: T.parental, start_date: day(-1), end_date: day(5) });
    expect(await send(P.mark!, started)).toBe(200);
    expect(await decide(P.omar!, started)).toBe(200);
    expect(await patch(P.mark!, 'hr_leave_request', started, { status: 'cancelled' })).toMatch(/^403 This leave has started/);
    expect(said(await call(P.dana!, 'POST', `/actions/hr_leave_request/end_leave_early/${started}`, { params: { end_date: day(1) } }))).toBe(200);
    expect((await row('hr_leave_request', started)).days).toBe(3);
  });
});
