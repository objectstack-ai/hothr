// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { afterAll, beforeAll, expect, test } from 'vitest';
import { expectOk, startApp, type Answer, type RunningApp } from '../kit/app';
import { people, type Person } from '../kit/people';

/**
 * The nightly runs of the dates (#122), started by the server's own clock every second, and HR
 * who writes the same record in the same moment; and HR and an administrator on HR Settings.
 */
let app: RunningApp;
let hr: Person;
let hr2: Person;
let setting: string;
beforeAll(async () => {
  app = await startApp('test/postgres/dates.config.ts');
  [hr, hr2] = (await people(app, 2, 'hr_specialist')) as [Person, Person];
  setting = (await app.owner.create('hr_setting', { expense_finance_review_amount: 2000 })).id;
});
afterAll(() => app?.stop());

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
let made = 0;
const employee = async (values: Record<string, unknown> = {}) => {
  const number = `D${++made}`;
  return (await hr.user.create('hr_employee', { employee_number: number, name: number, hire_date: '2024-01-05', ...values })).id;
};
const change = (id: string, values: Record<string, unknown>, who = hr) => who.user.call('PATCH', `/data/hr_employee/${id}`, values);
const stored = async (id: string) =>
  (await app.database.query<Record<string, string | null>>(`select status, planned_last_day::text as planned, last_day::text as last, keep_data_until::text as keep from hr_employee where id = '${id}'`))[0]!;
/** The run and HR both want the record, and wait for it in this order. `seen` is written beside the app, and gives the run its work. */
const atOnce = async (id: string, seen: string, first: 'HR' | 'the run', write: () => Promise<Answer>): Promise<Answer> => {
  await app.database.query(seen);
  const letGo = await app.database.hold(`select id from hr_employee where id = '${id}' for update`);
  let answer: Promise<Answer> | undefined;
  try {
    if (first === 'the run') await app.database.waiting(1);
    answer = write();
    await app.database.waiting(2);
  } finally {
    await letGo();
  }
  return answer;
};
const notices = async (id: string, title: string) => app.database.query<{ user_id: string }>(
  `select m.user_id from sys_inbox_message m where m.title like '${title}' and m.action_url like '%${id}%'`);

test('HR empties or moves the planned day, or sets Left with another day, while the run makes them Left: one of the two stands whole', async () => {
  const yesterday = day(-1);
  const writes: [string, Record<string, unknown>, Record<string, string | null>][] = [
    ['empties', { planned_last_day: null }, { status: 'active', planned: null, last: null }],
    ['moves', { planned_last_day: day(30) }, { status: 'active', planned: day(30), last: null }],
    ['sets Left', { status: 'left', last_day: day(-3) }, { status: 'left', planned: null, last: day(-3) }],
  ];
  for (const [what, values, hrFirst] of writes) {
    for (const first of ['HR', 'the run'] as const) {
      let [hrWas, runWas] = [0, 0];
      for (let i = 0; i < 3; i += 1) {
        const id = await employee();
        const name = `${what}, ${first} first`;
        const answer = await atOnce(id, `update hr_employee set planned_last_day = '${yesterday}' where id = '${id}' and status = 'active'`, first, () => change(id, values));
        expectOk(answer, name);
        await wait(1500); // one more run
        const now = await stored(id);
        expect(await notices(id, '% could not be set to Left'), name).toEqual([]);
        // Which came first is what the database says; whichever it was, nothing is mixed.
        const runFirst = what === 'sets Left' ? { status: 'left', planned: null, last: day(-3) } : { status: 'left', planned: null, last: yesterday };
        expect([hrFirst, runFirst], `${name}: ${JSON.stringify(now)}`).toContainEqual({ status: now.status, planned: now.planned, last: now.last });
        if (now.status === hrFirst.status && now.last === hrFirst.last) hrWas += 1; else runWas += 1;
      }
      // A run may come in the moment before the row is held, so not each of the three.
      expect(first === 'HR' ? hrWas : what === 'sets Left' ? hrWas : runWas, `${what}, ${first} first`).toBeGreaterThan(0);
    }
  }
});

