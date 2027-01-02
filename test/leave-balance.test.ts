// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { beforeAll, describe, expect, it } from 'vitest';
import type { VerifyStack } from '@objectstack/verify';
import { leaveStack } from '../src/leave';
import { hothrStack, signUpPerson, systemUpdate, type Person } from './helpers/verify-stack';

/**
 * Types, balances and the yearly grant (hothr#64). The people, steps and numbers are those of the worked
 * example in docs/phases/04/design.md: steps 1, 12, 13 and the grant of 15.
 */
type Rec = Record<string, any>;
type Who = Person | string;
let verify: VerifyStack;
let admin: string;
let annual: string;
const P: Record<string, Person> = {};
const E: Record<string, string> = {};
const ALL_TYPES = ['full_time', 'part_time', 'temporary', 'intern'];
const B = 'hr_leave_balance';

const call = async (who: Who, method: string, path: string, body?: unknown) => {
  const answer = await verify.apiAs(typeof who === 'string' ? who : who.token, method, path, body as never);
  return { status: answer.status, body: (await answer.json().catch(() => ({}))) as Rec };
};
const said = (answer: { status: number; body: Rec }): string =>
  `${answer.status} ${answer.status < 300 ? '' : answer.body.error?.message ?? answer.body.message ?? answer.body.error ?? ''}`.trim();
const create = async (who: Who, object: string, doc: Rec): Promise<string> => {
  const answer = await call(who, 'POST', `/data/${object}`, doc);
  expect(answer.status, JSON.stringify(answer.body)).toBe(201);
  return String(answer.body.id);
};
const patch = async (who: Who, object: string, id: string, doc: Rec) => said(await call(who, 'PATCH', `/data/${object}/${id}`, doc));
const until = async <T>(read: () => Promise<T | undefined | null | false>): Promise<T> => {
  for (let i = 0; i < 100; i++) {
    const found = await read();
    if (found) return found;
    await new Promise((done) => setTimeout(done, 50));
  }
  throw new Error(`nothing came of ${read}`);
};
const grant = async (who: Who, params: Rec) => {
  const answer = await call(who, 'POST', `/actions/${B}/grant_leave`, { params: { leave_type: annual, types: ALL_TYPES, ...params } });
  return answer.status === 200 ? answer.body.data ?? answer.body : said(answer);
};
const stored = async (name: string, from = '2027-01-01', leave_type = annual): Promise<Rec> =>
  (await verify.rows(B, { employee: E[name], leave_type })).find((b) => String(b.starts_on).slice(0, 10) === from)!;
const remaining = async (name: string, from = '2027-01-01') => Number((await call(admin, 'GET', `/data/${B}/${(await stored(name, from)).id}`)).body.record.remaining);
const year = (name: string, of: number, more: Rec = {}): Rec => ({ employee: E[name], leave_type: annual, starts_on: `${of}-01-01`, ends_on: `${of}-12-31`, ...more });
const load = async (who: Who, rows: Rec[], more: Rec = {}) => (await call(who, 'POST', `/data/${B}/import`, { format: 'json', rows, ...more })).body;
const bin = async (who: Who, id: string) => String((await call(who, 'DELETE', `/data/${B}/${id}`)).body.recycleBinEntryId);
const back = async (who: Who, entry: string) => said(await call(who, 'POST', `/data/${B}/recycle-bin/${entry}/restore`, {}));
let number = 0;
const employee = (name: string, more: Rec = {}) =>
  create(admin, 'hr_employee', { employee_number: `B${String(++number).padStart(2, '0')}`, name, hire_date: '2025-01-06', ...more });

