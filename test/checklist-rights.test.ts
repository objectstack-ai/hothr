// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { beforeAll, describe, expect, it } from 'vitest';
import { MCPServerPlugin } from '@objectstack/mcp';
import { bootStackOnce, type VerifyStack } from '@objectstack/verify';
import artifact from '../objectstack.config';
import { HrEmployeeSet, HrUserSet } from '../src/base/security/permission-sets';
import { BOOT, signUpPerson, systemUpdate, type Person } from './helpers/verify-stack';

/**
 * ═══ Nobody but HR and administrators finds a checklist, and a task is found by its person once the list is started ═══
 * (docs/phases/06/design.md, *Who may see and do what*)
 *
 * Every door, as every position. The marks are words that stand nowhere but in the checklists: wherever one turns up in an
 * answer, somebody was shown it. Each door is opened as HR too, so that one which is shut to everybody proves nothing.
 */
type Rec = Record<string, any>;
interface Answer { status: number; text: string }

const READERS = ['hr', 'hr_by_set', 'admin'] as const;
// `holder` has a task in each list, and `joiner` is the person whom the lists are about.
const OTHERS = ['org_admin', 'org_owner', 'holder', 'joiner', 'finance', 'accountant', 'other', 'nobody', 'viewer', 'former_hr', 'delegate'] as const;
type Name = (typeof READERS)[number] | (typeof OTHERS)[number];
const MARK = /Zmark/;
const LIST = '/data/hr_checklist';
const TASK = '/data/hr_checklist_task';
const OBJECTS = ['hr_checklist', 'hr_checklist_task', 'hr_checklist_template', 'hr_checklist_template_task'] as const;

let verify: VerifyStack;
const who = {} as Record<Name, Person & { key: string }>;
let template: string;
/** The employee, and a list of each state that nobody else may find. */
const person: Record<string, string> = {};
const lists: Record<'prepared' | 'dropped' | 'started', string> = { prepared: '', dropped: '', started: '' };
const ids: Record<string, string[]> = {};

const ask = async (as: Name, method: string, path: string, body?: Rec): Promise<Answer> => {
  const res = await verify.apiAs(who[as].token, method, path, body);
  return { status: res.status, text: await res.text() };
};
const ok = async (...args: Parameters<typeof ask>): Promise<Rec> => {
  const { status, text } = await ask(...args);
  expect(status, `${JSON.stringify(args)} ${text}`).toBeLessThan(300);
  return (text ? JSON.parse(text) : {}) as Rec;
};
const tool = async (as: Name, name: string, args: Rec): Promise<{ refused: boolean; text: string }> => {
  const response = await verify.api('/mcp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', 'x-api-key': who[as].key },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }),
  });
  const body = (await response.json()) as Rec;
  return { refused: Boolean(body.error ?? body.result?.isError), text: JSON.stringify(body.result?.content ?? body.error) };
};
const q = (value: unknown): string => encodeURIComponent(JSON.stringify(value));
const settle = () => new Promise((r) => setTimeout(r, 400));
const count = { function: 'count', alias: 'n' };
const taskIds = async (list: string) => (await verify.rows('hr_checklist_task', { checklist: list })).map((t) => String(t.id));

