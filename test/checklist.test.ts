// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  E, P, TEMPLATE, all, at, call, change, company, date, employee, engine, list, mark, ok, owners, person, plan, plus, prepare, press, run, said, start, tasks, today, told, verify, type Rec,
} from './helpers/checklist';
import { systemUpdate } from './helpers/verify-stack';

/**
 * ═══ The checklists, rule by rule (docs/phases/06/design.md) ═══
 *
 * Each test has an employee of its own. The worked example is in `./checklist-example.test.ts`, who reads what in
 * `./checklist-rights.test.ts`, and what the nightly runs do in `./checklist-nightly.test.ts`.
 */
beforeAll(async () => {
  await company();
  await person('boss');
  await person('peer');
}, 180_000);
beforeEach(() => at(plus(1)));
afterAll(() => { vi.useRealTimers(); });

const ban = (name: string, banned: boolean) => systemUpdate(verify, 'sys_user', { id: P[name]!.id, banned });
const joiner = (name: string, more: Rec = {}) => employee(name, { manager: P.boss!.id, hire_date: plus(20), ...more });
const leaver = (name: string, more: Rec = {}) => employee(name, { manager: P.boss!.id, planned_last_day: plus(20), ...more });
const startedLeaving = async (name: string, more: Rec = {}): Promise<string> => {
  await leaver(name, more);
  const id = await prepare(name, 'leaving');
  await start(id);
  await told(name);
  return id;
};
const taskOf = async (id: string, words: string): Promise<Rec> => (await tasks(id)).find((t) => String(t.what).startsWith(words))!;

describe('making a list', () => {
  it('a leaving needs its day, and the refusal says where to enter it; Last Day counts for somebody who has left', async () => {
    await employee('Noday');
    expect(await said('dana', 'POST', '/data/hr_checklist', { employee: E.Noday, template: TEMPLATE.leaving })).toBe('409 There is no last day yet. Enter Planned Last Day on the employee record first.');
    await change('Noday', { status: 'left', last_day: plus(-3) });
    expect(date((await list(await prepare('Noday', 'leaving'))).day)).toBe(plus(-3));
  });

  it('one that is not finished for each person and kind, whatever its template', async () => {
    await joiner('Twice', { planned_last_day: plus(90) });
    const first = await prepare('Twice', 'joining');
    await prepare('Twice', 'leaving');
    const other = (await ok('dana', 'POST', '/data/hr_checklist_template', { name: 'Interns', kind: 'joining' })).id;
    expect(await said('dana', 'POST', '/data/hr_checklist', { employee: E.Twice, template: other })).toMatch(/^409 This person has a checklist of this kind that is not finished/);
    expect(await press('dana', first, 'cancelled')).toBe('200');
    // A template without a task: nothing to start.
    const empty = await prepare('Twice', 'joining', 'dana', other);
    expect(await press('dana', empty, 'under_way')).toMatch(/^409 This checklist has no open task/);
  });

  it('a template that is switched off is refused; employee and template never change; a list begins as Preparing', async () => {
    await joiner('Fixed');
    const off = (await ok('dana', 'POST', '/data/hr_checklist_template', { name: 'Old one', kind: 'joining', active: false })).id;
    expect(await said('dana', 'POST', '/data/hr_checklist', { employee: E.Fixed, template: off })).toMatch(/^409 The template Old one is switched off/);
    for (const status of ['under_way', 'completed', 'cancelled']) expect(await said('dana', 'POST', '/data/hr_checklist', { employee: E.Fixed, template: TEMPLATE.joining, status })).toMatch(/^409 A checklist begins as Preparing/);
    const id = await prepare('Fixed', 'joining');
    for (const doc of [{ employee: E.nora }, { template: TEMPLATE.leaving }]) expect(await said('dana', 'PATCH', `/data/hr_checklist/${id}`, doc)).toMatch(/^409 Employee and template of a checklist never change/);
    for (const status of ['completed', 'preparing']) await press('dana', id, status);
    expect((await list(id)).status).toBe('preparing');
    // What the system keeps is not for a person to write, HR included.
    await call('dana', 'PATCH', `/data/hr_checklist/${id}`, { day: '2030-01-01', kind: 'leaving', name: 'X', event_key: 'x', started_at: new Date().toISOString(), follow_by: P.dana!.id });
    expect(await list(id)).toMatchObject({ kind: 'joining', name: 'Fixed · Joining', event_key: null, started_at: null });
    expect(date((await list(id)).day)).toBe(plus(20));
  });

  it('nobody, or somebody whose account is off: whoever prepares the list holds the task', async () => {
    await joiner('Alone', { manager: null });
    expect(new Set((await plan(await prepare('Alone', 'joining', 'admin'))).map((t) => t.split(' ')[0]))).toEqual(new Set(['admin']));
    await joiner('Off');
    await ban('boss', true);
    try {
      expect(new Set((await plan(await prepare('Off', 'joining'))).map((t) => t.split(' ')[0]))).toEqual(new Set(['dana']));
    } finally { await ban('boss', false); }
  });

  it('the template changes later: the list does not', async () => {
    await joiner('Copy');
    const template = (await ok('dana', 'POST', '/data/hr_checklist_template', { name: 'Changing', kind: 'joining' })).id;
    const task = (await ok('dana', 'POST', '/data/hr_checklist_template_task', { template, what: 'Before', who: 'hr', days: 1 })).id;
    const id = await prepare('Copy', 'joining', 'dana', template);
    await ok('dana', 'PATCH', `/data/hr_checklist_template_task/${task}`, { what: 'After', days: 9 });
    expect(await tasks(id)).toMatchObject([{ what: 'Before', who: 'hr' }]);
    expect(await plan(id)).toEqual([`dana ${plus(21)} open`]);
    expect(await said('dana', 'DELETE', `/data/hr_checklist_template/${template}`), 'a list names it').toMatch(/^4/);
  });
});