beforeAll(async () => {
  verify = await hothrStack();
  admin = await verify.signIn();
  for (const [name, ...positions] of [['omar', 'hr_finance_manager'], ['dana', 'hr_specialist'], ['mark'], ['li'], ['ruth', 'hr_expense_accountant']] as string[][]) {
    P[name!] = await signUpPerson(verify, `${name}@balance.test`, { name: name!, positions: ['hr_employee', ...positions] });
  }
  for (const [name, manager] of [['dana', 'omar'], ['mark', 'omar'], ['li', 'mark'], ['ruth', 'omar']]) {
    await systemUpdate(verify, 'sys_user', { id: P[name!]!.id, manager_id: P[manager!]!.id });
  }
  for (const name of ['omar', 'dana', 'mark', 'li', 'ruth', 'sam', 'ana']) E[name] = await employee(name, P[name] ? { user: P[name].id } : { manager: P.mark!.id });
  const worked = '09:00-18:00';
  await create(admin, 'sys_work_calendar', {
    code: 'std', name: 'Company', timezone: 'UTC', is_default: true, maintained_from: '2026-01-01', maintained_through: '2028-12-31',
    monday_periods: worked, tuesday_periods: worked, wednesday_periods: worked, thursday_periods: worked, friday_periods: worked,
  });
  annual = (await verify.rows('hr_leave_type', { name: 'Annual Leave' }))[0]!.id;
}, 180_000);

it('a new installation has three types as examples, in the language of the company', async () => {
  const shipped = (leaveStack.data as Rec[]).map((seed) => [seed.locale, seed.object, ...(seed.records as Rec[]).map((r) => r.name)]);
  expect(shipped).toEqual([
    [['en'], 'hr_leave_type', 'Annual Leave', 'Sick Leave', 'Personal Leave'],
    [['zh-CN'], 'hr_leave_type', '年假', '病假', '事假'],
    [['ja-JP'], 'hr_leave_type', '年次有給休暇', '病気休暇', '私用休暇'],
    [['es-ES'], 'hr_leave_type', 'Vacaciones', 'Baja por enfermedad', 'Permiso por asuntos propios'],
  ]);
  const types = (await verify.rows('hr_leave_type', {})).map((t) => [t.name, Boolean(t.uses_balance), t.count_by, Boolean(t.active)]).sort();
  expect(types).toEqual([['Annual Leave', true, 'working', true], ['Personal Leave', false, 'working', true], ['Sick Leave', false, 'working', true]]);
});

