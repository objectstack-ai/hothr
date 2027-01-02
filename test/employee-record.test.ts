// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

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
/** The status of a refusal and the sentence its reader is shown. */
const sentence = ({ status, body }: Answer): [number, string] => [status, String(body.error?.message ?? body.error ?? '')];
/** Somebody in HR who is on no employee record. */
const keeper = (name: string): Promise<Person> => signUpPerson(verify, `${name}@employee-record.test`, { name, positions: ['hr_employee', 'hr_specialist'] });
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
      for (const object of ['sys_activity', 'sys_audit_log']) {
        const trail = await call(who, 'GET', `/data/${object}?top=200`);
        expect(JSON.stringify(trail.body), `${object}: nor from the change history`).not.toContain('2031-07-23');
      }
    }
    const history = await call(hr, 'GET', '/data/sys_activity?top=200');
    expect(JSON.stringify(history.body), 'the date is in the history that HR reads').toContain('2031-07-23');
  });

  it('HR alone exports the employees, and nobody the private details or the bank accounts', async () => {
    const file = async (who: Person | string, path: string, format: string): Promise<number> =>
      (await verify.apiAs(typeof who === 'string' ? who : who.token, 'GET', `${path}/export?format=${format}`)).status;
    for (const format of ['xlsx', 'csv', 'json']) {
      expect(await file(hr, EMPLOYEE, format), format).toBe(200);
      for (const who of [finance, accountant, manager, li]) expect(await file(who, EMPLOYEE, format), format).toBe(403);
      for (const path of [PRIVATE, BANK]) for (const who of [hr, finance, accountant, manager, li, admin]) expect(await file(who, path, format), path).toBe(403);
    }
  });

  it('HR alone is offered Contracts Ending, which reads a date that finance may not', async () => {
    for (const who of [hr, finance, accountant, manager, li]) {
      const offered = who === hr;
      expect(JSON.stringify((await call(who, 'GET', '/meta/view?object=hr_employee')).body).includes('contracts_ending')).toBe(offered);
      expect((await call(who, 'GET', '/meta/view/hr_employee.contracts_ending')).status).toBe(offered ? 200 : 403);
    }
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

  it('an administrator creates private details and writes all of them but the number', async () => {
    const id = await employee();
    const first = String((await stored('hr_employee_private', { employee: id }))!.id);
    const all = { id_type: 'passport', birth_date: '1991-02-03', leave_reason: 'Moved away', home_address: '1 Sample Street' };
    for (const [field, value] of Object.entries(all)) expect((await call(admin, 'PATCH', `${PRIVATE}/${first}`, { [field]: value })).status, field).toBe(200);
    expect(await stored('hr_employee_private', { id: first })).toMatchObject(all);
    expect((await call(admin, 'DELETE', `${PRIVATE}/${first}`)).status).toBe(200);
    expect((await call(admin, 'POST', PRIVATE, { employee: id, ...all, id_number: 'N1' })).status, 'not with a number').toBe(403);
    expect((await call(admin, 'POST', PRIVATE, { employee: id, ...all })).status).toBe(201);
  });

  it('who entered the number, when it was restored and whose it is are sent to no position', async () => {
    const id = String((await stored('hr_employee_bank_account', { employee: record }))!.id);
    for (const who of [hr, accountant, li]) {
      const shown = (await call(who, 'GET', `${BANK}/${id}`)).body.record as Rec;
      expect(shown).toHaveProperty('account_number');
      for (const field of ['number_entered_by', 'restored_at', 'owner_id']) expect(shown).not.toHaveProperty(field);
    }
  });

  it('nor to somebody without any position, who reads their own bank account', async () => {
    const nobody = await signUpPerson(verify, 'nobody@employee-record.test', { name: 'No Position' });
    const made = (await call(hr, 'POST', EMPLOYEE, { employee_number: 'NP1', name: 'No Position', hire_date: '2026-01-05', user: nobody.id })).body;
    expect((await call(hr, 'POST', BANK, { employee: made.id, account_holder: 'No Position', bank_name: 'Example Bank', account_number: '0000111122224567' })).status).toBe(201);
    const shown = (await call(nobody, 'GET', BANK)).body.records as Rec[];
    expect(shown.map((row) => String(row.account_number).slice(-4))).toEqual(['4567']);
    for (const field of ['number_entered_by', 'restored_at', 'owner_id']) expect(shown[0]).not.toHaveProperty(field);
  });

  it('no finance manager reads account numbers in full, and HR alone document numbers', () => {
    const sets = verify.metadata.items<Rec>('permission').filter((s) => String(s.name).startsWith('hr_'));
    const holders = (capability: string): string[] => sets.filter((s) => (s.systemPermissions ?? []).includes(capability)).map((s) => s.name).sort();
    expect(holders('hr_view_bank_account')).toEqual(['hr_expense_accountant', 'hr_specialist']);
    expect(holders('hr_view_identity')).toEqual(['hr_specialist']);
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
    expect((await call(hr, 'PATCH', `${PRIVATE}/${id}`, { ...Object.fromEntries(allowed.map((f) => [f, edits[f]])), id_type: 'passport', birth_date: '1990-04-05', leave_reason: 'none' })).status).toBe(200);
    const shown = (await call(li, 'GET', `${PRIVATE}/${id}`)).body.record as Rec;
    expect(Object.keys(edits).filter((f) => !(f in shown)), 'exactly one is hidden from them').toEqual(['leave_reason']);
    const own = verify.metadata.items<Rec>('object').find((o) => o.name === 'hr_employee_private')!;
    const business = Object.entries(own.fields as Rec).filter(([, f]) => f.group).map(([name]) => name);
    expect(business.sort(), 'a field added later is named here first').toEqual(Object.keys(edits).sort());
    for (const path of [EMPLOYEE, BANK]) {
      const target = path === EMPLOYEE ? record : String((await stored('hr_employee_bank_account', { employee: record }))!.id);
      expect((await call(li, 'PATCH', `${path}/${target}`, path === EMPLOYEE ? { contract_end_date: '2030-01-01' } : { bank_name: 'Mine' })).status).toBe(403);
    }
  });

  it('a record shared by hand opens for nobody, now or after Account or a position changed', async () => {
    const person = await signUpPerson(verify, 'sharer@employee-record.test', { name: 'sharer', positions: ['hr_employee'] });
    const keeper = await signUpPerson(verify, 'sharing-hr@employee-record.test', { name: 'sharing-hr', positions: ['hr_employee', 'hr_specialist'] });
    const id = await employee({ user: person.id });
    const made = await bankAccount(hr, id);
    const details = String((await stored('hr_employee_private', { employee: id }))!.id);
    // Somebody with an account and no position holds the default set alone.
    const plain = await signUpPerson(verify, 'plain@employee-record.test', { name: 'plain' });
    const paths = [`${EMPLOYEE}/${id}`, `${PRIVATE}/${details}`, `${BANK}/${made.body.id}`];
    const share = (who: Person, path: string, to: Person): Promise<Answer> => call(who, 'POST', `${path}/shares`, { recipientType: 'user', recipientId: to.id, accessLevel: 'edit' });
    for (const path of paths) {
      // The platform takes the share: what it opens is what this is about.
      for (const [from, to] of [[person, other], [person, plain], [keeper, keeper]] as const) expect((await share(from, path, to)).status, path).toBe(201);
      for (const who of [other, plain]) expect((await call(who, 'GET', path)).status, path).toBe(404);
    }
    await call(other, 'PATCH', paths[1]!, { home_address: 'Written by somebody else' });
    expect((await stored('hr_employee_private', { id: details }))!.home_address ?? null).toBeNull();
    const [held] = await verify.rows('sys_user_position', { user_id: keeper.id, position: 'hr_specialist' });
    expect((await call(admin, 'DELETE', `/data/sys_user_position/${held!.id}`)).status).toBe(200);
    expect((await call(hr, 'PATCH', paths[0]!, { user: null })).status).toBe(200);
    for (const path of paths) for (const who of [other, keeper, person]) expect((await call(who, 'GET', path)).status, path).toBe(404);
  });

  it('what is private is not in the change history of anybody else, nor the reason for leaving in the person\'s', async () => {
    const details = String((await stored('hr_employee_private', { employee: record }))!.id);
    expect((await call(hr, 'PATCH', `${PRIVATE}/${details}`, { home_address: 'PRIVATE-HOME', leave_reason: 'PRIVATE-REASON' })).status).toBe(200);
    await new Promise((r) => setTimeout(r, 300));
    const trail = async (who: Person): Promise<string> =>
      JSON.stringify([(await call(who, 'GET', '/data/sys_activity?top=200')).body, (await call(who, 'GET', '/data/sys_audit_log?top=200')).body]);
    expect(await trail(hr), 'HR reads it there').toContain('PRIVATE-HOME');
    for (const who of [manager, finance, accountant, other]) expect(await trail(who)).not.toMatch(/PRIVATE-(HOME|REASON)/);
    expect(await trail(li)).not.toContain('PRIVATE-REASON');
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
    const first = await keeper('first');
    const second = await keeper('second');
    const made = await bankAccount(first, worker);
    expect((await call(hr2, 'PATCH', `${BANK}/${made.body.id}`, { bank_name: 'Example Bank, Main Branch' })).status).toBe(200);
    // Neither of the two is on a record, so nothing else can refuse them: the sentence says which rule did.
    const link = async (who: Person | string, user: Person | null): Promise<[number, string]> => sentence(await call(who, 'PATCH', `${EMPLOYEE}/${worker}`, { user: user?.id ?? null }));
    const ENTERED = [409, 'This user entered the bank account number on this record. Delete the bank account first, and let somebody else enter it afterwards.'];
    for (const who of [hr2, admin]) expect(await link(who, first)).toEqual(ENTERED);
    // Somebody else changes the number: from then on it is they who entered it.
    expect((await call(second, 'PATCH', `${BANK}/${made.body.id}`, { account_number: '5555666677778888' })).status).toBe(200);
    expect(await link(hr2, second)).toEqual(ENTERED);
    expect((await link(hr2, first))[0]).toBe(200);
  });

  it('a bank account and private details stay with their employee', async () => {
    const [from, to] = [await employee(), await employee()];
    const bank = String((await bankAccount(hr, from)).body.id);
    const details = String((await stored('hr_employee_private', { employee: from }))!.id);
    const others = String((await stored('hr_employee_private', { employee: to }))!.id);
    // The details of the other one go first: otherwise "one per employee" would refuse the move.
    expect((await call(hr, 'DELETE', `${PRIVATE}/${others}`)).status).toBe(200);
    for (const who of [hr, admin]) expect(sentence(await call(who, 'PATCH', `${PRIVATE}/${details}`, { employee: to }))).toEqual([409, 'The employee of this record cannot be changed.']);
    expect(sentence(await call(hr, 'PATCH', `${BANK}/${bank}`, { employee: to }))).toEqual([409, 'The employee of this record cannot be changed.']);
    expect([(await stored('hr_employee_bank_account', { id: bank }))!.employee, (await stored('hr_employee_private', { id: details }))!.employee]).toEqual([from, from]);
  });

  it('nobody deletes or restores their own record, and is told so; an administrator does both', async () => {
    const person = await keeper('own-record');
    const id = await employee({ user: person.id });
    const OWN = [403, 'Nobody deletes or restores their own employee record. Another HR person or an administrator does it.'];
    expect(sentence(await call(person, 'DELETE', `${EMPLOYEE}/${id}`))).toEqual(OWN);
    expect((await call(admin, 'DELETE', `${EMPLOYEE}/${id}`)).status).toBe(200);
    const entry = ((await call(hr, 'GET', `${EMPLOYEE}/recycle-bin`)).body.data.entries as Rec[]).find((e) => e.recordId === id)!;
    expect(sentence(await call(person, 'POST', `${EMPLOYEE}/recycle-bin/${entry.id}/restore`, {}))).toEqual(OWN);
    expect((await call(admin, 'POST', `${EMPLOYEE}/recycle-bin/${entry.id}/restore`, {})).status).toBe(200);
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
    for (const object of ['hr_employee', 'hr_employee_private']) {
      expect((await stored(object, object === 'hr_employee' ? { id } : { employee: id }))!.owner_id ?? null, object).toBeNull();
    }
  });

  it('the hand-over of a former employee\'s work leaves their record alone, and moves their reports without an account', async () => {
    const leaver = await signUpPerson(verify, 'handed@employee-record.test', { name: 'handed', positions: ['hr_employee'] });
    const successor = await signUpPerson(verify, 'successor@employee-record.test', { name: 'successor', positions: ['hr_employee'] });
    const id = await employee({ user: leaver.id });
    const report = await employee({ manager: leaver.id });
    const { status, body } = await call(admin, 'POST', `/security/users/${leaver.id}/assigned-work/transfer`, { toUserId: successor.id });
    expect(status).toBe(200);
    expect((body.data.objects as Rec[]).map((o) => [o.object, o.field, o.updated, o.failed])).toEqual([['hr_employee', 'user', 0, 1], ['hr_employee', 'manager', 1, 0]]);
    expect(await stored('hr_employee', { id })).toMatchObject({ user: leaver.id, owner_id: leaver.id });
    expect((await stored('hr_employee', { id: report }))!.manager).toBe(successor.id);
    for (const path of [EMPLOYEE, PRIVATE]) expect(await ids(successor, path), path).toEqual(path === EMPLOYEE ? [report] : []);
  });

  it('a deleted record comes back with its private details and the manager of today, and nobody brings back their own', async () => {
    const person = await signUpPerson(verify, 'back@employee-record.test', { name: 'back', positions: ['hr_employee', 'hr_specialist'] });
    const id = await employee({ user: person.id });
    expect((await call(hr, 'DELETE', `${EMPLOYEE}/${id}`)).status).toBe(200);
    expect(await ids(person, PRIVATE), 'its private details go with it').not.toContain(id);
    expect((await call(admin, 'POST', '/auth/admin/set-user-manager', { userId: person.id, managerId: manager.id })).status).toBe(200);
    const entry = ((await call(hr, 'GET', `${EMPLOYEE}/recycle-bin`)).body.data.entries as Rec[]).find((e) => e.recordId === id)!;
    expect((await call(person, 'POST', `${EMPLOYEE}/recycle-bin/${entry.id}/restore`, {})).status).toBe(403);
    expect((await call(hr, 'POST', `${EMPLOYEE}/recycle-bin/${entry.id}/restore`, {})).status).toBe(200);
    expect(await stored('hr_employee', { id })).toMatchObject({ user: person.id, owner_id: person.id, manager: manager.id });
    expect(await stored('hr_employee_private', { employee: id })).toMatchObject({ owner_id: person.id });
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

  it('private details come back from the recycle bin to whom Account names now', async () => {
    const [before, now] = [await signUpPerson(verify, 'before@employee-record.test', { name: 'before' }), await signUpPerson(verify, 'now@employee-record.test', { name: 'now' })];
    const id = await employee({ user: before.id });
    const details = String((await stored('hr_employee_private', { employee: id }))!.id);
    expect((await call(hr, 'DELETE', `${PRIVATE}/${details}`)).status).toBe(200);
    for (const user of [null, now.id]) expect((await call(hr, 'PATCH', `${EMPLOYEE}/${id}`, { user })).status).toBe(200);
    const entry = ((await call(hr, 'GET', `${PRIVATE}/recycle-bin`)).body.data.entries as Rec[]).find((e) => e.recordId === details)!;
    expect((await call(hr, 'POST', `${PRIVATE}/recycle-bin/${entry.id}/restore`, {})).status).toBe(200);
    expect(await ids(now, PRIVATE)).toEqual([details]);
    expect(await ids(before, PRIVATE)).toEqual([]);
  });

  it('tells of a new bank and of a new holder, each alone', async () => {
    const person = await signUpPerson(verify, 'alone@employee-record.test', { name: 'alone' });
    const id = await employee({ name: 'Alone Person', user: person.id });
    const title = 'Bank account of Alone Person changed';
    const made = await bankAccount(hr, id);
    expect(await notices(title, 2)).toHaveLength(2);
    for (const [change, count] of [[{ bank_name: 'Another Bank' }, 4], [{ account_holder: 'Another Holder' }, 6]] as const) {
      expect((await call(hr, 'PATCH', `${BANK}/${made.body.id}`, change)).status).toBe(200);
      expect(await notices(title, count), JSON.stringify(change)).toHaveLength(count);
    }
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
    expect(await restore(hr2, String(made.body.id))).toBe(200);
    expect(await notices(title, 8), 'restoring counts as creating').toHaveLength(8);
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
    const added = 'An account was added to the employee record of Moved Person';
    await new Promise((r) => setTimeout(r, 500));
    expect([...await notices(title, 0), ...await notices(added, 0)], 'a new record is no change').toEqual([]);
    expect((await call(hr, 'PATCH', `${EMPLOYEE}/${id}`, { user: null })).status).toBe(200);
    expect(await notices(title, 1)).toEqual(people(a));
    expect((await call(hr, 'PATCH', `${EMPLOYEE}/${id}`, { user: a.id })).status).toBe(200);
    expect(await notices(added, 1), 'without a bank account finance is not told').toEqual(people(a));
    expect((await call(hr, 'PATCH', `${EMPLOYEE}/${id}`, { user: null })).status).toBe(200);
    expect((await bankAccount(hr2, id)).status).toBe(201);
    expect((await call(hr, 'PATCH', `${EMPLOYEE}/${id}`, { user: b.id })).status).toBe(200);
    expect(await notices(added, 3)).toEqual(people(a, b, finance));
    expect(await notices(title, 2), 'who got an account does not read that it changed').toEqual(people(a, a));
  });
});

describe('what the screens offer', () => {
  const object = (name: string): Rec => verify.metadata.items<Rec>('object').find((o) => o.name === name)!;

  it('New, Import and Edit of a bank account to HR, Export to nobody', () => {
    const actions = object('hr_employee_bank_account').userActions as Rec;
    for (const action of ['create', 'import', 'edit']) {
      const { visibleWhen } = actions[action] as Rec;
      expect(visibleWhen.source ?? visibleWhen, action).toBe('"hr_specialist" in current_user.positions');
    }
    expect(actions.delete ?? true, 'an administrator deletes').toBe(true);
    for (const name of ['hr_employee_bank_account', 'hr_employee_private']) expect(object(name).userActions.exportCsv, name).toBe(false);
  });

  it('Status is no stage, and is a column of All Employees only', () => {
    expect(object('hr_employee').stageField).toBe(false);
    const columns = (view: string): string[] => (verify.metadata.items<Rec>('view').find((v) => v.name === `hr_employee.${view}`)!.config.columns as Rec[]).map((c) => c.field);
    expect([columns('all_employees').includes('status'), columns('active_employees').includes('status')]).toEqual([true, false]);
  });
});

describe('joining, leaving, coming back', () => {
  it('refuses a contract that ends before joining', async () => {
    const early = await call(hr, 'POST', EMPLOYEE, { employee_number: 'EARLY', name: 'Early', hire_date: '2027-01-01', contract_end_date: '2026-12-01' });
    expect(early.status).toBe(400);
    expect(JSON.stringify(early.body)).toContain('Contract Ends On must be on or after Joined On.');
    const id = await employee({ hire_date: '2027-01-01', contract_end_date: '2027-01-01' });
    expect((await call(hr, 'PATCH', `${EMPLOYEE}/${id}`, { contract_end_date: '2026-12-31' })).status).toBe(400);
    expect((await call(hr, 'PATCH', `${EMPLOYEE}/${id}`, { hire_date: '2027-01-02' })).status, 'nor by joining later').toBe(400);
  });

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
