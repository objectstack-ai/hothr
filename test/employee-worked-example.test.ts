// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import { beforeAll, expect, it } from 'vitest';
import { MCPServerPlugin } from '@objectstack/mcp';
import { bootStackOnce, type VerifyStack } from '@objectstack/verify';
import artifact from '../objectstack.config';
import { BOOT, signUpPerson, type Person } from './helpers/verify-stack';

/**
 * ═══ The worked example of the employee record (docs/phases/02/design.md) ═══
 *
 * Its eight people, the rows each of them reads, its lists, and its steps 1 to 8 in
 * their order. The numbers are the design's. The one difference: a manager reads
 * the end of a contract in My Team and is not offered Contracts Ending (#41).
 */
type Rec = Record<string, any>;
const EMPLOYEE = '/data/hr_employee';
const PRIVATE = '/data/hr_employee_private';
const BANK = '/data/hr_employee_bank_account';

let verify: VerifyStack;
let admin: string;
const who: Record<string, Person> = {};
const record: Record<string, string> = {};
const unit: Record<string, string> = {};

const call = async (as: string, method: string, path: string, body?: Rec): Promise<{ status: number; body: Rec }> => {
  const res = await verify.apiAs(as === 'Admin' ? admin : who[as]!.token, method, path, body);
  return { status: res.status, body: (await res.json().catch(() => ({}))) as Rec };
};
const ok = async (...args: Parameters<typeof call>): Promise<Rec> => {
  const { status, body } = await call(...args);
  expect(status, JSON.stringify([args, body])).toBeLessThan(300);
  return body;
};
const rows = async (as: string, path: string): Promise<Rec[]> => (await ok(as, 'GET', `${path}?top=200`)).records as Rec[];
const counts = async (as: string): Promise<number[]> => Promise.all([EMPLOYEE, PRIVATE, BANK].map(async (path) => (await rows(as, path)).length));
const stored = async (object: string, where: Rec): Promise<Rec> => (await verify.rows(object, where))[0]!;
const until = async (what: string, holds: () => Promise<boolean>): Promise<void> => {
  for (let i = 0; i < 60; i += 1) {
    if (await holds()) return;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error(`Waited too long for: ${what}`);
};
/** The names a view lists for its reader: its own filter and order, asked as the Console asks. */
const list = async (as: string, view: string): Promise<string[]> => {
  const { config } = verify.metadata.items<Rec>('view').find((v) => v.name === `hr_employee.${view}`)!;
  const filter = (config.filter as Rec[]).map((f) => [f.field, { equals: '=', less_than_or_equal: '<=' }[f.operator as string], f.value === '{current_user_id}' ? who[as]!.id : f.value]);
  const [{ field, order }] = config.sort as [Rec];
  const sort = order === 'desc' ? `-${field}` : field;
  return ((await ok(as, 'GET', `${EMPLOYEE}?sort=${sort}&filter=${encodeURIComponent(JSON.stringify(filter))}`)).records as Rec[]).map((r) => r.name);
};
const day = (n: number): string => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
const inbox = async (title: string): Promise<string[]> => {
  const names = Object.fromEntries(Object.entries(who).map(([name, p]) => [p.id, name]));
  return (await verify.rows('sys_inbox_message', { title })).map((m) => names[String(m.user_id)] ?? '?').sort();
};
const user = async (name: string, department: string | null, manager: string | null, ...positions: string[]): Promise<void> => {
  who[name] = await signUpPerson(verify, `${name.toLowerCase()}@worked-example.test`, { name, positions: ['hr_employee', ...positions] });
  if (manager) await ok('Admin', 'POST', '/auth/admin/set-user-manager', { userId: who[name].id, managerId: who[manager]!.id });
  if (department) await ok('Admin', 'POST', '/data/sys_business_unit_member', { user_id: who[name].id, business_unit_id: unit[department], is_primary: true });
};

beforeAll(async () => {
  verify = await bootStackOnce(artifact, { ...BOOT, extraPlugins: [...(BOOT.extraPlugins ?? []), new MCPServerPlugin()] });
  admin = await verify.signIn();
  for (const name of ['Office', 'Workshop', 'Sales']) unit[name] = String((await ok('Admin', 'POST', '/data/sys_business_unit', { name, kind: 'department' })).id);
  await user('Omar', 'Office', null, 'hr_finance_manager');
  await user('Dana', 'Office', 'Omar', 'hr_specialist');
  await user('Mark', 'Workshop', 'Omar');
  await user('Li', 'Sales', 'Mark');
  await user('Ruth', 'Office', 'Omar', 'hr_expense_accountant');
  await user('Hana', null, null, 'hr_specialist'); // who links Dana, and has no record
  const people: [string, string, Rec][] = [
    ['1001', 'Omar', {}], ['1002', 'Dana', {}], ['1003', 'Mark', {}], ['1004', 'Li', { contract_end_date: day(28) }], ['1005', 'Ruth', {}],
    ['1006', 'Sam', { contract_end_date: day(166) }], ['1007', 'Ana', { contract_end_date: day(75) }], ['1008', 'Tom', { status: 'left', last_day: '2026-10-31' }],
  ];
  for (const [employee_number, name, more] of people) {
    const own = who[name] ? { user: who[name].id } : { manager: who.Mark!.id, department: unit.Workshop };
    record[name] = String((await ok(name === 'Dana' ? 'Hana' : 'Dana', 'POST', EMPLOYEE, { employee_number, name, hire_date: '2024-03-01', ...own, ...more })).id);
  }
  for (const name of ['Li', 'Sam', 'Ana']) {
    const { id } = await stored('hr_employee_private', { employee: record[name] });
    await ok('Dana', 'PATCH', `${PRIVATE}/${id}`, { id_type: 'passport', id_number: 'X00001234', home_address: '12 Sample Street' });
    await ok('Dana', 'POST', BANK, { employee: record[name], account_holder: name, bank_name: 'Example Bank', account_number: '0000111122224567' });
  }
}, 120_000);

it('the rows each person reads, and whether the numbers are in full', async () => {
  const read = await Promise.all(['Dana', 'Omar', 'Ruth', 'Mark', 'Li', 'Admin'].map(async (as) => [as, ...(await counts(as))]));
  expect(read).toEqual([['Dana', 8, 8, 3], ['Omar', 8, 1, 0], ['Ruth', 8, 1, 3], ['Mark', 5, 1, 0], ['Li', 1, 1, 1], ['Admin', 8, 8, 3]]);
  expect((await rows('Mark', EMPLOYEE)).map((r) => r.name).sort()).toEqual(['Ana', 'Li', 'Mark', 'Sam', 'Tom']);
  const numbers = async (as: string, path: string, field: string): Promise<string[]> => [...new Set((await rows(as, path)).map((r) => String(r[field] ?? '')).filter(Boolean))];
  expect(await numbers('Dana', PRIVATE, 'id_number')).toEqual(['X00001234']);
  for (const as of ['Dana', 'Ruth']) expect(await numbers(as, BANK, 'account_number'), as).toEqual(['0000111122224567']);
  for (const as of ['Li', 'Admin']) {
    for (const [path, field, end] of [[PRIVATE, 'id_number', '1234'], [BANK, 'account_number', '4567']] as const) {
      const [shown, ...more] = await numbers(as, path, field);
      expect(more).toEqual([]);
      expect(shown!.endsWith(end), `${as}: ${field}`).toBe(true);
      expect(shown, `${as}: ${field}`).not.toMatch(/0000/);
    }
  }
});

it('the lists', async () => {
  const active = await list('Dana', 'active_employees');
  expect(active).toEqual(['Omar', 'Dana', 'Mark', 'Li', 'Ruth', 'Sam', 'Ana']);
  const names = Object.fromEntries(Object.entries(unit).map(([name, id]) => [id, name]));
  const by: Record<string, number> = {};
  for (const r of await rows('Dana', EMPLOYEE)) if (r.status === 'active') by[names[r.department]!] = (by[names[r.department]!] ?? 0) + 1;
  expect(by).toEqual({ Office: 3, Workshop: 3, Sales: 1 });
  expect(await list('Mark', 'my_team')).toEqual(['Li', 'Sam', 'Ana']);
  expect(await list('Li', 'my_team')).toEqual([]);
  expect(await list('Dana', 'contracts_ending')).toEqual(['Li', 'Ana']);
  await ok('Dana', 'PATCH', `${EMPLOYEE}/${record.Ana}`, { status: 'left', last_day: day(0) });
  expect(await list('Dana', 'contracts_ending'), 'Ana has left').toEqual(['Li']);
  await ok('Dana', 'PATCH', `${EMPLOYEE}/${record.Ana}`, { status: 'active' });
});

/** A tool of the MCP door, as an assistant of this person calls it. */
const mcp = async (as: string, name: string, args: Rec, language = 'en'): Promise<Rec> => {
  const response = await verify.api('/mcp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', Authorization: `Bearer ${as === 'Admin' ? admin : who[as]!.token}`, 'Accept-Language': language },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }),
  });
  const body = (await response.json()) as Rec;
  const text = body.result?.content?.[0]?.text;
  if (!text || body.result.isError) throw new Error(`${name} as ${as}: ${JSON.stringify(body)}`);
  return JSON.parse(text);
};
const headcount = async (as: string, by?: string): Promise<Rec[]> =>
  (await mcp(as, 'query_dataset', { datasetName: 'hr_headcount', selection: { measures: ['headcount'], ...(by ? { dimensions: [by] } : {}) } })).rows;
