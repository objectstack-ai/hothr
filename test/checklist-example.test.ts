// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { E, P, all, at, change, company, list, mark, nameTasks, night, owners, plan, prepare, press, said, start, tasks, told, verify } from './helpers/checklist';
import { systemUpdate } from './helpers/verify-stack';

/** The worked example of docs/phases/06/design.md, its steps about checklists, in its order and with its days and numbers. */
beforeAll(async () => {
  await company();
  await nameTasks('joining', { 'Create the account': 'admin' });
  await nameTasks('leaving', { 'Switch off': 'admin', 'Check the expenses': 'ruth' });
}, 180_000);
afterAll(() => { vi.useRealTimers(); });

const made = { nora: '', li: '', ana: '' };
const EVERYBODY = ['admin', 'dana', 'li', 'mark', 'omar', 'ruth'];
const reads = async () => Object.fromEntries(await Promise.all(EVERYBODY.map(async (name) => [name, [(await all(name, 'hr_checklist')).length, (await all(name, 'hr_checklist_task')).length]])));
const JOINING = ['admin 2027-01-27 open', 'mark 2027-01-29 open', 'dana 2027-02-01 open', 'mark 2027-02-01 open', 'dana 2027-02-04 open', 'dana 2027-02-06 open', 'mark 2027-03-03 open'];

it('2: the list of somebody who joins, each task with its person and its day', async () => {
  made.nora = await prepare('nora', 'joining');
  expect(await plan(made.nora)).toEqual(JOINING);
  expect(await owners(made.nora)).toEqual(Array(7).fill('–'));
  await start(made.nora);
  expect(await owners(made.nora)).toEqual(JOINING.map((t) => t.split(' ')[0]));
  expect(await told()).toEqual(['admin: You have tasks for nora', 'mark: You have tasks for nora']);
  expect(await list(made.nora)).toMatchObject({ status: 'under_way', name: 'nora · Joining', all_tasks: 7, open_tasks: 7, prepared_by: P.dana!.id, started_by: P.dana!.id });
});

it('4: the list of somebody who leaves; before Start a manager reads what he read before', async () => {
  await change('li', { planned_last_day: '2027-02-12' });
  made.li = await prepare('li', 'leaving');
  expect(await plan(made.li)).toEqual([
    'mark 2027-01-29 open', 'dana 2027-02-05 open', 'li 2027-02-05 open', 'dana 2027-02-05 open', 'dana 2027-02-12 open', 'mark 2027-02-12 open',
    'admin 2027-02-13 open', 'ruth 2027-02-15 open', 'dana 2027-03-14 open',
  ]);
  expect((await reads()).mark).toEqual([0, 3]);
  expect(await told()).toEqual([]);
  await start(made.li);
  expect(await told()).toEqual(['admin: You have tasks for li', 'li: You have tasks for li', 'mark: You have tasks for li', 'ruth: You have tasks for li']);
});

it('after step 4: how many rows each person reads', async () => {
  expect(await reads()).toEqual({ admin: [2, 16], dana: [2, 16], mark: [0, 5], li: [0, 1], ruth: [0, 1], omar: [0, 0] });
  const own = async (name: string) => (await all(name, 'hr_checklist_task')).filter((t) => t.owner_id === P[name]!.id).length;
  expect([await own('dana'), await own('admin')]).toEqual([7, 2]);
});

it('5: a manager finishes his task, and cannot move the day of another', async () => {
  at('2027-01-29');
  const [takesOver, , , , , returns] = await tasks(made.li);
  expect(await mark('mark', takesOver!.id, 'done')).toBe('200');
  expect((await tasks(made.li))[0]).toMatchObject({ status: 'done', done_by: P.mark!.id });
  expect(await said('mark', 'PATCH', `/data/hr_checklist_task/${returns!.id}`, { due_on: '2027-03-01' })).toMatch(/^403/);
  expect(await told()).toEqual([]);
});

it('2, later: the task of somebody who joins passes to her with her account', async () => {
  at('2027-02-01');
  await verify.signUp('nora@checklist.test', undefined, 'nora');
  const [user] = await verify.rows('sys_user', { email: 'nora@checklist.test' });
  P.nora = { token: await verify.signIn('nora@checklist.test').catch(() => ''), id: String(user!.id) };
  await change('nora', { user: P.nora.id });
  expect(await told('nora')).toContain('nora: You have a new task for nora');
  const now = await owners(made.nora);
  expect([now.filter((o) => o === 'dana').length, now.filter((o) => o === 'nora').length]).toEqual([2, 1]);
});

it('6: a later last day moves the eight open tasks by 14 days, and the finished one keeps its day', async () => {
  at('2027-02-08');
  await change('li', { contract_end_date: '2027-02-26', planned_last_day: '2027-02-26' });
  expect(await told()).toEqual(['admin: Your tasks for li have new days', 'li: Your tasks for li have new days', 'mark: Your tasks for li have new days', 'ruth: Your tasks for li have new days']);
  expect(await plan(made.li)).toEqual([
    'mark 2027-01-29 done', 'dana 2027-02-19 open', 'li 2027-02-19 open', 'dana 2027-02-19 open', 'dana 2027-02-26 open', 'mark 2027-02-26 open',
    'admin 2027-02-27 open', 'ruth 2027-03-01 open', 'dana 2027-03-28 open',
  ]);
});

it('12, for another person: the planned last day is emptied, the list is cancelled, and everybody with an open task is told once', async () => {
  await systemUpdate(verify, 'sys_user', { id: P.omar!.id, manager_id: P.mark!.id });
  await change('omar', { planned_last_day: '2027-02-26' });
  await told();
  made.ana = await prepare('omar', 'leaving');
  await start(made.ana);
  await told();
  await change('omar', { planned_last_day: null });
  const gone = 'Your open tasks for omar are no longer needed';
  expect(await told()).toEqual([`admin: ${gone}`, `mark: ${gone}`, `omar: ${gone}`, `ruth: ${gone}`]);
  expect(await list(made.ana)).toMatchObject({ status: 'cancelled', open_tasks: 0, all_tasks: 9 });
  expect((await tasks(made.ana)).every((t) => t.status === 'not_needed' && t.done_by === P.dana!.id)).toBe(true);
});

it('7: nothing of the list closes when she has left, and HR hears of her own open task', async () => {
  await night('2027-02-27');
  expect((await verify.rows('hr_employee', { id: E.li }))[0]).toMatchObject({ status: 'left' });
  expect(await told('li left and')).toEqual(['dana: li left and still has open tasks']);
  expect(await list(made.li)).toMatchObject({ status: 'under_way', open_tasks: 8 });
});

it('no step of the flows failed', async () => {
  expect((await verify.rows('sys_automation_run', {})).filter((r) => r.status === 'failed').map((r) => [r.flow_name, r.error])).toEqual([]);
});

it('8: all are finished, the list is Completed; one is opened again, and it is under way', async () => {
  for (const task of await tasks(made.li)) if (task.status === 'open') expect(await mark('dana', task.id, 'done')).toBe('200');
  expect(await list(made.li)).toMatchObject({ status: 'completed', open_tasks: 0 });
  expect(await mark('dana', (await tasks(made.li))[8]!.id, 'open')).toBe('200');
  expect(await list(made.li)).toMatchObject({ status: 'under_way', open_tasks: 1 });
  expect((await tasks(made.li))[8]).toMatchObject({ done_by: null, done_on: null });
  expect(await press('dana', made.li, 'completed')).toMatch(/^409 This change of the status is not possible/);
});