describe('before Start', () => {
  it('HR changes, adds and removes tasks, nobody is told, and no task is finished', async () => {
    await joiner('Early');
    const id = await prepare('Early', 'joining');
    const desk = await taskOf(id, 'Get desk');
    await ok('dana', 'PATCH', `/data/hr_checklist_task/${desk.id}`, { assigned_to: P.peer!.id, due_on: plus(3) });
    await ok('dana', 'DELETE', `/data/hr_checklist_task/${(await taskOf(id, 'Talk')).id}`);
    await ok('dana', 'POST', '/data/hr_checklist_task', { checklist: id, what: 'Order a cake', assigned_to: P.peer!.id, due_on: plus(20) });
    expect(await mark('dana', desk.id, 'done')).toMatch(/^409 Start the checklist first/);
    expect(await owners(id)).toEqual(Array(7).fill('–'));
    expect(await list(id)).toMatchObject({ status: 'preparing', open_tasks: 7 });
    await change('Early', { hire_date: plus(21) });
    expect(await told('Early')).toEqual([]);
    await start(id);
    expect(await told('Early'), 'one notice each, however many tasks, none to who pressed the button').toEqual(['boss: You have tasks for Early', 'peer: You have tasks for Early']);
    expect(await press('dana', id, 'preparing')).toMatch(/^409 This change of the status/);
  });

  it('somebody whose account was switched off since: the task is with whoever prepared it, and nobody is told in vain', async () => {
    await joiner('Since');
    const id = await prepare('Since', 'joining', 'admin');
    await ban('boss', true);
    try {
      await start(id);
      expect(new Set(await owners(id))).toEqual(new Set(['admin']));
      expect(await told('Since')).toEqual(['admin: You have tasks for Since']);
    } finally { await ban('boss', false); }
  });

  it('the account comes before Start: the task passes to them, and they hear nothing of it', async () => {
    await joiner('Silent');
    const id = await prepare('Silent', 'joining');
    await person('silent');
    await change('Silent', { user: P.silent!.id });
    await vi.waitFor(async () => expect((await taskOf(id, 'Fill in')).assigned_to).toBe(P.silent!.id));
    expect((await taskOf(id, 'Fill in')).given_key, 'nothing that a flow would start from').toBeNull();
    expect((await told('Silent')).filter((t) => t.includes('task'))).toEqual([]);
    expect(await all('silent', 'hr_checklist_task')).toEqual([]);
    await start(id);
    expect(await told('Silent')).toContain('silent: You have tasks for Silent');
  });
});

