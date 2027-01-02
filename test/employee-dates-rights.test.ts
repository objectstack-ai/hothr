// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { beforeAll, describe, expect, it } from 'vitest';
import { MCPServerPlugin } from '@objectstack/mcp';
import { bootStackOnce, type VerifyStack } from '@objectstack/verify';
import artifact from '../objectstack.config';
import { HrEmployeeSet, HrUserSet } from '../src/base/security/permission-sets';
import { BOOT, signUpPerson, systemUpdate, type Person } from './helpers/verify-stack';

/**
 * ═══ Nobody but HR and administrators finds that somebody is leaving ═══
 * (docs/phases/06/design.md, *New on the employee record*)
 *
 * Every door, as every position. A date that nobody else has is the mark: wherever it
 * turns up in an answer, somebody was shown it. Each door is opened as HR too, so that a
 * door which is shut to everybody, or asked in the wrong way, proves nothing.
 */
type Rec = Record<string, any>;
interface Answer { status: number; text: string }

const EMPLOYEE = '/data/hr_employee';
const MARK = { planned_last_day: '2031-07-23', keep_data_until: '2033-05-17', data_reviewed_on: '2033-06-19' } as const;
const DATES = Object.keys(MARK) as (keyof typeof MARK)[];
const WITHHELD = [...DATES, 'updated_at', 'updated_by'] as const;
const SHOWN = /2031-07-23|2033-05-17|2033-06-19|planned_last_day|keep_data_until|data_reviewed_on|Planned Last Day|Keep Data Until|Data Reviewed On/;

// An administrator of the organization alone reads no employee record at all, since phase 2.
const READERS = ['hr', 'hr_by_set', 'admin'] as const;
const OTHERS = ['org_admin', 'org_owner', 'boss', 'li', 'manager', 'filer', 'finance', 'accountant', 'other', 'nobody', 'viewer', 'former_hr', 'delegate'] as const;
type Name = (typeof READERS)[number] | (typeof OTHERS)[number];

let verify: VerifyStack;
const who = {} as Record<Name, Person & { key: string }>;
let leaving: string;
let worker: string;
let boss: string;
let gone: string;
let request: string;

const ask = async (as: Name, method: string, path: string, body?: Rec): Promise<Answer> => {
  const res = await verify.apiAs(who[as].token, method, path, body);
  return { status: res.status, text: await res.text() };
};
const ok = async (...args: Parameters<typeof ask>): Promise<Rec> => {
  const { status, text } = await ask(...args);
  expect(status, `${JSON.stringify(args)} ${text}`).toBeLessThan(300);
  return JSON.parse(text) as Rec;
};
/** A tool of the MCP door, with the API key of this person. Browser sign-in is not tried: objectstack#48389. */
const tool = async (as: Name, name: string, args: Rec): Promise<{ refused: boolean; text: string }> => {
  const response = await verify.api('/mcp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', 'x-api-key': who[as].key },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }),
  });
  const body = (await response.json()) as Rec;
  expect(response.status, JSON.stringify(body)).toBe(200);
  return { refused: Boolean(body.error ?? body.result?.isError), text: JSON.stringify(body.result?.content ?? body.error) };
};
const q = (value: unknown): string => encodeURIComponent(JSON.stringify(value));
const settle = () => new Promise((r) => setTimeout(r, 400));
const count = { function: 'count', alias: 'n' };

