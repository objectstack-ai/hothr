// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { MCPServerPlugin } from '@objectstack/mcp';
import { bootStackOnce, type VerifyStack } from '@objectstack/verify';
import artifact from '../objectstack.config';
import { dateFlows } from '../src/base/flows';
import { BOOT, signUpPerson, systemUpdate, type Person } from './helpers/verify-stack';

/**
 * ═══ The worked example of joining and leaving (docs/phases/06/design.md) ═══
 *
 * The steps of the dates: 1, 3, 7, 9, 10 and 11, with the people, days and numbers of the
 * design, in its order. The clock is the test's. The nightly run is called at 20:00 UTC of
 * the day that the design names, all its flows one after the other.
 */
type Rec = Record<string, any>;
const EMPLOYEE = '/data/hr_employee';
const NIGHTLY = dateFlows.filter((f) => f.type === 'schedule').map((f) => f.name);

let verify: VerifyStack;
let admin: Person;
const who: Record<string, Person> = {};
const record: Record<string, string> = {};
const read = new Set<string>();

const call = async (as: string, method: string, path: string, body?: Rec): Promise<{ status: number; body: Rec }> => {
  const res = await verify.apiAs(who[as]!.token, method, path, body);
  return { status: res.status, body: (await res.json().catch(() => ({}))) as Rec };
};
const ok = async (...args: Parameters<typeof call>): Promise<Rec> => {
  const { status, body } = await call(...args);
  expect(status, JSON.stringify([args, body])).toBeLessThan(300);
  return body;
};
const stored = async (name: string): Promise<Rec> => (await verify.rows('hr_employee', { id: record[name] }))[0]!;
const date = (value: unknown): string | null => (value ? (value instanceof Date ? value.toISOString() : String(value)).slice(0, 10) : null);
const at = (day: string, time = '09:00'): void => { vi.setSystemTime(Date.parse(`${day}T${time}:00Z`)); };
/** The notices since this was asked last, as `Name: title`. */
const told = async (): Promise<string[]> => {
  const names = Object.fromEntries(Object.entries(who).map(([name, p]) => [p.id, name]));
  let fresh: Rec[] = [];
  for (let quiet = 0, before = -1; quiet < 3; ) {
    await new Promise((r) => setTimeout(r, 60));
    fresh = (await verify.rows('sys_inbox_message', {})).filter((m) => !read.has(String(m.id)));
    quiet = fresh.length === before ? quiet + 1 : 0;
    before = fresh.length;
  }
  for (const m of fresh) read.add(String(m.id));
  return fresh.map((m) => `${names[String(m.user_id)] ?? m.user_id}: ${m.title}`).sort();
};
const night = async (day: string): Promise<string[]> => {
  at(day, '20:00');
  for (const name of NIGHTLY) {
    const run = await verify.flows.run(name, {}, { system: true });
    expect(run.success, JSON.stringify([name, run])).toBe(true);
  }
  return told();
};
const headcount = async (as: string): Promise<number> => {
  const response = await verify.api('/mcp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', Authorization: `Bearer ${who[as]!.token}` },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'query_dataset', arguments: { datasetName: 'hr_headcount', selection: { measures: ['headcount'] } } } }),
  });
  return JSON.parse(((await response.json()) as Rec).result.content[0].text).rows[0].headcount;
};
/** The names in a list, by its own filter. */
const list = async (as: string, view: string): Promise<string[]> => {
  const { config } = verify.metadata.items<Rec>('view').find((v) => v.name === `hr_employee.${view}`)!;
  const today = new Date().toISOString().slice(0, 10);
  const signs: Rec = { equals: '=', less_than: '<', is_null: 'is_null', is_not_null: 'is_not_null', is_empty: 'is_null', is_not_empty: 'is_not_null' };
  const filter = (config.filter as Rec[]).map((f) => [f.field, signs[f.operator] ?? f.operator, String(f.value ?? '').includes('today') ? today : f.value ?? true]);
  return ((await ok(as, 'GET', `${EMPLOYEE}?filter=${encodeURIComponent(JSON.stringify(filter))}`)).records as Rec[]).map((r) => r.name);
};

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: Date.parse('2027-01-10T09:00:00Z') });
  verify = await bootStackOnce(artifact, { ...BOOT, extraPlugins: [...(BOOT.extraPlugins ?? []), new MCPServerPlugin()] });
  const token = await verify.signIn();
  admin = { token, id: String((await verify.contextFor(token)).userId) };
  who.Admin = admin;
  const user = async (name: string, manager: string | null, ...positions: string[]): Promise<void> => {
    who[name] = await signUpPerson(verify, `${name.toLowerCase()}@dates-example.test`, { name, positions: ['hr_employee', ...positions] });
    if (manager) await ok('Admin', 'POST', '/auth/admin/set-user-manager', { userId: who[name].id, managerId: who[manager]!.id });
  };
  await user('Omar', null, 'hr_finance_manager');
  await user('Dana', 'Omar', 'hr_specialist');
  await user('Mark', 'Omar');
  await user('Li', 'Mark');
  await user('Ruth', 'Omar', 'hr_expense_accountant');
  // The story takes two years, and a session a week.
  for (const session of await verify.rows('sys_session', {})) await systemUpdate(verify, 'sys_session', { id: session.id, expires_at: '2040-01-01T00:00:00.000Z' });
  const people: [string, string, Rec][] = [
    ['1001', 'Omar', {}], ['1002', 'Dana', {}], ['1003', 'Mark', {}], ['1004', 'Li', { contract_end_date: '2027-02-12' }], ['1005', 'Ruth', {}],
    ['1006', 'Sam', { contract_end_date: '2027-06-30' }], ['1007', 'Ana', { contract_end_date: '2027-03-31' }], ['1008', 'Tom', { status: 'left', last_day: '2026-10-31' }],
    ['1009', 'Nora', { hire_date: '2027-02-01', probation_end_date: '2027-07-31' }],
  ];
  for (const [employee_number, name, more] of people) {
    const by = name === 'Dana' ? 'Admin' : 'Dana';
    const own = who[name] ? { user: who[name].id } : { manager: who.Mark!.id };
    record[name] = String((await ok(by, 'POST', EMPLOYEE, { employee_number, name, hire_date: '2024-03-01', ...own, ...more })).id);
  }
  await ok('Dana', 'PATCH', `${EMPLOYEE}/${record.Ana}`, { expense_filer: who.Li!.id });
  expect((await stored('Tom')).keep_data_until ?? null, 'before the number is set').toBeNull();
  await ok('Dana', 'POST', '/data/hr_setting', { keep_data_months: 24 });
  await told();
}, 120_000);
afterAll(() => { vi.useRealTimers(); });