describe('under way', () => {
  it('a task is not given to somebody whose account is off', async () => {
    const id = await startedLeaving('Nobody');
    const task = await taskOf(id, 'Agree');
    await ban('peer', true);
    try {
      expect(await said('dana', 'PATCH', `/data/hr_checklist_task/${task.id}`, { assigned_to: P.peer!.id })).toMatch(/^4/);
      expect(await said('dana', 'POST', '/data/hr_checklist_task', { checklist: id, what: 'X', due_on: plus(1), assigned_to: P.peer!.id })).toMatch(/^4/);
      // The platform has a refusal of its own on the way; this is ours.
      const dana = await verify.contextFor(P.dana!.token);
      await expect(engine().update('hr_checklist_task', { id: task.id, assigned_to: P.peer!.id }, { where: { id: task.id }, context: dana })).rejects.toThrow(/switched off/);
    } finally { await ban('peer', false); }
    expect((await taskOf(id, 'Agree')).assigned_to).toBe(P.boss!.id);
  });

  it('whoever prepared the list was switched off: a new task without a person is with who adds it', async () => {
    await person('hr_off', ['hr_employee', 'hr_specialist']);
    await leaver('Unnamed');
    const id = await prepare('Unnamed', 'leaving', 'hr_off');
    await start(id);
    await ok('dana', 'POST', '/data/hr_checklist_task', { checklist: id, what: 'While on', due_on: plus(1) });
    expect((await taskOf(id, 'While on')).assigned_to).toBe(P.hr_off!.id);
    await ban('hr_off', true);
    await ok('dana', 'POST', '/data/hr_checklist_task', { checklist: id, what: 'Once off', due_on: plus(1) });
    expect(await taskOf(id, 'Once off')).toMatchObject({ assigned_to: P.dana!.id, owner_id: P.dana!.id, given_key: null });
  });

  it('whoever prepared the list was switched off at Start: the own task of the employee waits with who started it, and passes', async () => {
    await person('hr_gone', ['hr_employee', 'hr_specialist']);
    await joiner('Waiting');
    const id = await prepare('Waiting', 'joining', 'hr_gone');
    await ban('hr_gone', true);
    await start(id);
    expect((await taskOf(id, 'Fill in')).owner_id).toBe(P.dana!.id);
    await person('waiting');
    await change('Waiting', { user: P.waiting!.id });
    expect(await told('new task for Waiting')).toEqual(['waiting: You have a new task for Waiting']);
    expect((await taskOf(id, 'Fill in')).owner_id).toBe(P.waiting!.id);
  });

  it('an account that is switched off gets no task', async () => {
    await joiner('Shut');
    const id = await prepare('Shut', 'joining');
    await start(id);
    await person('shut');
    await ban('shut', true);
    // The platform takes no such account from a person.
    await engine().update('hr_employee', { id: E.Shut, user: P.shut!.id }, { where: { id: E.Shut }, context: { isSystem: true } });
    await engine().update('hr_checklist', { id, follow_by: null }, { where: { id }, context: { isSystem: true } });
    expect(await owners(id)).not.toContain('shut');
  });

  it('what HR gave to somebody else stays there when the account comes; what waited with HR passes', async () => {
    for (const [name, moved] of [['Waits', false], ['Given', true]] as const) {
      await joiner(name);
      const id = await prepare(name, 'joining');
      await start(id);
      const own = await taskOf(id, 'Fill in');
      if (moved) await ok('dana', 'PATCH', `/data/hr_checklist_task/${own.id}`, { assigned_to: P.peer!.id });
      await person(name.toLowerCase());
      await change(name, { user: P[name.toLowerCase()]!.id });
      await told(name);
      expect((await taskOf(id, 'Fill in')).owner_id, name).toBe(P[moved ? 'peer' : name.toLowerCase()]!.id);
    }
  });

  it('a task that is added, or given to somebody else: that person is told, and the former reads it no longer', async () => {
    const id = await startedLeaving('Hands');
    const task = await taskOf(id, 'Return');
    await ok('boss', 'GET', `/data/hr_checklist_task/${task.id}`);
    await ok('dana', 'PATCH', `/data/hr_checklist_task/${task.id}`, { assigned_to: P.peer!.id });
    expect(await told('Hands')).toEqual(['peer: You have a new task for Hands']);
    expect((await call('boss', 'GET', `/data/hr_checklist_task/${task.id}`)).status).toBe(404);
    await ok('peer', 'GET', `/data/hr_checklist_task/${task.id}`);
    // And back: told again.
    await ok('dana', 'PATCH', `/data/hr_checklist_task/${task.id}`, { assigned_to: P.boss!.id });
    expect(await told('Hands')).toEqual(['boss: You have a new task for Hands']);
    await ok('dana', 'POST', '/data/hr_checklist_task', { checklist: id, what: 'Say goodbye', assigned_to: P.peer!.id, due_on: plus(20) });
    expect(await told('Hands')).toEqual(['peer: You have a new task for Hands']);
    // Without a person it is with whoever prepared the list. To oneself, and a change of something else, no notice.
    const own = (await ok('dana', 'POST', '/data/hr_checklist_task', { checklist: id, what: 'Note it down', due_on: plus(20) })).id;
    expect((await tasks(id)).find((t) => t.id === own)).toMatchObject({ owner_id: P.dana!.id, employee_name: 'Hands' });
    await ok('dana', 'PATCH', `/data/hr_checklist_task/${task.id}`, { how: 'In the evening' });
    expect(await told('Hands')).toEqual([]);
  });

  it('whoever has a task writes its status and its note, and nothing else', async () => {
    const id = await startedLeaving('Locked');
    const task = await taskOf(id, 'Return');
    const path = `/data/hr_checklist_task/${task.id}`;
    for (const doc of [{ what: 'X' }, { how: 'X' }, { due_on: plus(50) }, { assigned_to: P.peer!.id }, { owner_id: P.peer!.id }, { checklist: id }, { employee_name: 'X' }, { day: plus(50) }, { who: 'hr' }]) {
      await call('boss', 'PATCH', path, doc);
      expect(await taskOf(id, 'Return'), JSON.stringify(doc)).toMatchObject({ what: task.what, how: task.how, due_on: task.due_on, assigned_to: P.boss!.id, owner_id: P.boss!.id, employee_name: 'Locked', day: task.day, who: task.who });
    }
    for (const doc of [{ what: 'X' }, { how: 'X' }, { due_on: plus(50) }, { assigned_to: P.peer!.id }, { owner_id: P.peer!.id }]) expect(await said('boss', 'PATCH', path, doc)).toMatch(/^403/);
    expect(await said('boss', 'DELETE', path)).toMatch(/^403/);
    expect(await said('boss', 'POST', '/data/hr_checklist_task', { checklist: id, what: 'X', due_on: plus(1) })).toMatch(/^403/);
    expect(await said('boss', 'PATCH', path, { status: 'not_needed', note: 'She had none' })).toBe('200');
    expect(await taskOf(id, 'Return')).toMatchObject({ status: 'not_needed', note: 'She had none', done_by: P.boss!.id });
    // By them or by HR it is opened again.
    expect(await mark('boss', task.id, 'open')).toBe('200');
    expect(await taskOf(id, 'Return')).toMatchObject({ status: 'open', done_by: null, done_on: null });
    expect(await said('dana', 'POST', '/data/hr_checklist_task', { checklist: id, what: 'X', due_on: plus(1), status: 'done' })).toMatch(/^409 A new task is open/);
    const other = await startedLeaving('Other');
    expect(await said('dana', 'PATCH', path, { checklist: other })).toMatch(/^409 A task stays with its checklist/);
  });

  it('done, taken back, added and removed: Completed follows', async () => {
    const id = await startedLeaving('Ends');
    const [last, ...rest] = await tasks(id);
    for (const t of rest) expect(await mark('dana', t.id, t === rest[0] ? 'not_needed' : 'done')).toBe('200');
    expect(await list(id)).toMatchObject({ status: 'under_way', open_tasks: 1 });
    await ok('dana', 'DELETE', `/data/hr_checklist_task/${last!.id}`);
    expect(await list(id), 'the last open one is removed').toMatchObject({ status: 'completed', all_tasks: 8 });
    await ok('dana', 'POST', '/data/hr_checklist_task', { checklist: id, what: 'One more', due_on: plus(1) });
    expect((await list(id)).status, 'one is added').toBe('under_way');
    expect(await mark('dana', (await taskOf(id, 'One more')).id, 'done')).toBe('200');
    expect((await list(id)).status).toBe('completed');
    // Only one of a kind is not finished, also by way of Open Again.
    await prepare('Ends', 'leaving');
    expect(await mark('dana', rest[1]!.id, 'open')).toMatch(/^409 This person has another checklist/);
    expect(await said('dana', 'POST', '/data/hr_checklist_task', { checklist: id, what: 'And another', due_on: plus(1) })).toMatch(/^409 This person has another checklist/);
  });
});