const split = async (as: string, by: string): Promise<Rec> => Object.fromEntries((await headcount(as, by)).map((r) => [r[by], r.headcount]));

it('headcount over MCP: 7, 4 and 1, for everybody what they may see', async () => {
  const counted = await Promise.all(['Dana', 'Omar', 'Ruth', 'Admin', 'Mark', 'Li', 'Hana'].map(async (as) => [as, (await headcount(as))[0]?.headcount ?? 0]));
  expect(counted).toEqual([['Dana', 7], ['Omar', 7], ['Ruth', 7], ['Admin', 7], ['Mark', 4], ['Li', 1], ['Hana', 7]]);
  expect(await split('Dana', 'department')).toEqual({ Office: 3, Workshop: 3, Sales: 1 });
  expect(await split('Mark', 'department')).toEqual({ Workshop: 3, Sales: 1 });
  expect(await split('Li', 'department')).toEqual({ Sales: 1 });
  expect(await split('Dana', 'employment_type')).toEqual({ 'Full-time': 7 });
});

it('headcount is found by the words of a question, and its name says whom it counts', async () => {
  for (const [language, label, terms] of [
    ['en', 'Headcount that you can see', ['headcount', 'how many employees', 'number of employees']],
    ['zh-CN', '你能看到的在职人数', ['在职人数', '员工人数', '多少员工']],
    ['ja-JP', '自分が見られる在籍人数', ['自分が見られる在籍人数']],
    ['es-ES', 'Plantilla que usted puede ver', ['Plantilla que usted puede ver']],
  ] as [string, string, string[]][]) {
    for (const term of terms) {
      const { datasets, nextStep } = await mcp('Li', 'list_datasets', { terms: [term] }, language);
      const found = (datasets as Rec[]).filter((d) => d.matches?.some((m: Rec) => String(m.member) === 'measures.headcount'));
      expect([term, nextStep?.decision, found.map((d) => d.label)]).toEqual([term, 'one_measure', [label]]);
    }
  }
});