beforeAll(async () => {
  verify = await bootStackOnce(artifact, { ...BOOT, extraPlugins: [...(BOOT.extraPlugins ?? []), new MCPServerPlugin()] });
  const admin = await verify.signIn();
  const { userId, tenantId } = await verify.contextFor(admin);
  const keyOf = async (token: string): Promise<string> => {
    const made = (await (await verify.apiAs(token, 'POST', '/keys', { name: 'assistant' })).json()) as Rec;
    return String(made.data?.key ?? made.key);
  };
  const person = async (name: Name, positions: string[], permissionSets: string[] = []): Promise<void> => {
    who[name] = { ...(await signUpPerson(verify, `${name}@dates-rights.test`, { name: `Rights ${name}`, positions, permissionSets })), key: '' };
  };
  who.admin = { token: admin, id: String(userId), key: '' };
  await person('hr', ['hr_employee', 'hr_specialist']);
  await person('hr_by_set', ['hr_employee'], ['hr_specialist']);
  for (const role of ['org_admin', 'org_owner', 'delegate'] as const) {
    await person(role, [], role === 'delegate' ? ['viewer_readonly'] : []);
    const [member] = await verify.rows('sys_member', { user_id: who[role].id });
    await systemUpdate(verify, 'sys_member', { id: member!.id, role: { org_admin: 'admin', org_owner: 'owner', delegate: 'delegated_admin' }[role] });
  }
  await person('li', ['hr_employee']);
  await person('manager', ['hr_employee']);
  await person('filer', ['hr_employee']);
  await person('boss', ['hr_employee']);
  await person('finance', ['hr_employee', 'hr_finance_manager']);
  await person('accountant', ['hr_employee', 'hr_expense_accountant']);
  await person('other', ['hr_employee']);
  await person('nobody', []);
  await person('viewer', ['hr_employee'], ['viewer_readonly']);
  await person('former_hr', ['hr_employee']);
  await verify.seed('sys_user_position', [{ user_id: who.former_hr.id, position: 'hr_specialist', organization_id: tenantId, valid_until: '2026-01-01T00:00:00.000Z' }]);
  await verify.seed('sys_user_permission_set', [{ user_id: who.former_hr.id, permission_set: 'hr_specialist', valid_until: '2026-01-01T00:00:00.000Z' }]);
  for (const name of Object.keys(who) as Name[]) who[name].key = await keyOf(who[name].token);

  await ok('admin', 'POST', '/auth/admin/set-user-manager', { userId: who.li.id, managerId: who.manager.id });
  const make = async (employee_number: string, name: string, more: Rec): Promise<string> => String((await ok('hr', 'POST', EMPLOYEE, { employee_number, name, hire_date: '2024-03-01', ...more })).id);
  await make('R0', 'Filer', { user: who.filer.id });
  leaving = await make('R1', 'Li Marked', { user: who.li.id });
  boss = await make('R7', 'Boss Marked', { user: who.boss.id });
  worker = await make('R2', 'Ana Marked', { manager: who.manager.id, expense_filer: who.filer.id });
  gone = await make('R3', 'Tom Marked', { manager: who.manager.id, expense_filer: who.filer.id });
  // Somebody depends on each of the two who leave, so that HR is sent a notice about them.
  await make('R4', 'Bert Below', { manager: who.li.id });
  await make('R5', 'Carl Below', { expense_filer: who.li.id });
  await make('R6', 'Dora Below', { manager: who.boss.id });
  const type = (await ok('hr', 'GET', '/data/hr_leave_type?top=50')).records[0];
  request = String((await ok('li', 'POST', '/data/hr_leave_request', { leave_type: type.id, start_date: '2027-03-01', end_date: '2027-03-02' })).id);
  await settle();
}, 180_000);

describe('what HR enters is found nowhere', () => {
  const seen: Partial<Record<Name, { ids: string[]; record: string; headers: string }>> = {};
  /** What a person has of the record, and the rows of its history. */
  const look = async (as: Name) => {
    const res = await verify.apiAs(who[as].token, 'GET', `${EMPLOYEE}/${leaving}`);
    const trail = JSON.parse((await ask(as, 'GET', '/data/sys_activity?top=500')).text).records ?? [];
    const headers = JSON.stringify([...res.headers].filter(([name]) => !/^(date|x-request-id|x-ratelimit|ratelimit|server-timing|traceparent)/i.test(name)));
    return { record: await res.text(), headers, ids: (trail as Rec[]).map((r) => String(r.id)).sort() };
  };

  it('nor is there any sign that something was changed: the record, its headers and its history are as before', async () => {
    for (const name of [...READERS, ...OTHERS]) seen[name] = await look(name);
    await ok('hr', 'PATCH', `${EMPLOYEE}/${leaving}`, { planned_last_day: MARK.planned_last_day });
    await ok('hr', 'PATCH', `${EMPLOYEE}/${worker}`, { planned_last_day: MARK.planned_last_day });
    // And one whom HR sets to Left, of whom the administrators hear at once.
    await ok('hr', 'PATCH', `${EMPLOYEE}/${boss}`, { planned_last_day: MARK.planned_last_day });
    await settle();
    for (const name of OTHERS) expect(await look(name), name).toEqual(seen[name]);
    for (const name of READERS) {
      const now = await look(name);
      expect(now.record, name).toContain(MARK.planned_last_day);
      expect(now.record, name).not.toBe(seen[name]!.record);
      expect(now.ids.length, name).toBeGreaterThan(seen[name]!.ids.length);
    }
  });

  it('a nightly run that tells HR and the manager leaves no line in the history of the record', async () => {
    const ends = new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10);
    const id = String((await ok('hr', 'POST', EMPLOYEE, { employee_number: 'R9', name: 'Ines Ending', manager: who.manager.id, hire_date: '2024-03-01', contract_end_date: ends, probation_end_date: ends })).id);
    await settle();
    const all = ['finance', 'accountant', 'viewer', 'manager', 'hr', 'admin'] as const;
    const trail = async (as: Name) => (JSON.parse((await ask(as, 'GET', '/data/sys_activity?top=500')).text).records as Rec[]).filter((r) => r.record_id === id).map((r) => r.id).sort();
    const before = await Promise.all(all.map(trail));
    for (const flow of ['employee_contract_ends_notice', 'employee_probation_ends_notice']) expect((await verify.flows.run(flow, {}, { system: true })).success).toBe(true);
    await expect.poll(async () => (await verify.rows('sys_inbox_message', { user_id: who.manager.id })).filter((m) => String(m.title).includes('Ines Ending')).length, { timeout: 5000 }).toBe(2);
    await settle();
    expect(await Promise.all(all.map(trail))).toEqual(before);
  });

  it('a change of it together with something that they read shows the other thing alone', async () => {
    await ok('hr', 'PATCH', `${EMPLOYEE}/${leaving}`, { planned_last_day: '2031-07-22', job_title: 'Welder in chief' });
    await ok('hr', 'PATCH', `${EMPLOYEE}/${leaving}`, { planned_last_day: MARK.planned_last_day });
    await settle();
    for (const name of OTHERS) expect((await ask(name, 'GET', '/data/sys_activity?top=500')).text, name).not.toMatch(/2031-07-2|planned_last_day|Planned Last Day/);
  });

  it('the three dates of two people are there for what follows', async () => {
    await ok('hr', 'PATCH', `${EMPLOYEE}/${gone}`, { status: 'left', last_day: '2026-10-31' });
    await ok('hr', 'PATCH', `${EMPLOYEE}/${gone}`, { keep_data_until: MARK.keep_data_until, data_reviewed_on: MARK.data_reviewed_on });
    await settle();
    const [left] = await verify.rows('hr_employee', { id: gone });
    for (const field of ['keep_data_until', 'data_reviewed_on'] as const) expect(String(left![field] instanceof Date ? left![field].toISOString() : left![field])).toContain(MARK[field]);
  });
});