describe('the worked example', () => {
  it('1: HR grants a year to everybody but themselves', async () => {
    expect(await grant(P.dana!, { starts_on: '2027-01-01', granted: 10 })).toEqual({ made: 6, kept: 0, self: 1, other: 0 });
    expect(await stored('dana')).toBeUndefined();
    expect((await stored('sam')).granted_by, 'the action too says who wrote it').toBe(P.dana!.id);
    await create(admin, B, year('dana', 2027, { granted: 10 }));
    expect(await patch(P.dana!, B, (await stored('li')).id, { granted: 5 })).toBe('200');
    expect(await grant(P.dana!, { starts_on: '2027-01-01', granted: 10 }), 'run again').toEqual({ made: 0, kept: 7, self: 0, other: 0 });
    expect([await remaining('li'), await remaining('omar'), await remaining('dana')]).toEqual([5, 10, 10]);
    for (const who of [P.mark!, P.omar!, admin]) expect(await grant(who, { starts_on: '2029-01-01', granted: 10 })).toMatch(/^403/);
  });

  it('12: by employment type, for those who joined since', async () => {
    E.uma = await employee('uma', { employment_type: 'intern' });
    E.ivo = await employee('ivo');
    expect(await grant(P.dana!, { starts_on: '2027-01-01', granted: 10, types: ['full_time'] })).toEqual({ made: 1, kept: 7, self: 0, other: 1 });
    expect(await grant(P.dana!, { starts_on: '2027-01-01', granted: 5, types: ['intern'] })).toMatchObject({ made: 1 });
    expect([await remaining('uma'), await remaining('ivo')]).toEqual([5, 10]);
    const left = await employee('gone', { status: 'left', last_day: '2026-12-31' });
    await grant(P.dana!, { starts_on: '2027-01-01', granted: 10 });
    expect(await verify.rows(B, { employee: left }), 'nothing for who left').toEqual([]);
  });

  it('13: days carried over come from the year before, and never more than remain', async () => {
    // Mark was away for 2.5 days of 2027.
    const leave = await create(P.mark!, 'hr_leave_request', { leave_type: annual, start_date: '2027-03-01', end_date: '2027-03-03', ends_midday: true });
    expect(await patch(P.mark!, 'hr_leave_request', leave, { status: 'submitted' })).toBe('200');
    const asked = await until(async () => (await verify.rows('sys_approval_request', { record_id: leave, status: 'pending' }))[0]);
    expect(await remaining('mark'), 'waiting days are not there to carry over').toBe(7.5);
    expect(said(await call(P.dana!, 'POST', `/data/${B}`, year('mark', 2028, { carried: 8 })))).toMatch(/^409 Days that remain in the balance until 2027-12-31: 7.5\./);
    expect(said(await call(P.omar!, 'POST', `/approvals/requests/${asked.id}/approve`, { comment: 'Seen' }))).toBe('200');
    await until(async () => (await verify.rows('hr_leave_request', { id: leave }))[0]!.status === 'approved');

    const next = await create(P.dana!, B, year('mark', 2028, { carried: 3 }));
    expect([await remaining('mark', '2028-01-01'), await remaining('mark')]).toEqual([3, 4.5]);
    expect((await grant(P.dana!, { starts_on: '2028-01-01', granted: 10 })).made, 'an empty Granted is filled').toBe(8);
    expect(await remaining('mark', '2028-01-01')).toBe(13);
    expect(await patch(P.dana!, B, next, { carried: 5 })).toBe('200');
    expect([await remaining('mark', '2028-01-01'), await remaining('mark')]).toEqual([15, 2.5]);
    expect(await patch(P.dana!, B, next, { carried: 8 })).toMatch(/^409 Days that remain in the balance until 2027-12-31: 7.5\./);
    expect(await patch(P.dana!, B, next, { carried: 1.25 }), 'lowered').toBe('200');
    expect([await remaining('mark', '2028-01-01'), await remaining('mark')]).toEqual([11.25, 6.25]);
  });

  it('15: a leave year from April', async () => {
    const april = await create(P.dana!, 'hr_leave_type', { name: 'Leave from April' });
    expect(await grant(P.dana!, { leave_type: april, starts_on: '2027-04-01', granted: 10 })).toEqual({ made: 8, kept: 0, self: 1, other: 0 });
    const li = await stored('li', '2027-04-01', april);
    expect([String(li.ends_on).slice(0, 10), Number(li.granted), li.name]).toEqual(['2028-03-31', 10, 'li · Leave from April 2027-04-01 – 2028-03-31']);
  });
});