beforeAll(async () => {
  verify = await bootStackOnce(artifact, { ...BOOT, extraPlugins: [...(BOOT.extraPlugins ?? []), new MCPServerPlugin()] });
  const admin = await verify.signIn();
  const { userId, tenantId } = await verify.contextFor(admin);
  const keyOf = async (token: string): Promise<string> => {
    const made = (await (await verify.apiAs(token, 'POST', '/keys', { name: 'assistant' })).json()) as Rec;
    return String(made.data?.key ?? made.key);
  };
  const add = async (name: Name, positions: string[], sets: string[] = []): Promise<void> => {
    who[name] = { ...(await signUpPerson(verify, `${name}@checklist-rights.test`, { name: `Rights ${name}`, positions, permissionSets: sets })), key: '' };
  };
  who.admin = { token: admin, id: String(userId), key: '' };
  await add('hr', ['hr_employee', 'hr_specialist']);
  await add('hr_by_set', ['hr_employee'], ['hr_specialist']);
  for (const role of ['org_admin', 'org_owner', 'delegate'] as const) {
    await add(role, [], role === 'delegate' ? ['viewer_readonly'] : []);
    const [member] = await verify.rows('sys_member', { user_id: who[role].id });
    await systemUpdate(verify, 'sys_member', { id: member!.id, role: { org_admin: 'admin', org_owner: 'owner', delegate: 'delegated_admin' }[role] });
  }
  for (const name of ['holder', 'joiner', 'other', 'former_hr'] as const) await add(name, ['hr_employee']);
  await add('finance', ['hr_employee', 'hr_finance_manager']);
  await add('accountant', ['hr_employee', 'hr_expense_accountant']);
  await add('nobody', []);
  await add('viewer', ['hr_employee'], ['viewer_readonly']);
  await verify.seed('sys_user_position', [{ user_id: who.former_hr.id, position: 'hr_specialist', organization_id: tenantId, valid_until: '2026-01-01T00:00:00.000Z' }]);
  await verify.seed('sys_user_permission_set', [{ user_id: who.former_hr.id, permission_set: 'hr_specialist', valid_until: '2026-01-01T00:00:00.000Z' }]);
  for (const name of Object.keys(who) as Name[]) who[name].key = await keyOf(who[name].token);

  template = (await ok('hr', 'POST', '/data/hr_checklist_template', { name: 'Zmark template', kind: 'joining', note: 'Zmark note' })).id;
  for (const whose of ['manager', 'hr', 'employee']) await ok('hr', 'POST', '/data/hr_checklist_template_task', { template, what: `Zmark task ${whose}`, how: 'Zmark how', who: whose, days: 1 });
  const make = async (number: string, name: string, more: Rec = {}) => (person[number] = (await ok('admin', 'POST', '/data/hr_employee', { employee_number: number, name, manager: who.holder.id, hire_date: '2031-07-23', ...more })).id as string);
  // The employee's name is no mark: a manager reads the record of their people.
  for (const [number, name, state] of [['P1', 'Paul Prepared', 'prepared'], ['P2', 'Dora Dropped', 'dropped'], ['P3', 'Stan Started', 'started']] as const) {
    await make(number, name, number === 'P1' ? { user: who.joiner.id, manager: null } : {});
    if (number === 'P1') { await ok('admin', 'POST', '/auth/admin/set-user-manager', { userId: who.joiner.id, managerId: who.holder.id }); await settle(); }
    lists[state] = (await ok('hr', 'POST', LIST, { employee: person[number], template })).id;
    ids[state] = await taskIds(lists[state]);
    for (const id of ids[state]!) await ok('hr', 'PATCH', `${TASK}/${id}`, { note: 'Zmark note' });
  }
  await make('P4', 'Nina Nolist');
  await ok('hr', 'PATCH', `${LIST}/${lists.dropped}`, { status: 'cancelled' });
  await settle();
}, 180_000);

const hidden = () => [...Object.values(lists), ...Object.values(ids).flat()];
/** Nothing of a list, by its words or its ids. */
const clean = (text: string, hint: string): void => {
  // The search repeats its question.
  expect(text.replace('"query":"Zmark"', ''), hint).not.toMatch(MARK);
  for (const id of hidden()) expect(text.includes(id), `${hint}: ${id}`).toBe(false);
};

