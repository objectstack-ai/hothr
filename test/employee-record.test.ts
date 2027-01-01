// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import { beforeAll, describe, expect, it } from 'vitest';
import type { VerifyStack } from '@objectstack/verify';
import { hothrStack, signUpPerson, type Person } from './helpers/verify-stack';

/**
 * ═══ The employee record (docs/phases/02/design.md) ═══
 *
 * Driven through REST as each person. The numbers and refusals are those of the
 * design's table of rights, its rules on Account and its worked example.
 */
type Rec = Record<string, any>;
interface Answer { status: number; body: Rec }

const EMPLOYEE = '/data/hr_employee';
const PRIVATE = '/data/hr_employee_private';
const BANK = '/data/hr_employee_bank_account';

let verify: VerifyStack;
let admin: string;
let hr: Person;
let hr2: Person;
let finance: Person;
let accountant: Person;
let manager: Person;
let li: Person;
let other: Person;
let n = 0;

const call = async (who: Person | string, method: string, path: string, body?: Rec): Promise<Answer> => {
  const res = await verify.apiAs(typeof who === 'string' ? who : who.token, method, path, body);
  return { status: res.status, body: (await res.json().catch(() => ({}))) as Rec };
};
const ids = async (who: Person | string, path: string): Promise<string[]> => {
  const { status, body } = await call(who, 'GET', `${path}?top=200`);
  expect(status, JSON.stringify(body)).toBe(200);
  return (body.records as Rec[]).map((r) => String(r.id));
};
const stored = async (object: string, where: Rec): Promise<Rec | undefined> => (await verify.rows(object, where))[0];
const employee = async (doc: Rec = {}, as: Person | string = hr): Promise<string> => {
  n += 1;
  const { status, body } = await call(as, 'POST', EMPLOYEE, { employee_number: `T${n}`, name: `Person ${n}`, hire_date: '2025-01-06', ...doc });
  expect(status, JSON.stringify(body)).toBe(201);
  return String(body.id);
};
const bankAccount = (as: Person | string, id: string, number = '0000111122224567'): Promise<Answer> =>
  call(as, 'POST', BANK, { employee: id, account_holder: 'Holder', bank_name: 'Example Bank', account_number: number });
const restore = async (as: Person | string, id: string): Promise<number> => {
  const bin = await call(hr2, 'GET', `${BANK}/recycle-bin`);
  const entry = (bin.body.data.entries as Rec[]).find((e) => e.recordId === id);
  return (await call(as, 'POST', `${BANK}/recycle-bin/${entry!.id}/restore`, {})).status;
};
/** Who was told what, once the flows have run. */
const notices = async (title: string, count: number): Promise<string[]> => {
  const read = async (): Promise<string[]> => (await verify.rows('sys_inbox_message', { title })).map((m) => String(m.user_id)).sort();
  for (let i = 0; i < 40 && (await read()).length < count; i += 1) await new Promise((r) => setTimeout(r, 50));
  await new Promise((r) => setTimeout(r, 100));
  return read();
};
const people = (...list: Person[]): string[] => list.map((p) => p.id).sort();

beforeAll(async () => {
  verify = await hothrStack();
  admin = await verify.signIn();
  const person = (name: string, ...positions: string[]): Promise<Person> =>
    signUpPerson(verify, `${name}@employee-record.test`, { name, positions: ['hr_employee', ...positions] });
  hr = await person('hr', 'hr_specialist');
  hr2 = await person('hr2', 'hr_specialist');
  finance = await person('finance', 'hr_finance_manager');
  accountant = await person('accountant', 'hr_expense_accountant');
  manager = await person('manager');
  li = await person('li');
  other = await person('other');
  expect((await call(admin, 'POST', '/auth/admin/set-user-manager', { userId: li.id, managerId: manager.id })).status).toBe(200);
}, 120_000);