describe('the day changes', () => {
  it('moved and moved back is told both times, but not to who did it; what HR set by hand moves along; what is done stays', async () => {
    const id = await startedLeaving('Moves');
    const first = (await list(id)).day;
    const [done, byHand] = [await taskOf(id, 'Agree'), await taskOf(id, 'Return')];
    await mark('boss', done.id, 'done');
    await ok('dana', 'PATCH', `/data/hr_checklist_task/${byHand.id}`, { due_on: plus(7) });
    const now = plus(7);
    for (const [days, due] of [[5, plus(5, now)], [0, now]] as const) {
      await change('Moves', { planned_last_day: plus(days, date(first)!) }, 'admin');
      expect(await told('Moves'), `${days} days`).toEqual(['boss: Your tasks for Moves have new days', 'dana: Your tasks for Moves have new days']);
      expect(date((await taskOf(id, 'Return')).due_on)).toBe(due);
      expect(date((await taskOf(id, 'Return')).day)).toBe(date((await list(id)).day));
      expect(date((await taskOf(id, 'Agree')).due_on)).toBe(date(done.due_on));
    }
    // Something else on the record moves and tells nothing.
    await change('Moves', { job_title: 'Welder' });
    expect(await told('Moves')).toEqual([]);
  });

  it('another Joined On, and another name; the list of a leaving does not follow the first day', async () => {
    await joiner('Maiden', { planned_last_day: plus(200) });
    const [joining, leaving] = [await prepare('Maiden', 'joining'), await prepare('Maiden', 'leaving')];
    await start(joining);
    await start(leaving);
    await told('Maiden');
    const before = await plan(leaving);
    await change('Maiden', { name: 'Married', hire_date: plus(30) });
    expect(await told('Married')).toEqual(['boss: Your tasks for Married have new days']);
    expect(await list(joining)).toMatchObject({ name: 'Married · Joining' });
    expect(date((await list(joining)).day)).toBe(plus(30));
    expect(new Set([...(await tasks(joining)), ...(await tasks(leaving))].map((t) => t.employee_name))).toEqual(new Set(['Married']));
    expect(await plan(leaving)).toEqual(before);
  });

  it('left on another day than planned: the tasks move to Last Day', async () => {
    const id = await startedLeaving('Sooner');
    await change('Sooner', { status: 'left', last_day: today() });
    expect(await told('Your tasks for Sooner')).toEqual(['boss: Your tasks for Sooner have new days']);
    expect(date((await taskOf(id, 'Return')).due_on)).toBe(today());
  });
});

