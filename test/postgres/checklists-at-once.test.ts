// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { afterAll, beforeAll, expect, test } from 'vitest';
import { startApp, type Answer, type RunningApp } from '../kit/app';
import { people, type Person } from '../kit/people';

/** Several who change one checklist in the same moment (docs/phases/06/design.md): what they leave fits together, whoever comes first. */
let app: RunningApp;
let hr: Person;
let hr2: Person;
let manager: Person;
let other: Person;
let template: string;
beforeAll(async () => {
  app = await startApp('objectstack.config.ts');
  [hr, hr2] = (await people(app, 2, 'hr_specialist')) as [Person, Person];
  [manager, other] = (await people(app, 2, 'hr_employee')) as [Person, Person];
  template = (await hr.user.create('hr_checklist_template', { name: 'Two tasks', kind: 'leaving' })).id;
  for (const what of ['One', 'Two']) await hr.user.create('hr_checklist_template_task', { template, what, who: 'manager', days: 0 });
});
afterAll(() => app?.stop());

const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
let made = 0;
const employee = async () => {
  const name = `C${++made}`;
  return (await app.owner.create('hr_employee', { employee_number: name, name, hire_date: '2024-01-05', manager: manager.id, planned_last_day: day(30) })).id as string;
};
const prepared = async () => {
  const of = await employee();
  return { of, list: (await hr.user.create('hr_checklist', { employee: of, template })).id as string };
};
const started = async () => {
  const one = await prepared();
  expect((await press(one.list, 'under_way')).ok).toBe(true);
  return { ...one, tasks: (await tasks(one.list)).map((t) => t.id) };
};
const press = (list: string, status: string, who = hr) => who.user.call('PATCH', `/data/hr_checklist/${list}`, { status });
const mark = (task: string, status: string, who = manager) => who.user.call('PATCH', `/data/hr_checklist_task/${task}`, { status });
const add = (list: string) => hr2.user.call('POST', '/data/hr_checklist_task', { checklist: list, what: 'Three', due_on: day(3), assigned_to: other.id });
const move = (of: string, planned_last_day: string | null) => hr2.user.call('PATCH', `/data/hr_employee/${of}`, { planned_last_day });
const tasks = (list: string) => app.database.query<{ id: string; status: string; due: string; owner_id: string | null; assigned_to: string }>(
  `select id, status, due_on::text as due, owner_id, assigned_to from hr_checklist_task where checklist = '${list}' order by what`);
const stored = async (list: string) => (await app.database.query<{ status: string; day: string; open: number }>(`select status, day::text as day, open_tasks::int as open from hr_checklist where id = '${list}'`))[0]!;
const until = async (seen: () => Promise<unknown>, wanted: unknown, hint = '') => expect.poll(seen, { timeout: 15_000, message: hint }).toEqual(wanted);

/** Both want the employee, which everybody holds first, and have it in this order. */
const inOrder = async (of: string, first: () => Promise<Answer>, second: () => Promise<Answer>): Promise<[Answer, Answer]> => {
  const letGo = await app.database.hold(`select id from hr_employee where id = '${of}' for update`);
  let answers: Promise<Answer>[] = [];
  try {
    answers = [first()];
    await app.database.waiting(1);
    answers.push(second());
    await app.database.waiting(2);
  } finally {
    await letGo();
  }
  return Promise.all(answers) as Promise<[Answer, Answer]>;
};
/** The list says what its tasks say. */
const fits = async (list: string, hint = '') => {
  const open = (await tasks(list)).filter((t) => t.status === 'open').length;
  const now = await stored(list);
  expect([now.open, now.status], hint).toEqual([open, open ? 'under_way' : 'completed']);
};

test('the last two tasks are done at once: the list is Completed', async () => {
  for (let i = 0; i < 12; i += 1) {
    const { list, tasks: [one, two] } = await started();
    const answers = [mark(one!, 'done')];
    await new Promise((done) => setTimeout(done, i % 6 * 3));
    answers.push(mark(two!, 'not_needed', hr));
    expect((await Promise.all(answers)).map((a) => a.ok)).toEqual([true, true]);
    expect(await stored(list), `gap ${i % 6 * 3} ms`).toMatchObject({ status: 'completed', open: 0 });
  }
  const { of, list, tasks: [one, two] } = await started();
  expect((await inOrder(of, () => mark(one!, 'done'), () => mark(two!, 'done', hr))).map((a) => a.ok)).toEqual([true, true]);
  expect(await stored(list)).toMatchObject({ status: 'completed', open: 0 });
});