it('the settings: 60, 30 and 24', async () => {
  expect((await verify.rows('hr_setting', {})).map((s) => [s.contract_notice_days, s.probation_notice_days, s.keep_data_months])).toEqual([[60, 30, 24]]);
});

it('1: the contract of Li is told in the run of 15 January to Dana and Mark alone; 10: Tom gets his date', async () => {
  expect(await night('2027-01-15')).toEqual(['Dana: End of the contract of Li: February 12, 2027', 'Mark: End of the contract of Li: February 12, 2027']);
  expect(date((await stored('Tom')).keep_data_until)).toBe('2028-10-31');
  expect(await night('2027-01-16'), 'once').toEqual([]);
});

it('3: the planned last day of Li: Dana reads the name of Ana at once, and nobody else anything', async () => {
  at('2027-01-20');
  await ok('Dana', 'PATCH', `${EMPLOYEE}/${record.Li}`, { planned_last_day: '2027-02-12' });
  expect(await told()).toEqual(['Dana: Li leaves: who takes over their people?']);
  const [notice] = await verify.rows('sys_inbox_message', { title: 'Li leaves: who takes over their people?' });
  expect(JSON.stringify(notice)).toMatch(/The planned last day is on the employee record\. Report to them: –\. They file expenses for: Ana\./);
  // That they find it nowhere else is in `./employee-dates-rights.test.ts`.
  for (const name of ['Li', 'Mark', 'Omar', 'Ruth']) expect(JSON.stringify((await call(name, 'GET', `${EMPLOYEE}/${record.Li}`)).body), name).not.toMatch(/planned_last_day|updated_/);
  expect(await list('Dana', 'leaving')).toEqual(['Li']);
});

it('11: Ana leaves a month after her contract ends, so its notice of 30 January is sent all the same', async () => {
  await ok('Dana', 'PATCH', `${EMPLOYEE}/${record.Ana}`, { planned_last_day: '2027-04-30' });
  expect(await told(), 'nobody depends on Ana').toEqual([]);
  expect(await night('2027-01-29')).toEqual([]);
  expect(await night('2027-01-30')).toEqual(['Dana: End of the contract of Ana: March 31, 2027', 'Mark: End of the contract of Ana: March 31, 2027']);
});