/** A question that names the field. HR is answered; everybody else is refused, or is not told. */
const QUESTIONS: [string, (as: Name, field: string, value: string) => Promise<Answer>][] = [
  ['a filter', (as, field, value) => ask(as, 'GET', `${EMPLOYEE}?filter=${q({ [field]: value })}`)],
  ['a filter for empty', (as, field) => ask(as, 'GET', `${EMPLOYEE}?filter=${q({ [field]: { $ne: null } })}`)],
  ['a filter in an OR', (as, field, value) => ask(as, 'POST', `${EMPLOYEE}/query`, { where: { $or: [{ [field]: value }, { name: 'x' }] } })],
  ['a parameter of the address', (as, field, value) => ask(as, 'GET', `${EMPLOYEE}?${field}=${value}`)],
  ['a sort', (as, field) => ask(as, 'GET', `${EMPLOYEE}?sort=${field}`)],
  ['a sort, the other way', (as, field) => ask(as, 'GET', `${EMPLOYEE}?sort=-${field}`)],
  ['a group', (as, field) => ask(as, 'POST', `${EMPLOYEE}/query`, { groupBy: [field], aggregations: [count] })],
  ['a minimum', (as, field) => ask(as, 'POST', `${EMPLOYEE}/query`, { aggregations: [{ function: 'min', field, alias: 'n' }] })],
  ['a figure of their own', (as, field) => ask(as, 'POST', '/analytics/dataset/query', {
    dataset: { name: 'mine', label: 'Mine', object: 'hr_employee', dimensions: [{ name: 'by', label: 'By', field }], measures: [{ name: 'people', label: 'People', aggregate: 'count' }] },
    selection: { dimensions: ['by'], measures: ['people'] },
  })],
  ['a count with a filter', (as, field, value) => ask(as, 'POST', `${EMPLOYEE}/query`, { where: { [field]: value }, aggregations: [count] })],
];