test('a task is added in the moment in which the last one is done: the list is under way, and the new task is with its person', async () => {
  for (const first of ['done', 'added'] as const) {
    const { of, list, tasks: [one, two] } = await started();
    await mark(one!, 'done');
    const writes = [() => mark(two!, 'done'), () => add(list)] as const;
    const answers = await (first === 'done' ? inOrder(of, ...writes) : inOrder(of, writes[1], writes[0]));
    expect(answers.map((a) => a.ok), first).toEqual([true, true]);
    expect(await stored(list), first).toMatchObject({ status: 'under_way', open: 1 });
    expect((await tasks(list)).find((t) => t.status === 'open')).toMatchObject({ owner_id: other.id });
  }
  for (let i = 0; i < 8; i += 1) {
    const { list, tasks: [one, two] } = await started();
    await mark(one!, 'done');
    const answers = [mark(two!, 'done')];
    await new Promise((done) => setTimeout(done, i * 3));
    answers.push(add(list));
    expect((await Promise.all(answers)).map((a) => a.ok)).toEqual([true, true]);
    await fits(list, `gap ${i * 3} ms`);
  }
});

test('a task is added in the moment of Start or of Cancel: it has an owner when the list is started, and none is open in a cancelled one', async () => {
  for (const first of ['press', 'add'] as const) {
    const { of, list } = await prepared();
    const writes = [() => press(list, 'under_way'), () => add(list)] as const;
    await (first === 'press' ? inOrder(of, ...writes) : inOrder(of, writes[1], writes[0]));
    expect((await tasks(list)).map((t) => t.owner_id === t.assigned_to), first).toEqual([true, true, true]);
    await fits(list, first);
    const next = await started();
    const ends = [() => press(next.list, 'cancelled'), () => add(next.list)] as const;
    const answers = await (first === 'press' ? inOrder(next.of, ...ends) : inOrder(next.of, ends[1], ends[0]));
    expect(answers.map((a) => a.ok), first).toEqual(first === 'press' ? [true, false] : [true, true]);
    expect((await tasks(next.list)).filter((t) => t.status === 'open'), first).toEqual([]);
    expect(await stored(next.list), first).toMatchObject({ status: 'cancelled', open: 0 });
  }
});

test('two lists for one person at once, and Start twice: one of each', async () => {
  for (let i = 0; i < 4; i += 1) {
    const of = await employee();
    const answers = await Promise.all([hr, hr2].map((who) => who.user.call('POST', '/data/hr_checklist', { employee: of, template })));
    expect(answers.filter((a) => a.ok)).toHaveLength(1);
    const [{ id }] = await app.database.query<{ id: string }>(`select id from hr_checklist where employee = '${of}'`) as [{ id: string }];
    await Promise.all([press(id, 'under_way', hr), press(id, 'under_way', hr2)]);
    await until(async () => (await app.database.query(`select id from sys_inbox_message where user_id = '${manager.id}' and title like '%for C${made}'`)).length, 1, 'one notice');
  }
});

test('the day moves while a task is done, and twice at once: each open task is as far from the day as before', async () => {
  for (let i = 0; i < 4; i += 1) {
    const { of, list, tasks: [one] } = await started();
    const answers = await Promise.all([move(of, day(40 + i)), mark(one!, 'done'), move(of, day(50 + i))]);
    expect(answers.filter((a) => !a.ok && a.status >= 500)).toEqual([]);
    const planned = async () => (await app.database.query<{ d: string }>(`select planned_last_day::text as d from hr_employee where id = '${of}'`))[0]!.d;
    await until(async () => (await stored(list)).day, await planned());
    const open = (await tasks(list)).filter((t) => t.status === 'open');
    expect(open.map((t) => t.due)).toEqual([await planned()]);
    await fits(list);
  }
});

test('the day is emptied while the list is started: it is cancelled, and no task is open', async () => {
  for (const gap of [0, 5, 10, 20, 40]) {
    const { of, list } = await prepared();
    const answers = [press(list, 'under_way')];
    await new Promise((done) => setTimeout(done, gap));
    answers.push(move(of, null));
    await Promise.all(answers);
    await until(async () => (await stored(list)).status, 'cancelled', `gap ${gap} ms`);
    expect((await tasks(list)).filter((t) => t.status === 'open')).toEqual([]);
  }
});

const binOf = (gone: Answer): string => JSON.stringify(gone).match(/"recycleBinEntryId":"([^"]+)"/)![1]!;