describe('cancelled', () => {
  const gone = (name: string) => [`boss: Your open tasks for ${name} are no longer needed`];

  it('by the button: what is open becomes Not Needed, who had one is told once, and nothing changes any more', async () => {
    const id = await startedLeaving('Button');
    const done = await taskOf(id, 'Agree');
    await ok('dana', 'PATCH', `/data/hr_checklist_task/${done.id}`, { assigned_to: P.peer!.id });
    await mark('peer', done.id, 'done');
    await told('Button');
    expect(await press('dana', id, 'cancelled')).toBe('200');
    expect(await told('Button'), 'not to somebody whose task was finished').toEqual(gone('Button'));
    expect(await taskOf(id, 'Agree')).toMatchObject({ status: 'done', done_by: P.peer!.id });
    expect((await tasks(id)).filter((t) => t.status === 'open')).toEqual([]);
    expect((await tasks(id)).filter((t) => t.at_cancel === null), 'Open Again is offered on none').toEqual([]);
    const other = await taskOf(id, 'Return');
    for (const [as, doc] of [['boss', { status: 'open' }], ['dana', { status: 'open' }], ['dana', { assigned_to: P.peer!.id }], ['boss', { note: 'x' }]] as const) expect(await said(as, 'PATCH', `/data/hr_checklist_task/${other.id}`, doc)).toMatch(/^409 This checklist was cancelled/);
    expect(await said('dana', 'POST', '/data/hr_checklist_task', { checklist: id, what: 'X', due_on: plus(1) })).toMatch(/^409 This checklist was cancelled/);
    for (const status of ['under_way', 'preparing', 'completed']) expect(await press('dana', id, status)).toMatch(/^409/);
    await change('Button', { planned_last_day: plus(60) });
    expect(await told('Button')).toEqual([]);
    await prepare('Button', 'leaving');
  });

  it('by emptying the planned last day, and by setting somebody who had left back to Active', async () => {
    const emptied = await startedLeaving('Emptied');
    await change('Emptied', { planned_last_day: null });
    expect(await told('Emptied')).toEqual(gone('Emptied'));
    const back = await startedLeaving('Back');
    await change('Back', { status: 'left', last_day: plus(-1) });
    await told('Back');
    await change('Back', { status: 'active', last_day: null, planned_last_day: null });
    expect(await told('Your open tasks for Back')).toEqual(gone('Back'));
    for (const id of [emptied, back]) expect(await list(id)).toMatchObject({ status: 'cancelled', open_tasks: 0 });
  });

  it('one that was never started is told to nobody, and nobody reads its tasks; a completed one stays', async () => {
    await leaver('Never');
    const [id, how] = [await prepare('Never', 'leaving'), 'by the day'];
    await change('Never', { planned_last_day: null });
    await vi.waitFor(async () => expect((await list(id)).status, how).toBe('cancelled'));
    await change('Never', { planned_last_day: plus(9) });
    const second = await prepare('Never', 'leaving');
    expect(await press('dana', second, 'cancelled')).toBe('200');
    expect(await told('Never')).toEqual([]);
    for (const one of [id, second]) expect(await owners(one)).toEqual(Array(9).fill('–'));
    const completed = await startedLeaving('Stays');
    for (const t of await tasks(completed)) await mark('dana', t.id, 'done');
    await change('Stays', { planned_last_day: null });
    await told('Stays');
    await engine().update('hr_checklist', { id: completed, follow_by: null }, { where: { id: completed }, context: { isSystem: true } });
    expect(await list(completed)).toMatchObject({ status: 'completed', day: expect.anything() });
  });
});