it('3: the administrator hears of Ana on 5 February, and nobody a second time of the contract of Li', async () => {
  expect(await night('2027-02-04')).toEqual([]);
  expect(await night('2027-02-05')).toEqual(['Admin: Li leaves: who takes over their people?']);
  expect(await night('2027-02-06')).toEqual([]);
});

it('6, the dates: Li stays until 26 February, which Dana hears at once and the administrator on 19 February', async () => {
  at('2027-02-08');
  await ok('Dana', 'PATCH', `${EMPLOYEE}/${record.Li}`, { contract_end_date: '2027-02-26', planned_last_day: '2027-02-26' });
  expect(await told()).toEqual(['Dana: Li leaves: who takes over their people?']);
  expect(await night('2027-02-18')).toEqual([]);
  expect(await night('2027-02-19')).toEqual(['Admin: Li leaves: who takes over their people?']);
});

it('7: in the run of 27 February Li is Left, and the headcount of Dana goes from 8 to 7', async () => {
  expect(await night('2027-02-26')).toEqual([]);
  expect((await stored('Li')).status, 'the last day is a working day').toBe('active');
  expect(await headcount('Dana')).toBe(8);
  expect(await night('2027-02-27')).toEqual(['Dana: Li has left']);
  const li = await stored('Li');
  expect([li.status, date(li.last_day), date(li.planned_last_day), date(li.keep_data_until)]).toEqual(['left', '2027-02-26', null, '2029-02-26']);
  expect(await headcount('Dana')).toBe(7);
  expect(await list('Dana', 'leaving')).toEqual(['Ana']);
});

it('1: the contract of Sam is told on 1 May, and the probation of Nora on 1 and 24 July', async () => {
  await ok('Dana', 'PATCH', `${EMPLOYEE}/${record.Ana}`, { planned_last_day: null });
  const both = (title: string) => [`Dana: ${title}`, `Mark: ${title}`];
  // Her contract ended while it was decided that she leaves; it is no longer, so the end is told now.
  expect(await night('2027-04-30')).toEqual(both('End of the contract of Ana: March 31, 2027'));
  expect(await night('2027-05-01')).toEqual(both('End of the contract of Sam: June 30, 2027'));
  expect(await night('2027-06-30'), 'the second one, as no run was called on 23 June').toEqual(both('End of the contract of Sam: June 30, 2027'));
  const nora = both('End of the probation of Nora: July 31, 2027');
  expect(await night('2027-07-01')).toEqual(nora);
  expect(await night('2027-07-23')).toEqual([]);
  expect(await night('2027-07-24')).toEqual(nora);
  expect(await night('2027-07-25')).toEqual([]);
});

it('9: in the run of 27 February 2029 Dana hears that the time is over, and Li is in Data to Review until it is reviewed', async () => {
  await night('2028-12-20'); // Tom, whose day is over
  expect(await night('2029-02-26')).toEqual([]);
  expect(await list('Dana', 'data_to_review')).toEqual(['Tom']);
  expect(await night('2029-02-27')).toEqual(['Dana: The time to keep the data of Li is over']);
  expect((await list('Dana', 'data_to_review')).sort()).toEqual(['Li', 'Tom']);
  await ok('Dana', 'PATCH', `${EMPLOYEE}/${record.Li}`, { data_reviewed_on: '2029-02-27' });
  expect(await list('Dana', 'data_to_review')).toEqual(['Tom']);
});

it('10: with 6 months, a last day of 31 August 2027 gives 29 February 2028', async () => {
  const [{ id }] = (await verify.rows('hr_setting', {})) as [Rec];
  await ok('Dana', 'PATCH', `/data/hr_setting/${id}`, { keep_data_months: 6 });
  await ok('Dana', 'PATCH', `${EMPLOYEE}/${record.Sam}`, { status: 'left', last_day: '2027-08-31' });
  expect(date((await stored('Sam')).keep_data_until)).toBe('2028-02-29');
  expect(date((await stored('Li')).keep_data_until), 'another number changes no date that is there').toBe('2029-02-26');
});

it('no step of these flows failed', async () => {
  const failed = (await verify.rows('sys_automation_run', {})).filter((r) => r.status !== 'completed' && r.status !== 'skipped');
  expect(failed.map((r) => [r.flow_name, r.status, r.error])).toEqual([]);
});