test('a deleted task comes back to a completed list in the moment in which another list is made: one of them is refused', async () => {
  for (const first of ['restore', 'make'] as const) {
    const { of, list, tasks: [one, two] } = await started();
    const entry = binOf(await hr.user.call('DELETE', `/data/hr_checklist_task/${one}`));
    await mark(two!, 'done');
    expect(await stored(list)).toMatchObject({ status: 'completed' });
    const writes = [() => hr.user.call('POST', `/data/hr_checklist_task/recycle-bin/${entry}/restore`, {}), () => hr2.user.call('POST', '/data/hr_checklist', { employee: of, template })] as const;
    const answers = await (first === 'restore' ? inOrder(of, ...writes) : inOrder(of, writes[1], writes[0]));
    expect(answers.map((a) => a.ok), first).toEqual([true, false]);
    expect(await app.database.query(`select id from hr_checklist where employee = '${of}' and status in ('preparing', 'under_way')`), first).toHaveLength(1);
  }
});

test('a list is deleted in the moment in which one of its tasks is done: nobody gets an error of the database', async () => {
  for (let i = 0; i < 12; i += 1) {
    const { list, tasks: [one] } = await started();
    const answers = [mark(one!, 'done')];
    await new Promise((done) => setTimeout(done, i % 6 * 3));
    answers.push(hr.user.call('DELETE', `/data/hr_checklist/${list}`));
    const [marked, deleted] = await Promise.all(answers) as [Answer, Answer];
    expect(deleted.ok, JSON.stringify(deleted)).toBe(true);
    // Who comes second finds no task any more.
    expect(marked.ok || marked.status === 404, JSON.stringify(marked)).toBe(true);
    expect(await tasks(list)).toEqual([]);
  }
});

test('a task is restored or added in the moment in which its list is deleted: it never stays behind without its list', async () => {
  for (const what of ['restore', 'add'] as const) for (const first of ['delete', 'task'] as const) {
    const { of, list, tasks: [one] } = await started();
    const entry = binOf(await hr.user.call('DELETE', `/data/hr_checklist_task/${one}`));
    const writes = [
      () => hr.user.call('DELETE', `/data/hr_checklist/${list}`),
      () => what === 'add' ? add(list) : hr2.user.call('POST', `/data/hr_checklist_task/recycle-bin/${entry}/restore`, {}),
    ] as const;
    const answers = await (first === 'delete' ? inOrder(of, ...writes) : inOrder(of, writes[1], writes[0]));
    const hint = `${what}, ${first} first: ${JSON.stringify(answers)}`;
    expect(answers.map((a) => a.ok), hint).toEqual(first === 'delete' ? [true, false] : [true, true]);
    if (first === 'delete') expect(answers[1].status, hint).toBe(409);
    expect(await tasks(list), hint).toEqual([]);
  }
  for (let i = 0; i < 12; i += 1) {
    const { list, tasks: [one] } = await started();
    const entry = binOf(await hr.user.call('DELETE', `/data/hr_checklist_task/${one}`));
    const answers = [hr.user.call('DELETE', `/data/hr_checklist/${list}`)];
    await new Promise((done) => setTimeout(done, i % 6 * 3));
    answers.push(hr2.user.call('POST', `/data/hr_checklist_task/recycle-bin/${entry}/restore`, {}));
    const [deleted, restored] = await Promise.all(answers) as [Answer, Answer];
    expect(deleted.ok, JSON.stringify(deleted)).toBe(true);
    expect(restored.ok || [400, 409].includes(restored.status), JSON.stringify(restored)).toBe(true);
    expect(await tasks(list), `gap ${i % 6 * 3} ms`).toEqual([]);
  }
});

test('a deleted list comes back in the moment in which another is made: one of them is refused', async () => {
  for (const first of ['restore', 'make'] as const) {
    const { of, list } = await prepared();
    const gone = await hr.user.call('DELETE', `/data/hr_checklist/${list}`);
    const entry = binOf(gone);
    const writes = [() => hr.user.call('POST', `/data/hr_checklist/recycle-bin/${entry}/restore`, {}), () => hr2.user.call('POST', '/data/hr_checklist', { employee: of, template })] as const;
    const answers = await (first === 'restore' ? inOrder(of, ...writes) : inOrder(of, writes[1], writes[0]));
    expect(answers.map((a) => a.ok), first).toEqual([true, false]);
    expect(await app.database.query(`select id from hr_checklist where employee = '${of}'`)).toHaveLength(1);
  }
});