it('the records over MCP are those each person reads in the app', async () => {
  const read = await Promise.all(['Dana', 'Omar', 'Ruth', 'Mark', 'Li', 'Admin'].map(async (as) =>
    [as, ...(await Promise.all(['hr_employee', 'hr_employee_private', 'hr_employee_bank_account'].map(async (objectName) => ((await mcp(as, 'query_records', { objectName, limit: 50 })).records as Rec[]).length)))]));
  expect(read).toEqual([['Dana', 8, 8, 3], ['Omar', 8, 1, 0], ['Ruth', 8, 1, 3], ['Mark', 5, 1, 0], ['Li', 1, 1, 1], ['Admin', 8, 8, 3]]);
  const numbers = async (as: string): Promise<string> => JSON.stringify(await Promise.all(['hr_employee_private', 'hr_employee_bank_account'].map((objectName) => mcp(as, 'query_records', { objectName, limit: 50 }))));
  expect(await numbers('Dana'), 'HR hands full numbers to the assistant; the manual says so').toMatch(/X00001234[^]*0000111122224567/);
  for (const as of ['Li', 'Admin']) expect(await numbers(as), as).not.toMatch(/X00001234|0000111122224567/);
  expect(JSON.stringify(await mcp('Omar', 'query_records', { objectName: 'hr_employee', limit: 50 }))).not.toContain('contract_end_date');
});