describe('what a balance may hold', () => {
  it('dates, employee and type never change, and two never overlap', async () => {
    const id = (await stored('li')).id;
    for (const doc of [{ starts_on: '2027-02-01' }, { ends_on: '2028-01-31' }, { employee: E.ruth }, { leave_type: (await verify.rows('hr_leave_type', { name: 'Sick Leave' }))[0]!.id }]) {
      for (const who of [P.dana!, admin]) expect(await patch(who, B, id, doc), JSON.stringify(doc)).toMatch(/^409 Employee, leave type and dates/);
    }
    for (const [starts_on, ends_on] of [['2026-07-01', '2027-01-01'], ['2027-06-01', '2027-06-30'], ['2027-12-31', '2028-12-30']]) {
      expect(said(await call(P.dana!, 'POST', `/data/${B}`, { ...year('li', 2027), starts_on, ends_on, granted: 1 }))).toMatch(/^409 There is a balance from 20/);
    }
    expect(said(await call(P.dana!, 'POST', `/data/${B}`, { ...year('li', 2030), ends_on: '2029-12-31' }))).toMatch(/^409 Until must be on or after From/);
    expect(said(await call(P.dana!, 'POST', `/data/${B}`, year('li', 2030, { granted: -1 })))).toMatch(/^400/);
  });

  it('two that share only the last day of the first overlap', async () => {
    E.edge = await employee('edge');
    await create(P.dana!, B, year('edge', 2027, { granted: 4 }));
    const on = (starts_on: string, more: Rec = {}) => call(P.dana!, 'POST', `/data/${B}`, { ...year('edge', 2028), starts_on, granted: 1, ...more });
    expect(said(await on('2027-12-31'))).toMatch(/^409 There is a balance from 2027-01-01 until 2027-12-31/);
    // The platform trims a date: what is stored is what was judged.
    for (const space of [' ', '\t', '\n  ']) {
      expect(said(await on(`${space}2027-06-01`, { ends_on: `${space}2028-05-31` })), JSON.stringify(space)).toMatch(/^409 There is a balance/);
      expect(said(await on(`${space}2028-01-01`, { ends_on: `${space}2028-12-31`, carried: 5 })), JSON.stringify(space)).toMatch(/^409 Days that remain in the balance until 2027-12-31: 4\./);
    }
    for (const starts_on of ['2028-1-01', '01/01/2028']) expect((await on(starts_on)).status, starts_on).toBeGreaterThanOrEqual(400);
    expect((await on(' 2028-01-01')).status).toBe(201);
    expect(await grant(P.dana!, { starts_on: '2026-07-01', granted: 9 }), 'a year that lies across another is left alone').toMatchObject({ kept: expect.any(Number) });
    expect(await verify.rows(B, { employee: E.edge })).toHaveLength(2);
  });

  it('a type that takes from no balance has none', async () => {
    const sick = (await verify.rows('hr_leave_type', { name: 'Sick Leave' }))[0]!.id;
    expect(said(await call(P.dana!, 'POST', `/data/${B}`, year('li', 2027, { leave_type: sick, granted: 1 })))).toMatch(/^409 Sick Leave takes from no balance/);
    expect(await grant(P.dana!, { leave_type: sick, starts_on: '2027-01-01', granted: 1 })).toMatch(/^409 Sick Leave takes from no balance/);
  });

  it('the limit is that of the last year before, with what was carried there, and a number that is lowered passes', async () => {
    E.limit = await employee('limit');
    for (const [of, more] of [[2025, { granted: 20 }], [2026, { granted: 0.1 }], [2027, { granted: 0.7, carried: 0.1 }]] as const) await create(P.dana!, B, year('limit', of, more));
    expect(said(await call(P.dana!, 'POST', `/data/${B}`, year('limit', 2028, { carried: 0.81 })))).toMatch(/^409 Days that remain in the balance until 2027-12-31: 0\.8\./);
    const next = await create(P.dana!, B, year('limit', 2028, { carried: 0.8 }));
    expect(await patch(P.dana!, B, (await stored('limit')).id, { granted: 0.2 })).toBe('200');
    expect(await patch(P.dana!, B, next, { carried: 0.7 }), 'lowered, and still more than remains').toBe('200');
    expect(await patch(P.dana!, B, next, { carried: 0.71 })).toMatch(/^409/);
  });

  it('a number that the platform writes for nobody has no writer', async () => {
    const { id } = await stored('limit');
    await systemUpdate(verify, B, { id, granted: 3 });
    expect((await stored('limit')).granted_by ?? null).toBeNull();
  });

  it('the limit of Carried Over holds over a gap, and the days are moved on over it', async () => {
    const gap = { ...year('sam', 2028), starts_on: '2028-02-01', ends_on: '2029-01-31' };
    E.gap = await employee('gap');
    await create(P.dana!, B, year('gap', 2027, { granted: 10 }));
    const after = { ...gap, employee: E.gap };
    expect(said(await call(P.dana!, 'POST', `/data/${B}`, { ...after, carried: 10.01 }))).toMatch(/^409 Days that remain in the balance until [\d-]+: 10\./);
    await create(P.dana!, B, { ...after, carried: 10 });
    expect([await remaining('gap'), await remaining('gap', '2028-02-01')]).toEqual([0, 10]);
  });

  it('a year that is entered after the next one has what was carried over moved on, and may be negative', async () => {
    E.late = await employee('late');
    await create(P.dana!, B, year('late', 2028, { carried: 4 }));
    await create(P.dana!, B, year('late', 2027, { granted: 3 }));
    expect([await remaining('late'), await remaining('late', '2028-01-01')]).toEqual([-1, 4]);
  });

  it('Moved On and who wrote a number are written by nobody', async () => {
    const before = await stored('gap');
    for (const who of [P.dana!, admin]) await patch(who, B, before.id, { moved_on: 0, granted_by: P.li!.id, carried_by: P.li!.id, note: 'Moved in May' });
    expect(await stored('gap')).toMatchObject({ moved_on: before.moved_on, granted_by: P.dana!.id, carried_by: null, note: 'Moved in May' });
    const made = await create(P.dana!, B, year('gap', 2026, { granted: 1, moved_on: 7, granted_by: P.li!.id, carried_by: P.li!.id, owner_id: P.li!.id }));
    expect((await verify.rows(B, { id: made }))[0]).toMatchObject({ moved_on: 0, granted_by: P.dana!.id, carried_by: null, owner_id: null });
  });

  it('the two locked fields of a type', async () => {
    for (const who of [P.dana!, admin]) {
      expect(await patch(who, 'hr_leave_type', annual, { uses_balance: false })).toMatch(/^409 Leave of this type was asked for/);
      expect(await patch(who, 'hr_leave_type', annual, { count_by: 'calendar' })).toMatch(/^409 Leave of this type was asked for/);
    }
    expect(await patch(P.dana!, 'hr_leave_type', annual, { uses_balance: true, count_by: 'working', instructions: 'Two weeks ahead' }), 'the rest is free').toBe('200');
    const draft = (await verify.rows('hr_leave_type', { name: 'Personal Leave' }))[0]!.id;
    await create(P.li!, 'hr_leave_request', { leave_type: draft, start_date: '2027-08-02', end_date: '2027-08-02' });
    expect(await patch(P.dana!, 'hr_leave_type', draft, { count_by: 'calendar' }), 'a draft locks nothing').toBe('200');
  });
});