describe('who reads what', () => {
  let record: string;
  let worker: string;
  beforeAll(async () => {
    record = await employee({ user: li.id });
    worker = await employee({ manager: manager.id });
    const details = await stored('hr_employee_private', { employee: record });
    expect((await call(hr, 'PATCH', `${PRIVATE}/${details!.id}`, { id_type: 'passport', id_number: 'X00001234', leave_reason: 'none' })).status).toBe(200);
    expect((await bankAccount(hr, record)).status).toBe(201);
  });

  it('the employee record: the person, their manager, HR, both finance positions, the administrator', async () => {
    for (const who of [li, manager, hr, finance, accountant, admin]) expect(await ids(who, EMPLOYEE)).toContain(record);
    expect(await ids(other, EMPLOYEE)).not.toContain(record);
    expect((await call(other, 'GET', `${EMPLOYEE}/${record}`)).status).toBe(404);
    expect(await ids(manager, EMPLOYEE), 'a worker without an account').toContain(worker);
    expect(await ids(li, EMPLOYEE), 'nobody else\'s').toEqual([record]);
  });

  it('the end of the contract: the person, their manager and HR, not finance', async () => {
    expect((await call(hr, 'PATCH', `${EMPLOYEE}/${record}`, { contract_end_date: '2031-07-23' })).status).toBe(200);
    for (const who of [li, manager, hr]) expect((await call(who, 'GET', `${EMPLOYEE}/${record}`)).body.record.contract_end_date).toContain('2031-07-23');
    await new Promise((r) => setTimeout(r, 300));
    for (const who of [finance, accountant]) {
      const one = await call(who, 'GET', `${EMPLOYEE}/${record}`);
      expect(one.status).toBe(200);
      expect(one.body.record).not.toHaveProperty('contract_end_date');
      const filter = encodeURIComponent(JSON.stringify({ contract_end_date: '2031-07-23' }));
      const asked = await call(who, 'GET', `${EMPLOYEE}?filter=${filter}`);
      expect(asked.status, 'nor by filtering on it').toBe(403);
      expect((await call(who, 'GET', `${EMPLOYEE}?sort=contract_end_date`)).status, 'nor by sorting').toBe(403);
      const grouped = await call(who, 'POST', `${EMPLOYEE}/query`, { groupBy: ['contract_end_date'], aggregations: [{ function: 'count', alias: 'n' }] });
      expect(grouped.status, `nor by grouping: ${JSON.stringify(grouped.body).slice(0, 200)}`).toBe(403);
      const file = await verify.apiAs(who.token, 'GET', `${EMPLOYEE}/export?format=csv`);
      expect(await file.text(), 'nor in an export').not.toContain('2031-07-23');
      for (const object of ['sys_activity', 'sys_audit_log']) {
        const trail = await call(who, 'GET', `/data/${object}?top=200`);
        expect(JSON.stringify(trail.body), `${object}: nor from the change history`).not.toContain('2031-07-23');
      }
    }
    const history = await call(hr, 'GET', '/data/sys_activity?top=200');
    expect(JSON.stringify(history.body), 'the date is in the history that HR reads').toContain('2031-07-23');
  });

  it('the private details: the person and HR, and the administrator with the number masked', async () => {
    const id = String((await stored('hr_employee_private', { employee: record }))!.id);
    for (const who of [manager, finance, accountant, other]) expect(await ids(who, PRIVATE)).not.toContain(id);
    expect((await call(hr, 'GET', `${PRIVATE}/${id}`)).body.record.id_number).toBe('X00001234');
    for (const who of [li, admin]) {
      const shown = String((await call(who, 'GET', `${PRIVATE}/${id}`)).body.record.id_number);
      expect(shown.endsWith('1234')).toBe(true);
      expect(shown).not.toContain('X0000');
    }
    expect((await call(li, 'GET', `${PRIVATE}/${id}`)).body.record, 'the reason for leaving is not theirs to read').not.toHaveProperty('leave_reason');
  });

  it('the bank account: the person masked, HR and the expense accountant in full, nobody else', async () => {
    const id = String((await stored('hr_employee_bank_account', { employee: record }))!.id);
    for (const who of [manager, finance, other]) expect(await ids(who, BANK)).not.toContain(id);
    for (const who of [hr, accountant]) expect((await call(who, 'GET', `${BANK}/${id}`)).body.record.account_number).toBe('0000111122224567');
    for (const who of [li, admin]) expect((await call(who, 'GET', `${BANK}/${id}`)).body.record.account_number).not.toContain('11112222');
  });

  it('a masked number is not asked about either, and an administrator does not write one', async () => {
    const details = String((await stored('hr_employee_private', { employee: record }))!.id);
    for (const [path, field, value] of [[PRIVATE, 'id_number', 'X00001234'], [BANK, 'account_number', '0000111122224567']] as const) {
      for (const who of [li, admin]) {
        const filter = encodeURIComponent(JSON.stringify({ [field]: value }));
        expect((await call(who, 'GET', `${path}?filter=${filter}`)).status, `${field}: filter`).toBe(403);
        expect((await call(who, 'GET', `${path}?sort=${field}`)).status, `${field}: sort`).toBe(403);
        expect((await call(who, 'POST', `${path}/query`, { groupBy: [field], aggregations: [{ function: 'count', alias: 'n' }] })).status, `${field}: group`).toBe(403);
      }
    }
    for (const who of [manager, finance, li, admin]) {
      const trail = JSON.stringify([(await call(who, 'GET', '/data/sys_activity?top=200')).body, (await call(who, 'GET', '/data/sys_audit_log?top=200')).body]);
      for (const number of ['X00001234', '0000111122224567']) expect(trail).not.toContain(number);
    }
    for (const value of ['Z9', '*****1234']) await call(admin, 'PATCH', `${PRIVATE}/${details}`, { id_number: value });
    expect((await stored('hr_employee_private', { id: details }))!.id_number).toBe('X00001234');
  });

  it('the person edits exactly their address, phone and emergency contact', async () => {
    const id = String((await stored('hr_employee_private', { employee: record }))!.id);
    const edits: Rec = {
      home_address: '14 Sample Street', personal_phone: '+1 555 0104', emergency_contact: 'Sister', emergency_phone: '+1 555 0199',
      id_type: 'other', id_number: 'Y1', birth_date: '1990-01-01', leave_reason: 'x', employee: worker,
    };
    const allowed: string[] = [];
    for (const [field, value] of Object.entries(edits)) {
      await call(li, 'PATCH', `${PRIVATE}/${id}`, { [field]: value });
      if ((await stored('hr_employee_private', { id }))![field] === value) allowed.push(field);
    }
    expect(allowed).toEqual(['home_address', 'personal_phone', 'emergency_contact', 'emergency_phone']);
    const own = verify.metadata.items<Rec>('object').find((o) => o.name === 'hr_employee_private')!;
    const business = Object.entries(own.fields as Rec).filter(([, f]) => f.group).map(([name]) => name);
    expect(business.sort(), 'a field added later is named here first').toEqual(Object.keys(edits).sort());
    for (const path of [EMPLOYEE, BANK]) {
      const target = path === EMPLOYEE ? record : String((await stored('hr_employee_bank_account', { employee: record }))!.id);
      expect((await call(li, 'PATCH', `${path}/${target}`, path === EMPLOYEE ? { contract_end_date: '2030-01-01' } : { bank_name: 'Mine' })).status).toBe(403);
    }
  });

  it('a former HR person reads nothing of others, the records they created included', async () => {
    const leaver = await signUpPerson(verify, 'leaver@employee-record.test', { name: 'leaver', positions: ['hr_employee', 'hr_specialist'] });
    const made = await employee({}, leaver);
    expect(await ids(leaver, EMPLOYEE)).toContain(made);
    const [held] = await verify.rows('sys_user_position', { user_id: leaver.id, position: 'hr_specialist' });
    expect((await call(admin, 'DELETE', `/data/sys_user_position/${held!.id}`)).status).toBe(200);
    for (const path of [EMPLOYEE, PRIVATE, BANK]) expect(await ids(leaver, path), path).toEqual([]);
  });
});