describe.each(WITHHELD)('%s', (field) => {
  const value = (MARK as Rec)[field] ?? (field === 'updated_at' ? '2027-01-02T00:00:00.000Z' : 'id-of-somebody');
  const row = () => (field === 'planned_last_day' ? [leaving, worker] : [gone]);

  it('is on no record, in no list, and in none that asks for it', async () => {
    for (const name of OTHERS) {
      for (const id of [leaving, worker, gone]) {
        const one = await ask(name, 'GET', `${EMPLOYEE}/${id}`);
        expect([200, 404], name).toContain(one.status);
        expect(one.text, `${name}: ${id}`).not.toMatch(new RegExp(`${value}|"${field}"`));
      }
      for (const path of [`${EMPLOYEE}?top=200`, `${EMPLOYEE}?top=200&select=id,name,${field}`, `${EMPLOYEE}?fields=id,name,${field}`]) {
        const list = await ask(name, 'GET', path);
        if (list.status === 200) for (const r of JSON.parse(list.text).records as Rec[]) expect(r, `${name}: ${path}`).not.toHaveProperty(field);
        else expect(list.status, `${name}: ${path}`).toBe(403);
      }
      const query = await ask(name, 'POST', `${EMPLOYEE}/query`, { fields: ['id', 'name', field] });
      if (query.status === 200) for (const r of JSON.parse(query.text).records as Rec[]) expect(r, name).not.toHaveProperty(field);
      else expect(query.status, name).toBe(403);
    }
    for (const name of READERS) for (const id of row()) expect(JSON.parse((await ask(name, 'GET', `${EMPLOYEE}/${id}`)).text).record[field], name).toBeTruthy();
  });

  // The platform takes no minimum of a lookup, for anybody.
  it.each(QUESTIONS.filter(([what]) => !(what === 'a minimum' && field === 'updated_by')))('%s on it', async (_, question) => {
    for (const name of OTHERS) {
      const { status, text } = await question(name, field, value);
      expect(status, `${name}: ${text.slice(0, 300)}`).toBe(403);
      // The refusal is the same whether somebody has such a date or not.
      expect(text).not.toMatch(/Marked/);
    }
    for (const name of READERS) expect((await question(name, field, value)).status, name).toBe(200);
  });

  it('through a record that names the employee: a path, or the record opened along', async () => {
    const path = `employee.${field}`;
    for (const name of OTHERS) {
      for (const [what, answer] of [
        ['filter', await ask(name, 'GET', `/data/hr_leave_request?filter=${q({ [path]: value })}`)],
        ['filter, nested', await ask(name, 'POST', '/data/hr_leave_request/query', { where: { employee: { [field]: value } } })],
        ['sort', await ask(name, 'GET', `/data/hr_leave_request?sort=${path}`)],
        ['group', await ask(name, 'POST', '/data/hr_leave_request/query', { groupBy: [path], aggregations: [count] })],
        ['select', await ask(name, 'POST', '/data/hr_leave_request/query', { fields: ['id', path] })],
        ['expand', await ask(name, 'GET', '/data/hr_leave_request?expand=employee')],
        ['expand, asked', await ask(name, 'POST', '/data/hr_leave_request/query', { expand: { employee: { fields: ['id', 'name', field] } } })],
        ['expand, filtered', await ask(name, 'POST', '/data/hr_leave_request/query', { expand: { employee: { where: { [field]: value } } } })],
      ] as const) {
        if (answer.status >= 400) continue;
        const rows = (JSON.parse(answer.text).records ?? []) as Rec[];
        for (const r of rows) {
          expect(JSON.stringify(r.employee ?? null), `${name}: ${what}`).not.toMatch(new RegExp(`"${field}"`));
          expect(Object.keys(r).filter((k) => k.startsWith('employee.') || k === field && r.employee === undefined), `${name}: ${what}`).toEqual([]);
        }
        expect(answer.text, `${name}: ${what}`).not.toContain((MARK as Rec)[field] ?? '§');
        // A question that is not refused may not answer: it finds the same whether the date fits or not.
        if (what.startsWith('filter') || what === 'expand, filtered') {
          const wrong = '1999-01-01';
          const again = what === 'filter' ? await ask(name, 'GET', `/data/hr_leave_request?filter=${q({ [path]: wrong })}`)
            : what === 'filter, nested' ? await ask(name, 'POST', '/data/hr_leave_request/query', { where: { employee: { [field]: wrong } } })
              : await ask(name, 'POST', '/data/hr_leave_request/query', { expand: { employee: { where: { [field]: wrong } } } });
          expect(JSON.stringify(JSON.parse(again.text).records), `${name}: ${what}`).toBe(JSON.stringify(rows));
        }
      }
    }
  });

  it('over MCP, with an API key', async () => {
    const args = { objectName: 'hr_employee', limit: 50 };
    for (const name of OTHERS) {
      for (const [what, answer] of [
        ['records', await tool(name, 'query_records', args)],
        ['fields', await tool(name, 'query_records', { ...args, fields: ['id', 'name', field] })],
        ['one', await tool(name, 'get_record', { objectName: 'hr_employee', recordId: row()[0] })],
      ] as const) expect(answer.text.replace(/Field[^"]*(not|withheld|permitted)[^"]*/gi, ''), `${name}: ${what}`).not.toMatch(new RegExp(`${(MARK as Rec)[field] ?? '§'}|${field}\\\\":`));
      for (const [what, answer] of [
        ['filter', await tool(name, 'query_records', { ...args, where: { [field]: value } })],
        ['sort', await tool(name, 'query_records', { ...args, orderBy: [{ field, order: 'asc' }] })],
        ['group', await tool(name, 'aggregate_records', { objectName: 'hr_employee', groupBy: [field], aggregations: [count] })],
        ['minimum', await tool(name, 'aggregate_records', { objectName: 'hr_employee', aggregations: [{ function: 'min', field, alias: 'n' }] })],
        ['a figure, filtered', await tool(name, 'query_dataset', { datasetName: 'hr_headcount', selection: { measures: ['headcount'], runtimeFilter: { [field]: value } } })],
      ] as const) expect(answer.refused, `${name}: ${what}: ${answer.text.slice(0, 300)}`).toBe(true);
    }
    for (const name of ['hr', 'admin'] as const) {
      for (const answer of [
        await tool(name, 'query_records', { ...args, where: { [field]: value } }), await tool(name, 'query_records', { ...args, orderBy: [{ field, order: 'asc' }] }),
        await tool(name, 'aggregate_records', { objectName: 'hr_employee', groupBy: [field], aggregations: [count] }),
        ...(field === 'updated_by' ? [] : [await tool(name, 'aggregate_records', { objectName: 'hr_employee', aggregations: [{ function: 'min', field, alias: 'n' }] })]),
        await tool(name, 'query_dataset', { datasetName: 'hr_headcount', selection: { measures: ['headcount'], runtimeFilter: { [field]: value } } }),
      ]) expect(answer.refused, `${name}: ${answer.text.slice(0, 300)}`).toBe(false);
    }
  });
});