test('HR enters Keep Data Until while the run fills it: the day of HR stands', async () => {
  for (const first of ['HR', 'the run'] as const) {
    expectOk(await app.owner.call('PATCH', `/data/hr_setting/${setting}`, { keep_data_months: null }), 'no months');
    const id = await employee({ status: 'left', last_day: '2026-10-31' });
    await wait(1200);
    expect((await stored(id)).keep).toBeNull();
    const answer = await atOnce(id, `update hr_setting set keep_data_months = 24 where id = '${setting}'`, first, () => change(id, { keep_data_until: '2035-01-01' }));
    expectOk(answer, first);
    await wait(1500);
    expect((await stored(id)).keep, `${first} first`).toBe('2035-01-01');
  }
});

test('many runs, one after the other and over each other, tell each person once', async () => {
  const id = await employee({ contract_end_date: day(20), probation_end_date: day(5) });
  const left = await employee({ planned_last_day: day(-1) });
  await wait(6000);
  for (const title of ['End of the contract of %', 'End of the probation of %']) expect((await notices(id, title)).map((n) => n.user_id).sort(), title).toEqual([hr.id, hr2.id].sort());
  expect((await notices(left, '% has left')).map((n) => n.user_id).sort()).toEqual([hr.id, hr2.id].sort());
});

test('a run that stopped between Left and the notice: HR hears it from the next one, once', async () => {
  const id = await employee({ status: 'left', last_day: day(-1) });
  // As such a run leaves the record behind.
  await app.database.query(`update hr_employee set left_by_run = '${day(0)}' where id = '${id}'`);
  await wait(6000);
  expect((await notices(id, '% has left')).map((n) => n.user_id).sort()).toEqual([hr.id, hr2.id].sort());
});

test('HR saves the old amount while an administrator changes it: the new amount stands', async () => {
  const amount = async () => (await app.database.query<{ n: string }>(`select expense_finance_review_amount::numeric(12, 2)::text as n from hr_setting where id = '${setting}'`))[0]!.n;
  const save = (who: 'HR' | 'administrator') => (who === 'HR'
    ? hr.user.call('PATCH', `/data/hr_setting/${setting}`, { expense_finance_review_amount: 2000, contract_notice_days: 60 })
    : app.owner.call('PATCH', `/data/hr_setting/${setting}`, { expense_finance_review_amount: 50_000 }));
  for (const order of [['administrator', 'HR'], ['HR', 'administrator']] as const) {
    expectOk(await app.owner.call('PATCH', `/data/hr_setting/${setting}`, { expense_finance_review_amount: 2000 }), 'the old amount');
    const letGo = await app.database.hold(`select id from hr_setting where id = '${setting}' for update`);
    const calls: Promise<Answer>[] = [];
    try {
      for (const who of order) { calls.push(save(who)); await app.database.waiting(calls.length); }
    } finally {
      await letGo();
    }
    const answers = await Promise.all(calls);
    expect(answers.map((a) => a.status), `${order.join(', ')}: ${JSON.stringify(answers)}`).toEqual(order[0] === 'HR' ? [200, 200] : [200, 403]);
    expect(await amount(), order.join(', ')).toBe('50000.00');
  }
});

test('two people bring somebody back at once: private details are made again once', async () => {
  for (const gap of [0, 0, 5, 20]) {
    const id = await employee({ status: 'left', last_day: '2026-10-31' });
    const [details] = await app.database.query<{ id: string }>(`select id from hr_employee_private where employee = '${id}'`);
    expectOk(await hr.user.call('DELETE', `/data/hr_employee_private/${details!.id}`), 'delete');
    const answers = await Promise.all([change(id, { status: 'active' }), wait(gap).then(() => change(id, { status: 'active' }, hr2))]);
    for (const answer of answers) expectOk(answer, `${gap} ms`);
    expect(await app.database.query(`select id from hr_employee_private where employee = '${id}'`), `${gap} ms`).toHaveLength(1);
    expect((await stored(id)).status).toBe('active');
  }
});