describe('Account: who the record is', () => {
  it('copies manager and department, follows the user, and nobody edits the copy', async () => {
    const boss = await signUpPerson(verify, 'boss@employee-record.test', { name: 'boss', positions: ['hr_employee'] });
    const person = await signUpPerson(verify, 'copied@employee-record.test', { name: 'copied', positions: ['hr_employee'] });
    const id = await employee({ user: person.id, manager: other.id });
    expect((await stored('hr_employee', { id }))!.manager ?? null, 'the user has none').toBeNull();
    expect((await call(admin, 'POST', '/auth/admin/set-user-manager', { userId: person.id, managerId: boss.id })).status).toBe(200);
    for (let i = 0; i < 40 && (await stored('hr_employee', { id }))!.manager !== boss.id; i += 1) await new Promise((r) => setTimeout(r, 50));
    expect((await stored('hr_employee', { id }))!.manager).toBe(boss.id);
    await call(hr, 'PATCH', `${EMPLOYEE}/${id}`, { manager: other.id });
    expect((await stored('hr_employee', { id }))!.manager, 'not HR\'s to change').toBe(boss.id);
    expect((await call(hr, 'PATCH', `${EMPLOYEE}/${id}`, { user: null })).status).toBe(200);
    expect((await stored('hr_employee', { id }))!.manager, 'the last copy stays').toBe(boss.id);
    expect((await call(hr, 'PATCH', `${EMPLOYEE}/${id}`, { manager: other.id })).status).toBe(200);
    expect((await stored('hr_employee', { id }))!.manager, 'and is HR\'s again').toBe(other.id);
  });

  it('one user is on one record, and is never replaced in one step', async () => {
    const person = await signUpPerson(verify, 'once@employee-record.test', { name: 'once', positions: ['hr_employee'] });
    const next = await signUpPerson(verify, 'next@employee-record.test', { name: 'next', positions: ['hr_employee'] });
    const id = await employee({ user: person.id });
    const second = await employee();
    expect((await call(hr, 'PATCH', `${EMPLOYEE}/${second}`, { user: person.id })).status).toBeGreaterThanOrEqual(400);
    for (const who of [hr, admin]) expect((await call(who, 'PATCH', `${EMPLOYEE}/${id}`, { user: next.id })).status).toBe(409);
    expect((await call(hr, 'PATCH', `${EMPLOYEE}/${id}`, { user: null })).status).toBe(200);
    expect((await call(hr, 'PATCH', `${EMPLOYEE}/${id}`, { user: next.id })).status).toBe(200);
    for (const path of [EMPLOYEE, PRIVATE]) {
      expect(await ids(person, path), `${path}: the former user`).toEqual([]);
      expect(await ids(next, path), `${path}: the new one`).toHaveLength(1);
    }
  });

  it('nobody links or unlinks themselves', async () => {
    const open = await employee();
    expect((await call(hr, 'PATCH', `${EMPLOYEE}/${open}`, { user: hr.id })).status).toBe(403);
    expect((await call(hr2, 'PATCH', `${EMPLOYEE}/${open}`, { user: hr.id })).status).toBe(200);
    expect((await call(hr, 'PATCH', `${EMPLOYEE}/${open}`, { user: null })).status).toBe(403);
    expect((await call(hr, 'DELETE', `${EMPLOYEE}/${open}`)).status, 'nor deletes the record').toBe(403);
    expect((await bankAccount(hr, open)).status, 'nor writes their own bank account').toBe(403);
    const made = await bankAccount(hr2, open);
    expect(made.status).toBe(201);
    expect((await call(hr, 'PATCH', `${BANK}/${made.body.id}`, { bank_name: 'Mine' })).status).toBe(403);
    expect((await call(hr, 'DELETE', `${BANK}/${made.body.id}`)).status).toBe(403);
  });

  it('is not filled with the user who entered the number, whoever changed the bank afterwards', async () => {
    const worker = await employee();
    const made = await bankAccount(hr, worker);
    expect((await call(hr2, 'PATCH', `${BANK}/${made.body.id}`, { bank_name: 'Example Bank, Main Branch' })).status).toBe(200);
    for (const who of [hr2, admin]) expect((await call(who, 'PATCH', `${EMPLOYEE}/${worker}`, { user: hr.id })).status).toBe(409);
  });

  it('a deleted user leaves the record, with Account empty', async () => {
    const gone = await signUpPerson(verify, 'gone@employee-record.test', { name: 'gone', positions: ['hr_employee'] });
    const id = await employee({ user: gone.id });
    // The app has no door that deletes a user; this is the engine's own delete.
    const engine = verify.kernel.getService('objectql') as Rec;
    for (const object of ['sys_session', 'sys_account', 'sys_user_position']) {
      for (const row of await verify.rows(object, { user_id: gone.id })) await engine.delete(object, { where: { id: row.id }, context: { isSystem: true } });
    }
    await engine.delete('sys_user', { where: { id: gone.id }, context: { isSystem: true } });
    const row = await stored('hr_employee', { id });
    expect(row).toBeDefined();
    expect(row!.user ?? null).toBeNull();
  });
});