describe('before Start, and of a list that was cancelled before', () => {
  it('the three lists are there, with a task of the manager', async () => {
    for (const state of ['prepared', 'dropped', 'started'] as const) expect((await verify.rows('hr_checklist_task', { checklist: lists[state], assigned_to: who.holder.id })).length, state).toBe(1);
    for (const name of READERS) {
      expect((await ok(name, 'GET', `${LIST}?top=50`)).records, name).toHaveLength(3);
      expect((await ok(name, 'GET', `${TASK}?top=50`)).records, name).toHaveLength(9);
      expect((await ok(name, 'GET', `/data/hr_checklist_template_task?filter=${q({ template })}`)).records, name).toHaveLength(3);
    }
  });

  it.each(OBJECTS)('%s: no record, list, count, group, sort, filter or figure answers', async (object) => {
    const path = `/data/${object}`;
    const field = object === 'hr_checklist_task' || object === 'hr_checklist_template_task' ? 'what' : 'name';
    const some = (await verify.rows(object, {})).filter((r) => MARK.test(JSON.stringify(r)))[0]!.id as string;
    for (const name of OTHERS) {
      expect([403, 404], name).toContain((await ask(name, 'GET', `${path}/${some}`)).status);
      for (const [how, answer] of [
        ['list', await ask(name, 'GET', `${path}?top=100`)],
        ['fields', await ask(name, 'GET', `${path}?select=id,${field},owner_id`)],
        ['sort', await ask(name, 'GET', `${path}?sort=${field}`)],
        ['filter', await ask(name, 'GET', `${path}?filter=${q({ [field]: { $contains: 'Zmark' } })}`)],
        ['search', await ask(name, 'GET', `${path}?search=Zmark`)],
        ['query', await ask(name, 'POST', `${path}/query`, { where: { $or: [{ [field]: { $contains: 'Zmark' } }, { owner_id: null }] } })],
        ['group', await ask(name, 'POST', `${path}/query`, { groupBy: [field], aggregations: [count] })],
        ['figure', await ask(name, 'POST', '/analytics/dataset/query', {
          dataset: { name: 'mine', label: 'Mine', object, dimensions: [{ name: 'by', label: 'By', field }], measures: [{ name: 'n', label: 'N', aggregate: 'count' }] },
          selection: { dimensions: ['by'], measures: ['n'] },
        })],
        ['recycle bin', await ask(name, 'GET', `${path}/recycle-bin`)],
      ] as const) clean(answer.text, `${name}: ${how}`);
      const counted = await ask(name, 'POST', `${path}/query`, { aggregations: [count] });
      if (counted.status < 400) expect(JSON.parse(counted.text).records?.[0]?.n ?? 0, `${name}: count`).toBe(0);
      for (const format of ['csv', 'json', 'xlsx']) expect((await ask(name, 'GET', `${path}/export?format=${format}`)).status, `${name}: ${format}`).toBe(403);
    }
    expect((await ask('hr', 'POST', `${path}/query`, { groupBy: [field], aggregations: [count] })).text).toMatch(MARK);
    // Nobody exports them, HR included.
    expect((await ask('hr', 'GET', `${path}/export?format=csv`)).status).toBe(403);
  });

  it('nobody writes one, and a refusal is the same as for an id that does not exist', async () => {
    for (const name of OTHERS) {
      for (const [path, id] of [[TASK, ids.prepared![0]!], [TASK, ids.dropped![0]!], [LIST, lists.prepared], ['/data/hr_checklist_template', template]] as const) {
        for (const [method, body] of [['PATCH', { note: 'x' }], ['PATCH', { status: 'done' }], ['DELETE', undefined]] as const) {
          const [real, none] = [await ask(name, method, `${path}/${id}`, body), await ask(name, method, `${path}/nosuchrecord0000`, body)];
          expect(real.status, `${name}: ${path}`).toBeGreaterThanOrEqual(400);
          expect([real.status, real.text.replaceAll(id, 'ID')], `${name}: ${method} ${path}`).toEqual([none.status, none.text.replaceAll('nosuchrecord0000', 'ID')]);
        }
      }
      expect((await ask(name, 'POST', LIST, { employee: person.P4, template })).status, name).toBe(403);
      const made = await ask(name, 'POST', TASK, { checklist: lists.prepared, what: 'x', due_on: '2031-01-01' });
      const nowhere = await ask(name, 'POST', TASK, { checklist: 'nosuchlist000000', what: 'x', due_on: '2031-01-01' });
      expect([made.status, made.text], name).toEqual([nowhere.status, nowhere.text]);
      expect(made.status, name).toBe(403);
      for (const object of OBJECTS) {
        const rows = [{ id: object === 'hr_checklist_task' ? ids.prepared![0] : lists.prepared, note: 'x', what: 'Zx' }];
        const imported = await ask(name, 'POST', `/data/${object}/import`, { format: 'json', writeMode: 'update', matchFields: ['id'], rows });
        expect(imported.status >= 400 || /"updated":0/.test(imported.text), `${name}: ${imported.text}`).toBe(true);
        clean(imported.text.replaceAll(rows[0]!.id!, 'ID'), `${name}: import ${object}`);
      }
    }
    expect((await verify.rows('hr_checklist_task', { checklist: lists.prepared })).every((t) => t.note === 'Zmark note' && t.status === 'open')).toBe(true);
  });

  it('no search, history, activity, record of something else, or assigned work tells of it', async () => {
    for (const name of OTHERS) {
      for (const path of ['/search?q=Zmark&limit=50', `/data/hr_employee/${person.P2}`, `/data/hr_employee/${person.P1}?expand=hr_checklist`, `/data/hr_employee?expand=hr_checklist`,
        ...['sys_activity', 'sys_audit_log', 'sys_inbox_message', 'sys_notification_receipt', 'sys_email', 'sys_comment', 'sys_attachment', 'sys_record_share'].map((o) => `/data/${o}?top=500`),
        `/security/users/${who.holder.id}/assigned-work`]) clean((await ask(name, 'GET', path)).text, `${name}: ${path}`);
    }
    expect((await ask('hr', 'GET', '/search?q=Zmark&limit=50')).text).toMatch(MARK);
  });

  it('nor an assistant, by any of its tools', async () => {
    for (const name of OTHERS) for (const objectName of OBJECTS) {
      for (const [how, args] of [['query_records', { objectName, limit: 50 }], ['aggregate_records', { objectName, aggregations: [count] }], ['get_record', { objectName, recordId: ids.prepared![0] }], ['search_records', { objectName, query: 'Zmark' }]] as const) {
        const { text } = await tool(name, how, args);
        clean(text.replaceAll(ids.prepared![0]!, 'ID'), `${name}: ${how} ${objectName}`);
      }
    }
    expect((await tool('hr', 'query_records', { objectName: 'hr_checklist_task', limit: 50 })).text).toMatch(MARK);
  });

  it('the log of notices and runs, which administrators of the organization and Viewers read, holds no list and no task', async () => {
    for (const object of ['sys_notification', 'sys_notification_delivery', 'sys_automation_run']) clean(JSON.stringify(await verify.rows(object, {})), object);
    // The employee changes, and the list follows: nothing in the log is different from somebody who has no list.
    const shown = async (number: string) => {
      const known = new Set((await verify.rows('sys_automation_run', {})).map((r) => r.id));
      await ok('hr', 'PATCH', `/data/hr_employee/${person[number]}`, { hire_date: '2031-07-25' });
      await settle();
      return (await verify.rows('sys_automation_run', {})).filter((r) => !known.has(r.id)).map((r) => [r.flow_name, r.selected_count, r.acted_count]);
    };
    expect(await shown('P2')).toEqual(await shown('P4'));
    expect(await shown('P1')).toEqual(await shown('P4'));
    expect(JSON.stringify((await verify.rows('hr_checklist', { id: lists.prepared }))[0]!.day), 'and the list has followed').toContain('2031-07-25');
    for (const flow of ['checklist_nightly', 'checklist_reminders']) expect((await verify.flows.run(flow, {}, { system: true })).success).toBe(true);
    clean(JSON.stringify(await verify.rows('sys_automation_run', {})), 'the runs after');
    clean(JSON.stringify(await verify.rows('sys_notification', {})), 'the notices after');
  });

  it('the nightly runs count the same with one more list that is prepared, and with one that was cancelled before Start', async () => {
    const counts = async () => {
      const known = new Set((await verify.rows('sys_automation_run', {})).map((r) => r.id));
      for (const flow of ['checklist_nightly', 'checklist_reminders']) expect((await verify.flows.run(flow, {}, { system: true })).success).toBe(true);
      await settle();
      const runs = (await verify.rows('sys_automation_run', {})).filter((r) => !known.has(r.id)) as Rec[];
      expect(runs.map((r) => r.flow_name)).toEqual(expect.arrayContaining(['checklist_nightly', 'checklist_reminders']));
      // Each step with what it read and wrote, without the times.
      const plain = (text: unknown) => String(typeof text === 'string' ? text : JSON.stringify(text)).replace(/"[^"]*(?:at|ms|id|time|duration)[^"]*":(?:"[^"]*"|[\d.]+)/gi, '""');
      return runs.map((r) => [r.flow_name, r.selected_count, r.acted_count, plain(r.summary_json)].join(' ')).sort();
    };
    const before = await counts();
    const more = (await ok('hr', 'POST', LIST, { employee: person.P4, template })).id;
    expect(await counts(), 'prepared').toEqual(before);
    await ok('hr', 'PATCH', `${LIST}/${more}`, { status: 'cancelled' });
    expect(await counts(), 'cancelled').toEqual(before);
    await ok('hr', 'DELETE', `${LIST}/${more}`);
  });

  it('nor does a task that HR brings back from the recycle bin', async () => {
    for (const state of ['prepared', 'dropped'] as const) {
      const [his] = await verify.rows('hr_checklist_task', { checklist: lists[state], assigned_to: who.holder.id });
      const gone = await ok('hr', 'DELETE', `${TASK}/${his!.id}`);
      await ok('hr', 'POST', `${TASK}/recycle-bin/${gone.recycleBinEntryId}/restore`, {});
      expect((await verify.rows('hr_checklist_task', { id: his!.id }))[0], state).toMatchObject({ owner_id: null, assigned_to: who.holder.id });
      expect((await ask('holder', 'GET', `${TASK}/${his!.id}`)).status, state).toBe(404);
    }
  });

  it('a task takes no comment and no file, from HR neither', async () => {
    const [id] = ids.prepared!;
    for (const name of ['hr', 'admin'] as const) {
      const comment = await ask(name, 'POST', '/data/sys_comment', { thread_id: `hr_checklist_task:${id}`, body: 'Zmark' });
      const file = await ask(name, 'POST', '/data/sys_attachment', { parent_object: 'hr_checklist_task', parent_id: id, file_id: 'nofile', file_name: 'x' });
      expect([comment.status, comment.text.includes('FEEDS_DISABLED')], `${name} ${comment.text}`).toEqual([403, true]);
      expect([file.status, file.text.includes('FILES_DISABLED')], `${name} ${file.text}`).toEqual([403, true]);
    }
  });
});

describe('after Start', () => {
  beforeAll(async () => { await ok('hr', 'PATCH', `${LIST}/${lists.started}`, { status: 'under_way' }); await settle(); });

  it('each person reads their own task, not the list nor the tasks of others', async () => {
    const mine = (await verify.rows('hr_checklist_task', { checklist: lists.started, owner_id: who.holder.id })).map((t) => t.id);
    expect(mine).toHaveLength(1);
    for (const name of OTHERS) {
      const list = await ask(name, 'GET', `${TASK}?top=100`);
      const found = list.status === 200 ? (JSON.parse(list.text).records as Rec[]) : [];
      expect(found.map((t) => t.id), name).toEqual(name === 'holder' ? mine : []);
      expect((await ask(name, 'GET', LIST)).text, name).not.toMatch(MARK);
    }
    const task = JSON.parse((await ask('holder', 'GET', `${TASK}/${mine[0]}`)).text).record as Rec;
    expect(task).toMatchObject({ what: 'Zmark task manager', how: 'Zmark how', employee_name: 'Stan Started', status: 'open', assigned_to: who.holder.id });
    // Not the list, nor what the system keeps for its notices.
    for (const field of ['checklist', 'given_key', 'given_at', 'given_by']) expect(task, field).not.toHaveProperty(field);
    for (const path of ['filter', 'sort']) expect((await ask('holder', 'GET', `${TASK}?${path === 'filter' ? `filter=${q({ checklist: lists.started })}` : 'sort=checklist'}`)).status).toBe(403);
    // Nor is it found again through its colleagues, of whom none reads it.
    for (const name of OTHERS) if (name !== 'holder') expect((await ask(name, 'GET', '/data/sys_activity?top=500')).text, name).not.toMatch(MARK);
  });

  it('the notice names the employee and nothing else: no kind, no day, no task', async () => {
    const sent = JSON.stringify((await verify.rows('sys_notification', {})).filter((n) => JSON.stringify(n).includes(lists.started)));
    expect(sent).toContain('Stan Started');
    expect(sent).not.toMatch(/Zmark|join|leav|2031|July/i);
  });

  it('a person whose task goes to somebody else finds nothing of it, in no history either', async () => {
    const [task] = await verify.rows('hr_checklist_task', { checklist: lists.started, owner_id: who.holder.id });
    expect((await ask('holder', 'GET', '/data/sys_activity?top=500')).status).toBe(200);
    await ok('hr', 'PATCH', `${TASK}/${task!.id}`, { assigned_to: who.other.id, note: 'Zmark again' });
    await settle();
    expect((await ask('holder', 'GET', `${TASK}/${task!.id}`)).status).toBe(404);
    for (const path of ['/data/sys_activity?top=500', `${TASK}?top=50`, '/search?q=Zmark&limit=50']) expect((await ask('holder', 'GET', path)).text.replace('"query":"Zmark"', ''), path).not.toMatch(MARK);
    expect((await ask('other', 'GET', `${TASK}/${task!.id}`)).text).toMatch(MARK);
  });

  it('a permission set of the customer that lets everybody read and change tasks opens the day and the person to nobody', async () => {
    await verify.kernel.getService<Rec>('metadata').register('permission', 'acme_tasks', { name: 'acme_tasks', label: 'Tasks', objects: { hr_checklist_task: { allowRead: true, allowCreate: true, allowEdit: true, allowDelete: true, viewAllRecords: true, modifyAllRecords: true } } });
    await verify.seed('sys_user_permission_set', [{ user_id: who.other.id, permission_set: 'acme_tasks' }]);
    const id = ids.started![1]!;
    for (const doc of [{ due_on: '2031-01-01' }, { assigned_to: who.other.id }, { what: 'x' }]) {
      const { status, text } = await ask('other', 'PATCH', `${TASK}/${id}`, doc);
      expect([status, text.includes('Ask HR for anything else')], text).toEqual([403, true]);
    }
    // The owner: the door for a person is shut by the platform, and behind it this set would do.
    const context = await verify.contextFor(who.other.token);
    await expect(verify.kernel.getService<Rec>('objectql').update('hr_checklist_task', { id, owner_id: who.other.id }, { where: { id }, context })).rejects.toThrow(/Ask HR for anything else/);
    expect((await ask('other', 'POST', TASK, { checklist: lists.started, what: 'x', due_on: '2031-01-01' })).status).toBe(403);
  });
});

it('HR is who has it now and here: one whose right has ended, has not begun or is of another organization changes no day', async () => {
  const [task] = ids.started!;
  for (const [name, grant] of [['former_hr', {}], ['finance', { valid_from: '2099-01-01T00:00:00.000Z' }], ['accountant', { organization_id: 'another' }]] as const) {
    if (name !== 'former_hr') await verify.seed('sys_user_permission_set', [{ user_id: who[name].id, permission_set: 'hr_specialist', ...grant }]);
    await ok('hr', 'PATCH', `${TASK}/${task}`, { assigned_to: who[name].id });
    expect((await ask(name, 'PATCH', `${TASK}/${task}`, { note: 'Zmark theirs' })).status, name).toBe(200);
    const { status, text } = await ask(name, 'PATCH', `${TASK}/${task}`, { due_on: '2031-01-01' });
    expect([status, text.includes('Ask HR for anything else')], `${name} ${text}`).toEqual([403, true]);
  }
});

it('the lists of all tasks are offered to HR, and the menu to whom it is for', async () => {
  for (const view of ['all_tasks', 'late_tasks']) {
    for (const name of ['hr', 'hr_by_set'] as const) expect((await ask(name, 'GET', `/meta/view/hr_checklist_task.${view}`)).status, name).toBe(200);
    for (const name of OTHERS) expect((await ask(name, 'GET', `/meta/view/hr_checklist_task.${view}`)).status, name).toBe(403);
  }
});

// Above it is the set of every member alone which shuts. The set of Employee holds the same, for somebody from whom the other was taken.
it('both sets for everybody shut alike', () => {
  for (const set of [HrUserSet, HrEmployeeSet] as Rec[]) {
    expect(set.objects.hr_checklist_task).toMatchObject({ allowRead: true, allowEdit: true });
    for (const object of ['hr_checklist', 'hr_checklist_template', 'hr_checklist_template_task']) expect(set.objects[object], object).toBeUndefined();
    for (const field of ['checklist', 'given_key', 'given_at', 'given_by']) expect(set.fields[`hr_checklist_task.${field}`], field).toMatchObject({ readable: false });
    expect(set.rowLevelSecurity.filter((r: Rec) => r.object.startsWith('hr_checklist')).map((r: Rec) => [r.object, r.using])).toEqual([['hr_checklist_task', 'owner_id == current_user.id'], ['hr_checklist', '1 == 0'], ['hr_checklist_template', '1 == 0']]);
  }
});