describe('the other doors', () => {
  it('no search finds somebody by one of the dates', async () => {
    for (const value of Object.values(MARK)) {
      for (const name of OTHERS) {
        for (const path of [`/search?q=${value}&limit=50`, `${EMPLOYEE}?search=${value}`]) {
          const { status, text } = await ask(name, 'GET', path);
          // The search answers everybody, whatever they may not read of an employee.
          expect(status, `${name}: ${path}: ${text}`).toBe(200);
          expect(text, `${name}: ${path}`).not.toMatch(/Marked/);
        }
      }
    }
    for (const name of ['li', 'manager', 'filer', 'finance'] as const) expect((await ask(name, 'GET', '/search?q=Marked&limit=50')).text, name).not.toMatch(SHOWN);
  });

  /** Whom the platform lets read its own log of notices and of the runs of flows. An app cannot narrow that. */
  const LOG = ['org_admin', 'org_owner', 'viewer', 'delegate'] as const;
  const LOGS = ['sys_notification', 'sys_notification_delivery', 'sys_automation_run'];
  const TRAILS = [...LOGS, 'sys_activity', 'sys_audit_log', 'sys_notification_receipt', 'sys_inbox_message', 'sys_email'];

  it('the log of notices and runs: the day of leaving is written in none of them, and who does not read the log finds neither', async () => {
    await ok('hr', 'PATCH', `${EMPLOYEE}/${boss}`, { status: 'left', last_day: '2026-11-17' });
    await expect.poll(async () => (await verify.rows('sys_inbox_message', { user_id: who.admin.id })).filter((m) => String(m.title).startsWith('Boss Marked leaves')).length, { timeout: 5000 }).toBe(1);
    await settle();
    // The notices and the runs are there, in each of the three.
    const all = Object.fromEntries(await Promise.all(LOGS.map(async (object) => [object, JSON.stringify((await verify.rows(object, {})).filter((r) => /employee_leaving|hr_employee_dependents/.test(JSON.stringify(r))))] as const)));
    for (const object of LOGS) for (const id of [leaving, boss]) expect(all[object], `${object}: ${id}`).toContain(id);
    const DAY = /2031-07-23|July 23|23 July|07\/23/;
    for (const object of LOGS) expect(all[object], `${object}: the day`).not.toMatch(/2031-07-23|July 23|23 July|07\/23|2026-11-17|November 17/);
    for (const object of TRAILS) {
      for (const name of OTHERS) {
        const answers = [await ask(name, 'GET', `/data/${object}?top=500`), await ask(name, 'POST', `/data/${object}/query`, { limit: 500 })].filter(({ status }) => status < 400).map(({ text }) => text);
        const readsLog = (LOG as readonly string[]).includes(name);
        for (const text of answers) {
          expect(text, `${name}: ${object}: the day`).not.toMatch(DAY);
          if (!readsLog || !LOGS.includes(object)) expect(text, `${name}: ${object}`).not.toMatch(/employee_leaving|employee_dependents_notice|hr_employee_dependents|takes over their people|planned_last_day|keep_data_until|data_reviewed_on|dates_key|data_key|left_by_run/);
        }
        if (!readsLog && LOGS.includes(object)) expect(answers, `${name}: ${object}`).toEqual([]);
      }
    }
    // By the door of MCP too.
    for (const name of OTHERS) for (const objectName of LOGS) {
      const answer = await tool(name, 'query_records', { objectName, limit: 50 });
      expect(answer.text, `${name}: ${objectName}`).not.toMatch(DAY);
      if (!(LOG as readonly string[]).includes(name)) expect(answer.text, `${name}: ${objectName}`).not.toMatch(/employee_leaving|hr_employee_dependents|takes over/);
    }
  });

  it.each(['dates_key', 'data_key', 'left_by_run', 'contract_entered', 'probation_entered'])('what the system notes for the runs, %s, is for HR and administrators alone', async (mark) => {
    for (const name of OTHERS) {
      for (const path of [`filter=${q({ [mark]: { $ne: null } })}`, `sort=${mark}`]) expect((await ask(name, 'GET', `${EMPLOYEE}?${path}`)).status, `${name}: ${path}`).toBeGreaterThanOrEqual(400);
      for (const path of [EMPLOYEE, `${EMPLOYEE}?select=id,${mark}`, `${EMPLOYEE}/${leaving}`]) expect((await ask(name, 'GET', path)).text, `${name}: ${path}`).not.toContain(`"${mark}"`);
    }
    expect((await ask('hr', 'GET', `${EMPLOYEE}?sort=${mark}`)).status).toBe(200);
  });

  it('no history holds them', async () => {
    for (const name of OTHERS) for (const object of ['sys_activity', 'sys_audit_log']) {
      const { status, text } = await ask(name, 'GET', `/data/${object}?top=500`);
      if (status < 400) expect(text, `${name}: ${object}`).not.toMatch(SHOWN);
    }
    expect((await ask('hr', 'GET', '/data/sys_activity?top=500')).text, 'HR reads it there').toMatch(SHOWN);
    for (const name of [...OTHERS, 'hr', 'admin'] as const) expect((await ask(name, 'GET', '/data/sys_activity?top=500')).text, `${name}: the marks of the runs`).not.toMatch(/dates_key|data_key|left_by_run|_entered/);
    for (const name of OTHERS) for (const id of [leaving, gone]) for (const path of [`${EMPLOYEE}/${id}/history`, `${EMPLOYEE}/${id}/activity`, `${EMPLOYEE}/${id}/audit`]) {
      const { status, text } = await ask(name, 'GET', path);
      if (status < 400) expect(text, `${name}: ${path}`).not.toMatch(SHOWN);
    }
  });

  it('the search over everything stops for a reader who may not read Updated At: taken out once objectstack#48421 is mended', async () => {
    const object = verify.kernel.getService<Rec>('objectql').registry.getObject('hr_employee') as Rec;
    const before = object.enable;
    object.enable = { ...before, searchable: true };
    try {
      const { status, text } = await ask('manager', 'GET', '/search?q=Marked&limit=50');
      expect([status, text.includes('updated_at')], 'It answers now: take `searchable: false` and its PLATFORM-GAP off hr_employee, and this test.').toEqual([403, true]);
    } finally {
      object.enable = before;
    }
    expect((await ask('manager', 'GET', '/search?q=Marked&limit=50')).status).toBe(200);
  });

  it('nobody but HR and administrators exports employees, and HR has the dates in the file', async () => {
    for (const format of ['csv', 'json', 'xlsx']) for (const name of OTHERS) expect((await ask(name, 'GET', `${EMPLOYEE}/export?format=${format}`)).status, `${name}: ${format}`).toBe(403);
    expect((await ask('hr', 'GET', `${EMPLOYEE}/export?format=csv`)).text).toMatch(/2031-07-23/);
  });

  it('the lists Leaving and Data to Review are offered to HR', async () => {
    for (const view of ['leaving', 'data_to_review']) {
      for (const name of ['hr', 'hr_by_set'] as const) expect((await ask(name, 'GET', `/meta/view/hr_employee.${view}`)).status, name).toBe(200);
      for (const name of OTHERS) expect((await ask(name, 'GET', `/meta/view/hr_employee.${view}`)).status, name).toBe(403);
    }
  });

  it('every list that a person is offered still opens, with what it sorts by, and without a sort', async () => {
    const views = verify.metadata.items<Rec>('view').filter((v) => String(v.name).startsWith('hr_employee.'));
    expect(views.length).toBeGreaterThan(5);
    for (const name of [...READERS, ...OTHERS]) {
      expect((await ask(name, 'GET', `${EMPLOYEE}?top=50`)).status, name).toBe(200);
      for (const view of views) {
        if ((await ask(name, 'GET', `/meta/view/${view.name}`)).status !== 200) continue;
        const sort = ((view.config.sort ?? []) as Rec[]).map((s) => (s.order === 'desc' ? `-${s.field}` : s.field)).join(',');
        const columns = ((view.config.columns ?? []) as Rec[]).map((c) => (typeof c === 'string' ? c : c.field));
        expect([...columns, sort].filter((c) => READERS.includes(name as never) ? false : WITHHELD.includes(c as never)), `${name}: ${view.name}`).toEqual([]);
        expect((await ask(name, 'GET', `${EMPLOYEE}?top=50${sort ? `&sort=${sort}` : ''}`)).status, `${name}: ${view.name}`).toBe(200);
      }
    }
  });
});