describe('the bank account', () => {
  it('is written by HR alone; an administrator deletes and does nothing else', async () => {
    const worker = await employee();
    expect((await bankAccount(admin, worker)).status).toBe(403);
    const made = await bankAccount(hr, worker);
    for (const change of [{ account_number: '1' }, { account_holder: 'X' }]) expect((await call(admin, 'PATCH', `${BANK}/${made.body.id}`, change)).status).toBe(403);
    expect((await call(accountant, 'PATCH', `${BANK}/${made.body.id}`, { bank_name: 'X' })).status).toBe(403);
    expect((await call(hr, 'DELETE', `${EMPLOYEE}/${worker}`)).status, 'the employee is not deleted over it').toBeGreaterThanOrEqual(400);
    expect((await call(admin, 'DELETE', `${BANK}/${made.body.id}`)).status).toBe(200);
    expect(await restore(admin, String(made.body.id))).toBe(403);
    expect(await restore(hr, String(made.body.id))).toBeLessThan(300);
  });

  it('comes back from the recycle bin to whom Account names now, and not with a number they entered', async () => {
    const worker = await employee();
    const mine = await bankAccount(hr, worker);
    expect((await call(hr, 'DELETE', `${BANK}/${mine.body.id}`)).status).toBe(200);
    expect((await call(admin, 'PATCH', `${EMPLOYEE}/${worker}`, { user: null })).status).toBe(200);
    const joiner = await signUpPerson(verify, 'joiner@employee-record.test', { name: 'joiner', positions: ['hr_employee'] });
    expect((await call(hr, 'PATCH', `${EMPLOYEE}/${worker}`, { user: joiner.id })).status).toBe(200);
    expect(await restore(hr2, String(mine.body.id))).toBeLessThan(300);
    expect(await ids(joiner, BANK)).toEqual([String(mine.body.id)]);

    const second = await employee();
    const own = await bankAccount(li, second);
    expect(own.status).toBe(403);
    const keeper = await signUpPerson(verify, 'keeper@employee-record.test', { name: 'keeper', positions: ['hr_employee', 'hr_specialist'] });
    const entered = await bankAccount(keeper, second);
    expect((await call(keeper, 'DELETE', `${BANK}/${entered.body.id}`)).status).toBe(200);
    expect((await call(hr, 'PATCH', `${EMPLOYEE}/${second}`, { user: keeper.id })).status).toBe(200);
    for (const who of [keeper, hr2]) expect(await restore(who, String(entered.body.id))).toBe(403);
  });

  it('tells the person and the finance managers of every change, without the number', async () => {
    const person = await signUpPerson(verify, 'told@employee-record.test', { name: 'told', positions: ['hr_employee'] });
    const id = await employee({ name: 'Told Person', user: person.id });
    const title = 'Bank account of Told Person changed';
    const made = await bankAccount(hr, id);
    expect(await notices(title, 2)).toEqual(people(person, finance));
    expect((await call(hr, 'PATCH', `${BANK}/${made.body.id}`, { account_number: '999988887777' })).status).toBe(200);
    expect(await notices(title, 4)).toHaveLength(4);
    expect((await call(hr, 'PATCH', `${BANK}/${made.body.id}`, { account_number: '999988887777' })).status).toBe(200);
    expect(await notices(title, 4), 'nothing changed').toHaveLength(4);
    expect((await call(hr, 'DELETE', `${BANK}/${made.body.id}`)).status).toBe(200);
    expect(await notices(title, 6)).toHaveLength(6);
    const texts = JSON.stringify(await verify.rows('sys_inbox_message', { title }));
    expect(texts).not.toContain('999988887777');
    expect(texts).not.toContain('0000111122224567');
  });

  it('words the notice in the reader\'s language and opens the employee, not the bank account', async () => {
    const person = await signUpPerson(verify, 'reader@employee-record.test', { name: 'reader', positions: ['hr_employee'] });
    const engine = verify.kernel.getService('objectql') as Rec;
    await engine.update('sys_user', { id: person.id, locale: 'zh-CN' }, { where: { id: person.id }, context: { isSystem: true } });
    const id = await employee({ name: 'Reader Person', user: person.id });
    expect((await bankAccount(hr, id)).status).toBe(201);
    expect(await notices('Reader Person的银行账户有改动', 1)).toEqual([person.id]);
    const [message] = await verify.rows('sys_inbox_message', { title: 'Reader Person的银行账户有改动' });
    expect(JSON.stringify(message)).toContain(`hr_employee/${id}`);
  });

  it('a change of Account is told to both users, and to finance when there is a bank account', async () => {
    const a = await signUpPerson(verify, 'from@employee-record.test', { name: 'from', positions: ['hr_employee'] });
    const b = await signUpPerson(verify, 'to@employee-record.test', { name: 'to', positions: ['hr_employee'] });
    const id = await employee({ name: 'Moved Person', user: a.id });
    const title = 'Account on the employee record of Moved Person changed';
    expect(await notices(title, 1)).toEqual(people(a));
    expect((await call(hr, 'PATCH', `${EMPLOYEE}/${id}`, { user: null })).status).toBe(200);
    expect(await notices(title, 2)).toEqual(people(a, a));
    expect((await bankAccount(hr2, id)).status).toBe(201);
    expect((await call(hr, 'PATCH', `${EMPLOYEE}/${id}`, { user: b.id })).status).toBe(200);
    expect(await notices(title, 4)).toEqual(people(a, a, b, finance));
  });
});

describe('joining, leaving, coming back', () => {
  it('asks for a last day, not before joining, and empties it when they come back', async () => {
    const early = await employee({ last_day: '2026-12-31' });
    expect((await stored('hr_employee', { id: early }))!.last_day ?? null, 'an active one has none').toBeNull();
    const id = await employee();
    expect((await call(hr, 'PATCH', `${EMPLOYEE}/${id}`, { status: 'left' })).status).toBe(400);
    expect((await call(hr, 'PATCH', `${EMPLOYEE}/${id}`, { status: 'left', last_day: '2024-12-31' })).status).toBe(400);
    expect((await call(hr, 'PATCH', `${EMPLOYEE}/${id}`, { status: 'left', last_day: '2026-12-31' })).status).toBe(200);
    expect((await call(hr, 'PATCH', `${EMPLOYEE}/${id}`, { status: 'active' })).status).toBe(200);
    expect((await stored('hr_employee', { id }))!.last_day ?? null).toBeNull();
  });
});

it('no flow of these tests failed', async () => {
  const failed = (await verify.rows('sys_automation_run', {})).filter((r) => r.status !== 'completed').map((r) => [r.flow_name, r.status, r.error]);
  expect(failed).toEqual([]);
});