describe('the work of a person, and what is deleted', () => {
  it('the platform hands over their work: the tasks move, with the right to read, and the new person is told', async () => {
    const id = await startedLeaving('Transfer');
    const hers = (await all('boss', 'hr_checklist_task')).filter((t) => t.employee_name === 'Transfer').map((t) => t.id);
    expect(hers).toHaveLength(2);
    const { status, body } = await call('admin', 'POST', `/security/users/${P.boss!.id}/assigned-work/transfer`, { toUserId: P.peer!.id });
    expect(status, JSON.stringify(body)).toBe(200);
    expect((await tasks(id)).filter((t) => hers.includes(t.id)).map((t) => [t.assigned_to, t.owner_id])).toEqual(Array(2).fill([P.peer!.id, P.peer!.id]));
    expect((await told('Transfer')).filter((t) => t.startsWith('peer'))).toEqual(Array(2).fill('peer: You have a new task for Transfer'));
    expect((await all('boss', 'hr_checklist_task')).filter((t) => hers.includes(t.id))).toEqual([]);
    await call('admin', 'POST', `/security/users/${P.peer!.id}/assigned-work/transfer`, { toUserId: P.boss!.id });
  });

  const restore = (object: string, gone: Rec) => said('dana', 'POST', `/data/${object}/recycle-bin/${gone.recycleBinEntryId}/restore`, {});

  it('HR deletes a list and brings it back with its tasks, but not beside another that is not finished', async () => {
    const id = await startedLeaving('Gone');
    const before = await tasks(id);
    const gone = await ok('dana', 'DELETE', `/data/hr_checklist/${id}`);
    expect(await tasks(id)).toEqual([]);
    expect(await told('Gone')).toEqual([]);
    const other = await prepare('Gone', 'leaving');
    expect(await restore('hr_checklist', gone)).toMatch(/^409 This person has a checklist of this kind that is not finished/);
    expect(await press('dana', other, 'cancelled')).toBe('200');
    expect(await restore('hr_checklist', gone)).toBe('200');
    expect(await list(id)).toMatchObject({ status: 'under_way', open_tasks: 9 });
    expect((await tasks(id)).map((t) => [t.what, t.owner_id])).toEqual(before.map((t) => [t.what, t.assigned_to]));
    await ok('admin', 'DELETE', `/data/hr_employee/${E.Gone}`);
    expect(await verify.rows('hr_checklist', { employee: E.Gone })).toEqual([]);
  });

  it('a task that is brought back fits the list of today: a completed one is under way again, a cancelled one has no open task', async () => {
    const id = await startedLeaving('Back');
    const [first, ...others] = await tasks(id);
    const gone = await ok('dana', 'DELETE', `/data/hr_checklist_task/${first!.id}`);
    for (const t of others) await mark('dana', t.id, 'done');
    expect((await list(id)).status).toBe('completed');
    expect(await restore('hr_checklist_task', gone)).toBe('200');
    expect(await list(id)).toMatchObject({ status: 'under_way', open_tasks: 1 });
    const again = await ok('dana', 'DELETE', `/data/hr_checklist_task/${first!.id}`);
    await mark('dana', others[0]!.id, 'open');
    expect(await press('dana', id, 'cancelled')).toBe('200');
    expect(await restore('hr_checklist_task', again)).toBe('200');
    expect(await list(id)).toMatchObject({ status: 'cancelled', open_tasks: 0 });
    // One that was deleted before Start, and comes back after it, is read by its person.
    await leaver('Later');
    const later = await prepare('Later', 'leaving');
    const his = await taskOf(later, 'Return');
    const early = await ok('dana', 'DELETE', `/data/hr_checklist_task/${his.id}`);
    await start(later);
    expect(await restore('hr_checklist_task', early)).toBe('200');
    expect((await taskOf(later, 'Return')).owner_id).toBe(P.boss!.id);
  });

  it('a task that is brought back to a started list is told to its person, once, with the days and the name of today', async () => {
    await leaver('Unheard');
    const id = await prepare('Unheard', 'leaving');
    const [his, hers] = [await taskOf(id, 'Return'), await taskOf(id, 'Agree')];
    await ok('dana', 'PATCH', `/data/hr_checklist_task/${his.id}`, { assigned_to: P.peer!.id });
    const gone = await ok('dana', 'DELETE', `/data/hr_checklist_task/${his.id}`);
    await start(id);
    await change('Unheard', { planned_last_day: plus(23), name: 'Heard' });
    expect((await told('heard')).concat(await told('Heard')).filter((t) => t.startsWith('peer'))).toEqual([]);
    expect(await restore('hr_checklist_task', gone)).toBe('200');
    expect(await told('Heard')).toEqual(['peer: You have a new task for Heard']);
    const back = await taskOf(id, 'Return');
    expect(back).toMatchObject({ owner_id: P.peer!.id, employee_name: 'Heard', given_by: P.dana!.id });
    expect([date(back.day), date(back.due_on)]).toEqual([plus(23), plus(3, date(his.due_on)!)]);
    await run('checklist_nightly');
    expect(await told('Heard')).toEqual([]);
    // One's own is told to nobody, and that of somebody whose account is off goes to whoever prepared the list.
    const again = await ok('dana', 'DELETE', `/data/hr_checklist_task/${hers.id}`);
    await ban('boss', true);
    try { expect(await restore('hr_checklist_task', again)).toBe('200'); } finally { await ban('boss', false); }
    expect(await taskOf(id, 'Agree')).toMatchObject({ owner_id: P.dana!.id, assigned_to: P.dana!.id, given_key: null });
    expect(await told('Heard')).toEqual([]);
    // With its list a task comes back as it was: nobody is told.
    const all = await ok('dana', 'DELETE', `/data/hr_checklist/${id}`);
    expect(await restore('hr_checklist', all)).toBe('200');
    expect(await told('Heard')).toEqual([]);
  });

  it('the day moved after the list was completed: a task that is brought back or added has the day of now, and is told once', async () => {
    const id = await startedLeaving('Stale');
    const his = await taskOf(id, 'Return');
    const gone = await ok('dana', 'DELETE', `/data/hr_checklist_task/${his.id}`);
    for (const t of await tasks(id)) await mark('dana', t.id, 'done');
    await change('Stale', { planned_last_day: plus(27) });
    expect(await list(id)).toMatchObject({ status: 'completed' });
    expect(date((await list(id)).day), 'a completed list does not follow').toBe(plus(20));
    await told('Stale');
    expect(await restore('hr_checklist_task', gone)).toBe('200');
    expect(await told('Stale')).toEqual(['boss: You have a new task for Stale']);
    expect(date((await list(id)).day)).toBe(plus(27));
    const back = await taskOf(id, 'Return');
    expect([date(back.day), date(back.due_on)]).toEqual([plus(27), plus(7, date(his.due_on)!)]);
    await run('checklist_nightly');
    expect(await told('Stale')).toEqual([]);
    expect(date((await taskOf(id, 'Return')).due_on)).toBe(date(back.due_on));
    // The same for one that HR adds: its day is what HR wrote.
    await mark('dana', his.id, 'done');
    await change('Stale', { planned_last_day: plus(30) });
    await ok('dana', 'POST', '/data/hr_checklist_task', { checklist: id, what: 'Added', due_on: plus(25), assigned_to: P.peer!.id });
    expect(await told('Stale')).toEqual(['peer: You have a new task for Stale']);
    await run('checklist_nightly');
    expect(await told('Stale')).toEqual([]);
    const added = await taskOf(id, 'Added');
    expect([date(added.day), date(added.due_on), date((await list(id)).day)]).toEqual([plus(30), plus(25), plus(30)]);
  });

  it('a task does not open a completed list again beside another that is not finished', async () => {
    const id = await startedLeaving('Second');
    const [open, ...others] = await tasks(id);
    const gone = await ok('dana', 'DELETE', `/data/hr_checklist_task/${open!.id}`);
    const done = await ok('dana', 'DELETE', `/data/hr_checklist_task/${(await (async () => { for (const t of others) await mark('dana', t.id, 'done'); return others[0]!; })()).id}`);
    const second = await prepare('Second', 'leaving');
    expect(await restore('hr_checklist_task', gone)).toMatch(/^409 This person has another checklist/);
    expect(await list(id)).toMatchObject({ status: 'completed', open_tasks: 0 });
    expect(await restore('hr_checklist_task', done), 'a finished one opens nothing').toBe('200');
    expect((await list(id)).status).toBe('completed');
    expect(await press('dana', second, 'cancelled')).toBe('200');
    expect(await restore('hr_checklist_task', gone)).toBe('200');
    expect(await list(id)).toMatchObject({ status: 'under_way', open_tasks: 1 });
  });

  it('an assistant of HR neither starts nor cancels a list', async () => {
    await leaver('Assisted');
    const id = await prepare('Assisted', 'leaving');
    const dana = await verify.contextFor(P.dana!.token);
    // PLATFORM-GAP objectstack-ai/objectstack#48389: signed in through the browser it does not even find the list. Here it does, with the set of HR alone.
    const context = { ...dana, principalKind: 'agent', permissions: ['hr_specialist'], permissionSetAddresses: undefined };
    for (const status of ['under_way', 'cancelled']) await expect(engine().update('hr_checklist', { id, status }, { where: { id }, context })).rejects.toThrow(/An assistant does not start or cancel a checklist/);
    await expect(engine().update('hr_checklist', { id, status: 'under_way' }, { where: { id }, context: { ...dana, principalKind: 'agent' } })).rejects.toThrow(/not found/);
    expect((await list(id)).status).toBe('preparing');
  });

  it('a list of 50 tasks is made, started, moved and cancelled', async () => {
    const template = (await ok('dana', 'POST', '/data/hr_checklist_template', { name: 'Long', kind: 'leaving' })).id;
    for (let i = 0; i < 50; i += 1) await ok('dana', 'POST', '/data/hr_checklist_template_task', { template, what: `Task ${i}`, who: i % 2 ? 'manager' : 'hr', days: i - 25 });
    await leaver('Fifty');
    const id = await prepare('Fifty', 'leaving', 'dana', template);
    await start(id);
    expect(await told('Fifty')).toEqual(['boss: You have tasks for Fifty']);
    expect((await owners(id)).filter((o) => o === 'boss')).toHaveLength(25);
    await change('Fifty', { planned_last_day: plus(21) });
    expect(await told('Fifty')).toEqual(['boss: Your tasks for Fifty have new days']);
    expect((await tasks(id)).map((t) => date(t.due_on))).toEqual(Array.from({ length: 50 }, (_, i) => plus(21 + i - 25)));
    expect(await press('dana', id, 'cancelled')).toBe('200');
    expect(await list(id)).toMatchObject({ all_tasks: 50, open_tasks: 0 });
  });
});

it('the reminder: on the day before, one however many tasks, then every seven days late', async () => {
  const id = await startedLeaving('Remind', { planned_last_day: plus(3) });
  const [keep, second] = [await taskOf(id, 'Return'), await taskOf(id, 'Agree')];
  for (const t of await verify.rows('hr_checklist_task', { status: 'open' })) if (t.owner_id && t.id !== keep.id && t.id !== second.id) await engine().update('hr_checklist_task', { id: t.id, status: 'done' }, { where: { id: t.id }, context: { isSystem: true } });
  await ok('dana', 'PATCH', `/data/hr_checklist_task/${second.id}`, { due_on: date(keep.due_on) });
  const due = date(keep.due_on)!;
  const heard: number[] = [];
  for (let days = -2; days <= 15; days += 1) {
    at(plus(days, due), '20:00');
    await run('checklist_reminders');
    await run('checklist_reminders');
    const notices = (await told('due tomorrow'));
    if (notices.length) { expect(notices).toEqual(['boss: You have tasks that are due tomorrow or late']); heard.push(days); }
  }
  expect(heard).toEqual([-1, 7, 14]);
});