it('HR reads no expense, report or travel request of others', async () => {
  const day = '2026-11-02';
  const made: [string, Rec][] = [
    ['hr_expense', { name: 'Taxi', expense_date: day, category: 'travel', amount: 40 }],
    ['hr_expense_request', { name: 'Trip', destination: 'Beijing', start_date: day, end_date: day, estimated_amount: 500 }],
  ];
  for (const [object, doc] of made) await ok('Li', 'POST', `/data/${object}`, doc);
  await ok('Li', 'POST', '/actions/hr_expense/submit_for_reimbursement', { params: { _selectedIds: (await rows('Li', '/data/hr_expense')).map((r) => r.id) } });
  for (const object of ['hr_expense', 'hr_expense_report', 'hr_expense_request']) {
    expect(await rows('Omar', `/data/${object}`), object).toHaveLength(1);
    expect(await rows('Dana', `/data/${object}`), object).toEqual([]);
  }
});

it('the menu: one entry for each person, which opens on the list of their position', () => {
  const app = verify.metadata.items<Rec>('app').find((a) => a.name === 'hr_hothr')!;
  const entries = (app.navigation as Rec[]).filter((n) => n.objectName === 'hr_employee');
  expect(entries.map((n) => [n.label, n.viewName])).toEqual([['Employee Records', 'active_employees'], ['Employee Records', 'my_record']]);
  const source = (n: Rec): string => String(n.visible?.source ?? n.visible);
  const [keepers, rest] = entries.map(source);
  expect(keepers!.match(/"(hr_\w+)"/g)).toEqual(['"hr_specialist"', '"hr_finance_manager"', '"hr_expense_accountant"']);
  expect(rest, 'everybody else').toBe(`!(${keepers})`);
});

it('1: an administrator makes Omar Li\'s manager, and the record follows', async () => {
  await ok('Admin', 'POST', '/auth/admin/set-user-manager', { userId: who.Li!.id, managerId: who.Omar!.id });
  await until('the copy', async () => (await stored('hr_employee', { id: record.Li })).manager === who.Omar!.id);
  await until('Mark reads 4', async () => (await rows('Mark', EMPLOYEE)).length === 4);
  expect((await rows('Omar', EMPLOYEE)).length).toBe(8);
});

it('2: Dana changes the manager of Sam, and not of Li', async () => {
  await call('Dana', 'PATCH', `${EMPLOYEE}/${record.Li}`, { manager: who.Ruth!.id });
  expect((await stored('hr_employee', { id: record.Li })).manager).toBe(who.Omar!.id);
  await ok('Dana', 'PATCH', `${EMPLOYEE}/${record.Sam}`, { manager: who.Ruth!.id });
  expect((await stored('hr_employee', { id: record.Sam })).manager).toBe(who.Ruth!.id);
});