// Everybody in the company holds the set of every member, so above it is that one alone which shuts. The set of
// Employee holds the same, for somebody to whom an administrator gives it where the other was taken away.
it('both sets for everybody withhold them', () => {
  for (const set of [HrUserSet, HrEmployeeSet]) {
    for (const field of WITHHELD) expect((set.fields as Rec)[`hr_employee.${field}`], `${set.name}: ${field}`).toMatchObject({ readable: false });
  }
});

describe('nobody else writes one of the three', () => {
  it('each position is refused, by record, import and MCP', async () => {
    for (const field of DATES) {
      for (const name of OTHERS) {
        for (const value of ['2030-01-01', null, MARK[field]]) {
          const one = await ask(name, 'PATCH', `${EMPLOYEE}/${leaving}`, { [field]: value });
          expect([403, 404], `${name}: ${one.text}`).toContain(one.status);
        }
        expect((await ask(name, 'POST', EMPLOYEE, { employee_number: 'X1', name: 'X', hire_date: '2024-03-01', [field]: '2030-01-01' })).status, name).toBe(403);
        const rows = await ask(name, 'POST', `${EMPLOYEE}/import`, { format: 'json', writeMode: 'update', matchFields: ['id'], rows: [{ id: leaving, [field]: '2030-01-01' }] });
        expect(rows.status >= 400 || /"updated":0/.test(rows.text), `${name}: ${rows.text}`).toBe(true);
        expect((await tool(name, 'update_record', { objectName: 'hr_employee', recordId: leaving, data: { [field]: '2030-01-01' } })).refused, name).toBe(true);
      }
    }
    const [now] = await verify.rows('hr_employee', { id: leaving });
    expect(JSON.stringify(now)).toContain(MARK.planned_last_day);
  });

  it('the rule of the record refuses it, whatever a permission set of the customer lets in, and whatever the value', async () => {
    await verify.kernel.getService<Rec>('metadata').register('permission', 'acme_keeps_records', {
      name: 'acme_keeps_records', label: 'Keeps Records', objects: { hr_employee: { allowRead: true, allowCreate: true, allowEdit: true, viewAllRecords: true, modifyAllRecords: true } },
    });
    await verify.seed('sys_user_permission_set', [{ user_id: who.other.id, permission_set: 'acme_keeps_records' }]);
    await ok('other', 'PATCH', `${EMPLOYEE}/${leaving}`, { job_title: 'Welder' });
    const said = 'Only HR or an administrator writes the planned last day and how long data is kept.';
    for (const field of DATES) {
      for (const value of ['2030-01-01', null, MARK[field]]) {
        const { status, text } = await ask('other', 'PATCH', `${EMPLOYEE}/${leaving}`, { [field]: value, job_title: 'Y' });
        expect([status, text.includes(said)], text).toEqual([403, true]);
      }
      expect((await ask('other', 'POST', EMPLOYEE, { employee_number: 'X2', name: 'X', hire_date: '2024-03-01', [field]: '2030-01-01' })).status).toBe(403);
    }
    const mine = await ask('other', 'GET', `${EMPLOYEE}/${leaving}`);
    expect([mine.status, SHOWN.test(mine.text)], 'nor does such a set open them to read').toEqual([200, false]);
    expect((await ask('other', 'GET', `${EMPLOYEE}?sort=planned_last_day`)).status).toBe(403);
  });

  it('the answer to a change of Joined On is the same, whether there is such a day or not', async () => {
    // `other` edits every record by the set of the customer above, and reads none of the dates.
    const plain = String((await ok('hr', 'POST', EMPLOYEE, { employee_number: 'R8', name: 'Eve Plain', hire_date: '2024-03-01' })).id);
    for (const hire_date of ['2031-07-22', '2031-07-24', '2040-01-01', '2024-03-01']) {
      const [one, two] = [await ask('other', 'PATCH', `${EMPLOYEE}/${worker}`, { hire_date }), await ask('other', 'PATCH', `${EMPLOYEE}/${plain}`, { hire_date })];
      expect([one.status, two.status], `${hire_date} ${one.text}`).toEqual([200, 200]);
      expect(one.text, hire_date).not.toMatch(SHOWN);
    }
    // And the end of a probation, for who holds a finance position.
    await ok('hr', 'PATCH', `${EMPLOYEE}/${worker}`, { probation_end_date: '2031-02-11' });
    await verify.seed('sys_user_permission_set', [{ user_id: who.finance.id, permission_set: 'acme_keeps_records' }]);
    const later = await ask('finance', 'PATCH', `${EMPLOYEE}/${worker}`, { hire_date: '2031-02-12' });
    expect([later.status, /robation/.test(later.text)], later.text).toEqual([200, false]);
    await ok('finance', 'PATCH', `${EMPLOYEE}/${worker}`, { hire_date: '2024-03-01' });
    expect((await ask('other', 'PATCH', `${EMPLOYEE}/${worker}`, { hire_date: '2031-02-12' })).status, 'who may read it is told').toBe(400);
    await ok('hr', 'PATCH', `${EMPLOYEE}/${worker}`, { probation_end_date: null });
    // HR, who reads the day, is told.
    for (const name of READERS) expect((await ask(name, 'PATCH', `${EMPLOYEE}/${worker}`, { hire_date: '2031-07-24' })).text, name).toContain('Planned Last Day must be on or after Joined On.');
  });

  it('the set of HR counts while it is in force and in this organization, and an administrator of the organization alone writes none', async () => {
    const { tenantId } = await verify.contextFor(who.hr.token);
    const cases: Record<string, [Rec, number]> = {
      ended: [{ valid_until: '2026-01-01T00:00:00.000Z' }, 403], later: [{ valid_from: '2039-01-01T00:00:00.000Z' }, 403], abroad: [{ organization_id: 'org_of_another_company' }, 403], here: [{ organization_id: tenantId }, 200],
    };
    const writes = async (token: string): Promise<number> => (await verify.apiAs(token, 'PATCH', `${EMPLOYEE}/${leaving}`, { planned_last_day: MARK.planned_last_day })).status;
    for (const [name, [limit, answer]] of Object.entries(cases)) {
      const { token, id } = await signUpPerson(verify, `set_${name}@dates-rights.test`, { name: `Set ${name}`, positions: ['hr_employee'] });
      await verify.seed('sys_user_permission_set', [{ user_id: id, permission_set: 'acme_keeps_records' }, { user_id: id, permission_set: 'hr_specialist', ...limit }]);
      expect(await writes(token), name).toBe(answer);
    }
    for (const name of ['org_admin', 'org_owner'] as const) {
      await verify.seed('sys_user_permission_set', [{ user_id: who[name].id, permission_set: 'acme_keeps_records' }]);
      expect((await ask(name, 'PATCH', `${EMPLOYEE}/${leaving}`, { job_title: 'Welder' })).status, `${name} edits`).toBe(200);
      expect(await writes(who[name].token), name).toBe(403);
    }
  });

  it('HR, by the position or the set, and every administrator write them', async () => {
    for (const name of READERS) {
      for (const planned_last_day of ['2031-07-20', MARK.planned_last_day]) await ok(name, 'PATCH', `${EMPLOYEE}/${leaving}`, { planned_last_day });
      await ok(name, 'PATCH', `${EMPLOYEE}/${gone}`, { keep_data_until: MARK.keep_data_until, data_reviewed_on: MARK.data_reviewed_on });
    }
    // Updated At is the platform's: HR writes no other.
    await ask('hr', 'PATCH', `${EMPLOYEE}/${leaving}`, { updated_at: '2020-01-01T00:00:00.000Z', updated_by: who.li.id });
    const [now] = await verify.rows('hr_employee', { id: leaving });
    expect(JSON.stringify([now!.updated_at, now!.updated_by])).not.toMatch(new RegExp(`2020-01-01|${who.li.id}`));
  });
});