describe('who may do what', () => {
  it('nobody writes their own balance, by form, by action or by import', async () => {
    const mine = (await stored('dana')).id;
    expect(await patch(P.dana!, B, mine, { granted: 20 })).toMatch(/^403 Nobody changes their own leave balance/);
    expect(await patch(P.dana!, B, mine, { note: 'Mine' })).toMatch(/^403 Nobody changes/);
    expect(said(await call(P.dana!, 'DELETE', `/data/${B}/${mine}`))).toMatch(/^403 Nobody changes/);
    expect(said(await call(P.dana!, 'POST', `/data/${B}`, year('dana', 2030, { granted: 20 })))).toMatch(/^403 Nobody changes/);
    const { results } = await load(P.dana!, [year('dana', 2030, { granted: 20 })]);
    expect((results as Rec[]).map((r) => [r.ok, r.code])).toEqual([[false, 'FORBIDDEN']]);
    expect(Number((await stored('dana')).granted)).toBe(10);
    expect(await stored('dana', '2030-01-01')).toBeUndefined();
  });

  it('HR and an administrator read all of them, everybody else their own, also of their reports and when one is shared by hand', async () => {
    const li = (await stored('li')).id;
    await verify.seed('sys_record_share', [{ object_name: B, record_id: li, recipient_type: 'user', recipient_id: P.mark!.id, access_level: 'read', source: 'manual' }]);
    const all = (await verify.rows(B, {})).length;
    const reads = async (who: Who) => ((await call(who, 'GET', `/data/${B}?top=500`)).body.records as Rec[]).map((b) => b.employee?.id ?? b.employee);
    expect([(await reads(P.dana!)).length, (await reads(admin)).length]).toEqual([all, all]);
    for (const name of ['mark', 'li', 'omar', 'ruth']) expect([...new Set(await reads(P[name]!))], name).toEqual([E[name]]);
    expect((await call(P.mark!, 'GET', `/data/${B}/${li}`)).status).toBe(404);
    for (const name of ['mark', 'omar', 'ruth']) {
      expect(await patch(P[name]!, B, li, { granted: 30 }), name).toMatch(/^40[34]/);
      expect((await call(P[name]!, 'POST', `/data/${B}`, year('sam', 2031, { granted: 30 }))).status, name).toBe(403);
      expect((await call(P[name]!, 'POST', '/data/hr_leave_type', { name: `By ${name}` })).status, name).toBe(403);
      expect((await call(P[name]!, 'GET', `/data/hr_leave_type/${annual}`)).status, name).toBe(200);
    }
  });
});

