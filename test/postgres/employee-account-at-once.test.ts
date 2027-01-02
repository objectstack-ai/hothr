// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import { afterAll, beforeAll, expect, test } from 'vitest';
import { expectOk, startApp, type Answer, type RunningApp } from '../kit/app';
import { people, type Person } from '../kit/people';

/**
 * Two people write who an employee is, or what hangs on it, in the same moment (#41): a user is on one record, a filled
 * Account is not replaced, nobody is linked to a bank account of their own, a former user keeps nothing, and a record
 * with an account has no filer (#44).
 */
let app: RunningApp;
let hr: Person;
let hr2: Person;
beforeAll(async () => {
  app = await startApp('objectstack.config.ts');
  [hr, hr2] = (await people(app, 2, 'hr_specialist')) as [Person, Person];
});
afterAll(() => app?.stop());

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
let made = 0;
const worker = async (values: Record<string, unknown> = {}) => {
  const number = `W${++made}`;
  return (await hr.user.create('hr_employee', { employee_number: number, name: number, hire_date: '2026-01-05', ...values })).id;
};
const somebody = async () => ((await people(app, 1, 'hr_employee')) as [Person])[0];
const link = (who: Person, record: string, user: string | null) => who.user.call('PATCH', `/data/hr_employee/${record}`, { user });
const enter = (who: Person, record: string) =>
  who.user.call('POST', '/data/hr_employee_bank_account', { employee: record, account_holder: 'Holder', bank_name: 'Example Bank', account_number: '0000111122224567' });
const said = (answer: Answer) => (answer.ok ? 'done' : [answer.status, answer.message]);
/** Sends both while the employee is held, so that they wait for it in this order and then go on. */
const inOrder = async (record: string, first: () => Promise<Answer>, second: () => Promise<Answer>) => {
  const letGo = await app.database.hold(`select id from hr_employee where id = '${record}' for update`);
  const calls: Promise<Answer>[] = [];
  try {
    for (const call of [first, second]) {
      calls.push(call());
      await app.database.waiting(calls.length);
    }
  } finally {
    await letGo();
  }
  return (await Promise.all(calls)).map(said);
};
const users = async (where: string) => (await app.database.query<{ user: string | null }>(`select "user" from hr_employee where ${where}`)).map((row) => row.user);

const REPLACE = [409, 'Empty Account and save first. Then fill it with the other user.'];
const ENTERED = [409, 'This user entered the bank account number on this record. Delete the bank account first, and let somebody else enter it afterwards.'];
const FILER = [409, 'This person has an account and files their own expenses. A filer is only for somebody without an account.'];
const OWN = [403, 'Nobody writes their own bank account. Another HR person does it.'];

test('one user filled on two records: one is refused', async () => {
  for (const gap of [0, 0, 5, 20, 60]) {
    const person = await somebody();
    const records = [await worker(), await worker()] as const;
    const answers = await Promise.all([link(hr, records[0], person.id), wait(gap).then(() => link(hr2, records[1], person.id))]);
    expect(answers.filter((answer) => answer.ok), `${gap} ms apart: ${JSON.stringify(answers)}`).toHaveLength(1);
    expect(answers.find((answer) => !answer.ok)!.status).toBe(409);
    expect(await users(`"user" = '${person.id}'`)).toHaveLength(1);
  }
});

test('two users filled on one record: the first stays', async () => {
  const [a, b] = [await somebody(), await somebody()];
  const record = await worker();
  expect(await inOrder(record, () => link(hr, record, a.id), () => link(hr2, record, b.id))).toEqual(['done', REPLACE]);
  expect(await users(`id = '${record}'`)).toEqual([a.id]);
});

test('HR names a filer while somebody fills Account: the record has an account and no filer', async () => {
  const filer = await somebody();
  await worker({ user: filer.id });
  for (const order of ['Account first', 'the filer first']) {
    const person = await somebody();
    const record = await worker();
    const fill = () => link(hr2, record, person.id);
    const name = () => hr.user.call('PATCH', `/data/hr_employee/${record}`, { expense_filer: filer.id });
    const answers = await inOrder(record, ...((order === 'Account first' ? [fill, name] : [name, fill]) as [typeof fill, typeof fill]));
    expect(answers, order).toEqual(['done', order === 'Account first' ? FILER : 'done']);
    expect(await app.database.query(`select "user", expense_filer from hr_employee where id = '${record}'`), order).toEqual([{ user: person.id, expense_filer: null }]);
  }
});

test('HR enters a bank account while somebody links them to the record: whichever is second is refused', async () => {
  const entered = await worker();
  expect(await inOrder(entered, () => enter(hr, entered), () => link(hr2, entered, hr.id))).toEqual(['done', ENTERED]);
  const linked = await worker();
  expect(await inOrder(linked, () => link(hr2, linked, hr.id), () => enter(hr, linked))).toEqual(['done', OWN]);
});

test('somebody saves their address while Account is emptied: nothing stays theirs', async () => {
  for (const order of ['the address first', 'Account first']) {
    const person = await somebody();
    const record = await worker({ user: person.id });
    const [details] = await app.database.query<{ id: string }>(`select id from hr_employee_private where employee = '${record}'`);
    const address = () => person.user.call('PATCH', `/data/hr_employee_private/${details!.id}`, { home_address: '14 Sample Street' });
    const empty = () => link(hr, record, null);
    const answers = await inOrder(record, ...((order === 'Account first' ? [empty, address] : [address, empty]) as [typeof empty, typeof empty]));
    expect(answers[order === 'Account first' ? 0 : 1], order).toBe('done');
    expect(await app.database.query(`select owner_id from hr_employee_private where id = '${details!.id}'`), order).toEqual([{ owner_id: null }]);
    expect(expectOk(await person.user.call('GET', '/data/hr_employee_private'), 'read').data.records).toEqual([]);
  }
});