it('3: Sam gets a user, and reads their own record from then on', async () => {
  await user('Sam', null, 'Omar');
  expect(await counts('Sam')).toEqual([0, 0, 0]);
  await ok('Dana', 'PATCH', `${EMPLOYEE}/${record.Sam}`, { user: who.Sam!.id });
  const title = 'Account on the employee record of Sam changed';
  await until('two notices', async () => (await inbox(title)).length >= 2);
  expect(await inbox(title)).toEqual(['Omar', 'Sam']);
  expect(await counts('Sam')).toEqual([1, 1, 1]);
  const sam = await stored('hr_employee', { id: record.Sam });
  expect([sam.manager, sam.department ?? null]).toEqual([who.Omar!.id, null]);
});

it('4: one user is on one record, and is replaced only after Account was emptied', async () => {
  expect((await call('Dana', 'PATCH', `${EMPLOYEE}/${record.Ana}`, { user: who.Li!.id })).status).toBe(409);
  await user('Another', null, null);
  expect((await call('Dana', 'PATCH', `${EMPLOYEE}/${record.Sam}`, { user: who.Another!.id })).status).toBe(409);
});

it('5: a new account number of Li is told to Li and Omar, and Ruth reads it', async () => {
  const title = 'Bank account of Li changed';
  await until('the notices of its making', async () => (await inbox(title)).length === 2);
  const { id } = await stored('hr_employee_bank_account', { employee: record.Li });
  await ok('Dana', 'PATCH', `${BANK}/${id}`, { account_number: '9999000088887777' });
  await until('the notices of the change', async () => (await inbox(title)).length >= 4);
  expect(await inbox(title)).toEqual(['Li', 'Li', 'Omar', 'Omar']);
  expect((await ok('Ruth', 'GET', `${BANK}/${id}`)).record.account_number).toBe('9999000088887777');
});

it('6: Dana writes neither their own bank account nor their own Account', async () => {
  expect((await call('Dana', 'POST', BANK, { employee: record.Dana, account_holder: 'Dana', bank_name: 'B', account_number: '1' })).status).toBe(403);
  expect((await call('Dana', 'PATCH', `${EMPLOYEE}/${record.Dana}`, { user: null })).status).toBe(403);
});

it('7: Li changes the address and nothing else; Ruth is shown no end of the contract', async () => {
  const details = await stored('hr_employee_private', { employee: record.Li });
  await ok('Li', 'PATCH', `${PRIVATE}/${details.id}`, { home_address: '14 Sample Street' });
  await call('Li', 'PATCH', `${PRIVATE}/${details.id}`, { id_number: 'Y1' });
  expect(await stored('hr_employee_private', { id: details.id })).toMatchObject({ home_address: '14 Sample Street', id_number: 'X00001234' });
  const bank = await stored('hr_employee_bank_account', { employee: record.Li });
  for (const [path, change] of [[`${EMPLOYEE}/${record.Li}`, { contract_end_date: day(400) }], [`${BANK}/${bank.id}`, { bank_name: 'Mine' }]] as const) {
    expect((await call('Li', 'PATCH', path, change)).status, path).toBe(403);
  }
  expect((await ok('Ruth', 'GET', `${EMPLOYEE}/${record.Li}`)).record).not.toHaveProperty('contract_end_date');
});

it('8: without the HR position Dana reads only their own', async () => {
  const held = await stored('sys_user_position', { user_id: who.Dana!.id, position: 'hr_specialist' });
  await ok('Admin', 'DELETE', `/data/sys_user_position/${held.id}`);
  expect(await counts('Dana')).toEqual([1, 1, 0]);
});