describe('from a list', () => {
  const failed = (body: Rec) => (body.results as Rec[]).filter((r) => !r.ok).map((r) => [r.row, r.code]);

  it('Granted and Carried Over are imported under the same rules, and a row that is refused keeps no other back', async () => {
    for (const name of ['imp1', 'imp2', 'imp3']) {
      E[name] = await employee(name);
      await create(P.dana!, B, year(name, 2027, { granted: 4 }));
    }
    const next = (name: string, more: Rec) => ({ employee: name, leave_type: 'Annual Leave', starts_on: '2028-01-01', ends_on: '2028-12-31', ...more });
    const body = await load(P.dana!, [
      next('imp1', { granted: 12.5, carried: 4 }), next('imp2', { granted: 12, carried: 4.5 }), next('dana', { granted: 20 }), next('imp3', { carried: 1.25 }),
    ]);
    expect(failed(body), JSON.stringify(body)).toEqual([[2, 'CONFLICT'], [3, 'FORBIDDEN']]);
    expect([await remaining('imp1', '2028-01-01'), await remaining('imp1'), await remaining('imp3', '2028-01-01'), await remaining('imp3')]).toEqual([16.5, 0, 1.25, 2.75]);
    expect(await stored('imp2', '2028-01-01')).toBeUndefined();
    expect((await stored('imp1', '2028-01-01')).granted_by).toBe(P.dana!.id);

    // The list that was exported comes back with one column changed. Its column Owner decides nothing.
    const again = { writeMode: 'update', matchFields: ['employee', 'leave_type', 'starts_on'] };
    const changed = await load(P.dana!, [next('imp1', { carried: 5 }), next('imp3', { carried: 4, owner_id: P.li!.id })], again);
    expect(failed(changed), JSON.stringify(changed)).toEqual([[1, 'CONFLICT']]);
    expect([await remaining('imp1'), await remaining('imp3')]).toEqual([0, 0]);
    expect((await stored('imp3', '2028-01-01')).owner_id).toBeNull();
  });
});

describe('from the recycle bin', () => {
  it('a balance is judged like a new one', async () => {
    E.bin = await employee('bin');
    const first = await create(P.dana!, B, year('bin', 2027, { granted: 5 }));
    const next = await create(P.dana!, B, year('bin', 2028, { carried: 4 }));
    const entry = await bin(P.dana!, next);
    expect(await remaining('bin'), 'the days are back').toBe(5);
    await patch(P.dana!, B, first, { granted: 3 });
    expect(await back(P.dana!, entry), 'more than remains by now').toMatch(/^409 Days that remain in the balance until [\d-]+: 3\./);
    await patch(P.dana!, B, first, { granted: 6 });
    const other = await create(P.dana!, B, year('bin', 2028, { granted: 1 }));
    expect(await back(P.dana!, entry)).toMatch(/^409 There is a balance/);
    await bin(P.dana!, other);
    expect(await back(P.dana!, entry)).toBe('200');
    expect([await remaining('bin'), await remaining('bin', '2028-01-01')]).toEqual([2, 4]);
  });

  it('not by whom it belongs to, and it goes to the user that Account names now', async () => {
    const mine = await bin(admin, (await stored('dana')).id);
    expect(await back(P.dana!, mine)).toMatch(/^403 Nobody changes/);
    expect(await back(admin, mine)).toBe('200');
    P.newcomer = await signUpPerson(verify, 'newcomer@balance.test', { name: 'newcomer', positions: ['hr_employee'] });
    E.newcomer = await employee('newcomer');
    const entry = await bin(P.dana!, await create(P.dana!, B, year('newcomer', 2027, { granted: 5 })));
    expect(await patch(admin, 'hr_employee', E.newcomer, { user: P.newcomer.id })).toBe('200');
    expect(await back(P.dana!, entry)).toBe('200');
    expect((await stored('newcomer')).owner_id).toBe(P.newcomer.id);
  });
});