it('the end of a probation is read like that of a contract: not by who holds a finance position', async () => {
  await ok('hr', 'PATCH', `${EMPLOYEE}/${leaving}`, { probation_end_date: '2031-02-11' });
  await ok('hr', 'PATCH', `${EMPLOYEE}/${worker}`, { probation_end_date: '2031-02-11' });
  await settle();
  for (const [name, id] of [['li', leaving], ['manager', leaving], ['manager', worker], ['filer', worker], ['hr', leaving], ['admin', leaving]] as const) expect((await ask(name, 'GET', `${EMPLOYEE}/${id}`)).text, name).toContain('2031-02-11');
  for (const name of ['finance', 'accountant'] as const) {
    expect((await ask(name, 'GET', `${EMPLOYEE}/${leaving}`)).text).not.toMatch(/probation_end_date/);
    for (const [, question] of QUESTIONS) expect((await question(name, 'probation_end_date', '2031-02-11')).status, name).toBe(403);
    expect((await ask(name, 'GET', '/data/sys_activity?top=500')).text).not.toMatch(/2031-02-11|probation_end_date|Probation/);
    expect((await tool(name, 'query_records', { objectName: 'hr_employee', limit: 50 })).text).not.toContain('probation_end_date');
  }
  for (const name of ['li', 'manager', 'filer'] as const) expect((await ask(name, 'PATCH', `${EMPLOYEE}/${worker}`, { probation_end_date: null })).status, name).toBeGreaterThanOrEqual(403);
  expect(request).toBeTruthy();
});