describe('who wrote a balance and then gets the account of its employee', () => {
  const TITLE = 'Check the leave balance';
  const told = async () => (await verify.rows('sys_inbox_message', {})).filter((m) => String(m.title).startsWith(TITLE));

  it('is reported to the other HR people and the administrators, with the name of the balance', async () => {
    P.eve = await signUpPerson(verify, 'eve@balance.test', { name: 'eve', positions: ['hr_employee', 'hr_specialist'] });
    E.eve = await employee('eve');
    await create(P.eve, B, year('eve', 2027, { granted: 25 }));
    const carried = await create(P.dana!, B, year('eve', 2028, { granted: 10 }));
    expect(await patch(P.eve, B, carried, { carried: 2 })).toBe('200');
    await create(P.dana!, B, year('eve', 2029, { granted: 10 }));
    // By the action: a new balance, and an empty Granted that is filled.
    await create(P.dana!, B, year('eve', 2031, { note: 'Later' }));
    for (const of of [2030, 2031]) await grant(P.eve, { starts_on: `${of}-01-01`, granted: 30 });
    // Somebody else's number of the same balance does not hide hers.
    expect(await patch(P.dana!, B, (await stored('eve')).id, { carried: 1 })).toBe('200');
    expect(await told()).toEqual([]);
    // HR by the permission set alone.
    P.hugo = await signUpPerson(verify, 'hugo@balance.test', { name: 'hugo', positions: ['hr_employee'], permissionSets: ['hr_specialist'] });
    expect(await patch(P.dana!, 'hr_employee', E.eve, { user: P.eve.id })).toBe('200');
    const administrator = String((await verify.contextFor(admin)).userId);
    const list = await until(async () => { const all = await told(); return all.length >= 12 && all; });
    expect(list.map((m) => [m.title, m.user_id]).sort()).toEqual(
      [2027, 2028, 2030, 2031].map((of) => `eve · Annual Leave ${of}`).flatMap((name) => [administrator, P.dana!.id, P.hugo!.id].map((who) => [`${TITLE} ${name}`, who])).sort());
    expect((await verify.rows(B, { employee: E.eve })).map((b) => [b.name, b.owner_id]).sort(), 'all of them are hers now').toEqual(
      [2027, 2028, 2029, 2030, 2031].map((of) => [`eve · Annual Leave ${of}`, P.eve!.id]));
  });

  it('a balance that was in the recycle bin at that moment does not come back', async () => {
    P.finn = await signUpPerson(verify, 'finn@balance.test', { name: 'finn', positions: ['hr_employee', 'hr_specialist'] });
    E.finn = await employee('finn');
    const entry = await bin(P.dana!, await create(P.finn, B, year('finn', 2027, { granted: 25 })));
    expect(await patch(P.dana!, 'hr_employee', E.finn, { user: P.finn.id })).toBe('200');
    expect(await back(P.dana!, entry)).toMatch(/^403 The person of this balance entered its days/);
  });
});

it('with the module switched off, employees and expenses work', async () => {
  const LEAVE = '/packages/app.objectstack.hothr.leave';
  const words = async () => JSON.stringify((await call(admin, 'GET', '/meta/app/hr_hothr')).body);
  expect(await words()).toContain('hr_leave_balance');
  expect((await call(admin, 'PATCH', `${LEAVE}/disable`)).status).toBe(200);
  try {
    expect(await words()).not.toContain('"objectName":"hr_leave');
    P.off = await signUpPerson(verify, 'off@balance.test', { name: 'off', positions: ['hr_employee'] });
    const id = await employee('off', { manager: P.mark!.id });
    expect(await patch(P.dana!, 'hr_employee', id, { user: P.off.id })).toBe('200');
    expect((await call(P.off, 'GET', `/data/hr_employee/${id}`)).status).toBe(200);
    await create(P.off, 'hr_expense', { name: 'Taxi', expense_date: '2027-01-02', category: 'travel', amount: 20 });
    expect((await call(P.dana!, 'GET', '/data/hr_employee')).status).toBe(200);
  } finally {
    expect((await call(admin, 'PATCH', `${LEAVE}/enable`)).status).toBe(200);
  }
  expect(Number((await stored('li')).granted), 'the balances are kept').toBe(5);
}, 60_000);
