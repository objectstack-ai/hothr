// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { afterAll, beforeAll, expect, test } from 'vitest';
import { startApp, type Answer, type RunningApp } from '../kit/app';
import { people, type Person } from '../kit/people';

/** Two things happen to the days of one person in the same moment (docs/phases/04/design.md). Whoever writes them holds the employee first. */
let app: RunningApp;
let hr: Person;
let li: Person;
let employee: string;
let annual: string;
let sick: string;
let year: string;

beforeAll(async () => {
  app = await startApp('objectstack.config.ts');
  [hr] = (await people(app, 1, 'hr_specialist')) as [Person];
  [li] = (await people(app, 1, 'hr_employee')) as [Person];
  employee = (await hr.user.create('hr_employee', { employee_number: 'L1', name: 'Li Wei', hire_date: '2025-01-06', user: li.id })).id;
  const worked = '09:00-18:00';
  await app.owner.create('sys_work_calendar', {
    code: 'std', name: 'Company', timezone: 'UTC', is_default: true, maintained_from: '2026-01-01', maintained_through: '2030-12-31',
    monday_periods: worked, tuesday_periods: worked, wednesday_periods: worked, thursday_periods: worked, friday_periods: worked,
  });
  const example = async (name: string) => (await app.database.query<{ id: string }>(`select id from hr_leave_type where name = '${name}'`))[0]!.id;
  annual = await example('Annual Leave');
  sick = await example('Sick Leave');
  year = (await hr.user.create('hr_leave_balance', { employee, leave_type: annual, starts_on: '2027-01-01', ends_on: '2027-12-31', granted: 5 })).id;
});
afterAll(() => app?.stop());

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const ask = async (leave_type: string, start_date: string, end_date: string) => String((await li.user.create('hr_leave_request', { leave_type, start_date, end_date })).id);
const change = (id: string, values: Record<string, unknown>) => li.user.call('PATCH', `/data/hr_leave_request/${id}`, values);
const send = (id: string) => change(id, { status: 'submitted' });
const stored = async (id: string) => (await app.database.query<{ status: string; days: string; last: string }>(`select status, days, end_date::text as last from hr_leave_request where id = '${id}'`))[0]!;
/** Takes back what was sent, so that the next round starts the same. */
const clear = async (...ids: string[]) => {
  for (const id of ids) {
    for (let i = 0; i < 100 && (await stored(id)).status !== 'draft'; i++) {
      const [open] = await app.database.query<{ id: string }>(`select id from sys_approval_request where record_id = '${id}' and status = 'pending'`);
      if (open) await li.user.call('POST', `/approvals/requests/${open.id}/recall`, {});
      await wait(50);
    }
    expect((await li.user.call('DELETE', `/data/hr_leave_request/${id}`)).ok).toBe(true);
  }
};
/** All wait for the employee, in this order, and then go on. */
const inOrder = async (first: () => Promise<Answer>, second: () => Promise<Answer>, of = employee, ...more: (() => Promise<Answer>)[]) => {
  const letGo = await app.database.hold(`select id from hr_employee where id = '${of}' for update`);
  const calls: Promise<Answer>[] = [];
  try {
    for (const call of [first, second, ...more]) {
      calls.push(call());
      await app.database.waiting(calls.length);
    }
  } finally {
    await letGo();
  }
  return Promise.all(calls);
};
const ok = (answers: Answer[]) => answers.filter((answer) => answer.ok).length;

test('two requests that do not fit together: one is sent', async () => {
  for (const [type, one, two] of [
    [annual, ['2027-10-04', '2027-10-06'], ['2027-10-11', '2027-10-13']],
    [sick, ['2027-11-01', '2027-11-03'], ['2027-11-03', '2027-11-05']],
  ] as const) {
    for (const gap of [0, 5, 20, 80]) {
      const ids = [await ask(type, one[0], one[1]), await ask(type, two[0], two[1])] as const;
      const answers = await Promise.all([send(ids[0]), wait(gap).then(() => send(ids[1]))]);
      expect(ok(answers), `${gap} ms apart: ${JSON.stringify(answers)}`).toBe(1);
      await clear(...ids);
    }
  }
});

test('the days of a request are changed while it is sent: what was judged is what stands', async () => {
  for (const order of ['change first', 'send first']) {
    const id = await ask(annual, '2027-10-04', '2027-10-05');
    const longer = () => change(id, { end_date: '2027-10-15' });
    const [first, second] = await inOrder(order === 'change first' ? longer : () => send(id), order === 'change first' ? () => send(id) : longer);
    expect([first!.ok, second!.ok], `${order}: ${JSON.stringify([first, second])}`).toEqual([true, false]);
    const now = await stored(id);
    expect([now.status, Number(now.days)], order).toEqual(order === 'change first' ? ['draft', 10] : ['submitted', 2]);
    await clear(id);
  }
});

test('a type is switched off its balance while leave of it is sent: one of both', async () => {
  const type = (await hr.user.create('hr_leave_type', { name: 'Switched at Once' })).id;
  await hr.user.create('hr_leave_balance', { employee, leave_type: type, starts_on: '2027-01-01', ends_on: '2027-12-31', granted: 5 });
  const id = await ask(type, '2027-09-06', '2027-09-07');
  // The send has read the type and waits for the balances; the switch comes meanwhile.
  const letGo = await app.database.hold('lock table hr_leave_balance in access exclusive mode');
  let sending: Promise<Answer>;
  let switching: Promise<Answer>;
  try {
    sending = send(id);
    await app.database.waiting(1);
    switching = hr.user.call('PATCH', `/data/hr_leave_type/${type}`, { uses_balance: false });
    await app.database.waiting(2);
  } finally {
    await letGo();
  }
  const answers = await Promise.all([sending, switching]);
  expect(answers.map((answer) => answer.ok), JSON.stringify(answers)).toEqual([true, false]);
  await clear(id);
});

test('leave of a worker is sent while their account is filled in: it is never approved by themselves', async () => {
  for (const order of ['account first', 'send first']) {
    const [mark] = (await people(app, 1, 'hr_employee')) as [Person];
    const worker = (await hr.user.create('hr_employee', { employee_number: `W-${order}`, name: `Wes, ${order}`, hire_date: '2025-01-06', manager: mark.id })).id;
    const id = (await hr.user.create('hr_leave_request', { employee: worker, leave_type: sick, start_date: '2027-06-07', end_date: '2027-06-08' })).id;
    const sendIt = () => hr.user.call('PATCH', `/data/hr_leave_request/${id}`, { status: 'submitted' });
    const link = () => app.owner.call('PATCH', `/data/hr_employee/${worker}`, { user: mark.id });
    const answers = await inOrder(order === 'account first' ? link : sendIt, order === 'account first' ? sendIt : link, worker);
    expect(answers.map((answer) => answer.ok), `${order}: ${JSON.stringify(answers)}`).toEqual([true, true]);
    const pending = async () => (await app.database.query<{ id: string }>(`select id from sys_approval_request where record_id = '${id}' and status = 'pending'`))[0]?.id;
    await expect.poll(pending, { timeout: 20_000 }).toBeTruthy();
    const answer = await mark.user.call('POST', `/approvals/requests/${await pending()}/approve`, { comment: 'Mine' });
    // Asked or not, by the moment at which the approval opened: it does not count.
    await expect.poll(async () => (await stored(id)).status, { timeout: 20_000 }).toBe(answer.ok ? 'draft' : 'submitted');
  }
});

test('one request is sent twice: one approval', async () => {
  const id = await ask(sick, '2027-11-01', '2027-11-02');
  expect(ok(await inOrder(() => send(id), () => send(id)))).toBe(1);
  await wait(1000);
  expect(await app.database.query(`select id from sys_approval_request where record_id = '${id}'`)).toHaveLength(1);
  await clear(id);
});

test('days are carried over while the last of them are asked for: one of both', async () => {
  const carry = () => hr.user.call('POST', '/data/hr_leave_balance', { employee, leave_type: annual, starts_on: '2028-01-01', ends_on: '2028-12-31', carried: 3 });
  for (const gap of [0, 5, 20, 80]) {
    for (const first of ['request', 'carry']) {
      const id = await ask(annual, '2027-12-27', '2027-12-30');
      const calls = first === 'request' ? [() => send(id), carry] : [carry, () => send(id)];
      const answers = await Promise.all([calls[0]!(), wait(gap).then(() => calls[1]!())]);
      expect(ok(answers), JSON.stringify(answers)).toBe(1);
      const next = await app.database.query<{ id: string }>(`select id from hr_leave_balance where employee = '${employee}' and starts_on = '2028-01-01'`);
      const [{ moved_on }] = await app.database.query<{ moved_on: string }>(`select moved_on from hr_leave_balance where id = '${year}'`) as [{ moved_on: string }];
      expect(Number(moved_on)).toBe(next.length ? 3 : 0);
      await clear(id);
      for (const row of next) expect((await hr.user.call('DELETE', `/data/hr_leave_balance/${row.id}`)).ok).toBe(true);
    }
  }
});

test('a balance is deleted while its days are asked for', async () => {
  for (const order of ['delete first', 'send first']) {
    const balance = (await hr.user.create('hr_leave_balance', { employee, leave_type: annual, starts_on: '2028-01-01', ends_on: '2028-12-31', granted: 5 })).id;
    const id = await ask(annual, '2028-03-01', '2028-03-02');
    const remove = () => hr.user.call('DELETE', `/data/hr_leave_balance/${balance}`);
    const answers = await inOrder(order === 'delete first' ? remove : () => send(id), order === 'delete first' ? () => send(id) : remove);
    expect(answers.map((answer) => answer.ok), `${order}: ${JSON.stringify(answers)}`).toEqual([true, false]);
    await clear(id);
    if (order === 'send first') expect((await remove()).ok).toBe(true);
  }
});

test('two balances that overlap, and a year granted twice', async () => {
  const answers = await Promise.all([['2030-01-01', '2030-12-31'], ['2030-04-01', '2031-03-31']].map(([starts_on, ends_on]) =>
    hr.user.call('POST', '/data/hr_leave_balance', { employee, leave_type: annual, starts_on, ends_on, granted: 1 })));
  expect(ok(answers)).toBe(1);
  await Promise.all([1, 2].map(() => hr.user.action('hr_leave_balance', 'grant_leave', { leave_type: annual, starts_on: '2029-01-01', granted: 10, types: ['full_time'] }).catch(() => null)));
  expect(await app.database.query(`select id from hr_leave_balance where starts_on = '2029-01-01' and employee = '${employee}'`)).toHaveLength(1);
  expect(await app.database.query(`select employee from hr_leave_balance where starts_on = '2029-01-01' group by employee having count(*) > 1`), 'nobody has two').toEqual([]);
});

test('an HR person writes a balance while its employee record gets their account: refused, or reported', async () => {
  for (const order of ['account first', 'balance first']) {
    const [eve] = (await people(app, 1, 'hr_specialist')) as [Person];
    const own = (await hr.user.create('hr_employee', { employee_number: `E-${order}`, name: `Eve, ${order}`, hire_date: '2025-01-06' })).id;
    const link = () => hr.user.call('PATCH', `/data/hr_employee/${own}`, { user: eve.id });
    const write = () => eve.user.call('POST', '/data/hr_leave_balance', { employee: own, leave_type: annual, starts_on: '2027-01-01', ends_on: '2027-12-31', granted: 25 });
    const answers = await inOrder(order === 'account first' ? link : write, order === 'account first' ? write : link, own);
    expect(answers.map((answer) => answer.ok), `${order}: ${JSON.stringify(answers)}`).toEqual([true, order === 'balance first']);
    const told = async () => (await app.database.query(`select id from sys_inbox_message where user_id = '${hr.id}' and title like '%Eve, ${order}%'`)).length;
    for (let i = 0; i < 60 && order === 'balance first' && !(await told()); i++) await wait(50);
    expect(await told(), order).toBe(order === 'balance first' ? 1 : 0);
  }
});

test('a year is granted while the record of who grants gets their account: not their own', async () => {
  const [eve] = (await people(app, 1, 'hr_specialist')) as [Person];
  const own = (await hr.user.create('hr_employee', { employee_number: 'E-grant', name: 'Eve, grant', hire_date: '2025-01-06' })).id;
  const type = (await hr.user.create('hr_leave_type', { name: 'Granted at Once' })).id;
  // The list of employees is read, and the one of balances waits.
  const letGo = await app.database.hold('lock table hr_leave_balance in access exclusive mode');
  let granting: Promise<Answer>;
  let linking: Promise<Answer>;
  try {
    granting = eve.user.action('hr_leave_balance', 'grant_leave', { leave_type: type, starts_on: '2027-01-01', granted: 30, types: ['full_time'] });
    await app.database.waiting(1);
    linking = hr.user.call('PATCH', `/data/hr_employee/${own}`, { user: eve.id });
    await expect.poll(() => app.database.query(`select id from hr_employee where id = '${own}' and "user" = '${eve.id}'`), { timeout: 20_000 }).toHaveLength(1);
  } finally {
    await letGo();
  }
  const [granted, linked] = await Promise.all([granting, linking]);
  expect([granted.ok, linked.ok], JSON.stringify([granted, linked])).toEqual([true, true]);
  expect(JSON.stringify(granted)).toContain('"self":1');
  expect(await app.database.query(`select id from hr_leave_balance where employee = '${own}'`)).toEqual([]);
  expect((await app.database.query(`select id from hr_leave_balance where leave_type = '${type}'`)).length, 'everybody else').toBeGreaterThan(0);
});

test('days carried over are raised while they are lowered: judged by what is stored', async () => {
  const next = (await hr.user.create('hr_leave_balance', { employee, leave_type: annual, starts_on: '2028-01-01', ends_on: '2028-12-31', carried: 5 })).id;
  const carry = (carried: number) => () => hr.user.call('PATCH', `/data/hr_leave_balance/${next}`, { carried });
  const id = await ask(annual, '2027-12-27', '2027-12-30');
  // Lowered to 0, asked for, and the 5 that the third one read before are refused.
  const answers = await inOrder(carry(0), () => send(id), employee, carry(5));
  expect(answers.map((answer) => answer.ok), JSON.stringify(answers)).toEqual([true, true, false]);
  await clear(id);
  expect((await hr.user.call('DELETE', `/data/hr_leave_balance/${next}`)).ok).toBe(true);
});

test('the file of a paper is opened by the employee, HR and an administrator', async () => {
  const [manager, finance] = [(await people(app, 1, 'hr_employee'))[0]!, (await people(app, 1, 'hr_finance_manager'))[0]!];
  await app.owner.call('POST', '/auth/admin/set-user-manager', { userId: li.id, managerId: manager.id });
  const upload = (await li.user.call('POST', '/storage/upload/presigned', { filename: 'note.pdf', mimeType: 'application/pdf', size: 4 })) as Answer & { data: any };
  const { fileId, uploadUrl, url, method, headers } = upload.data;
  const to = String(uploadUrl ?? url);
  await fetch(to.startsWith('http') ? to : app.origin + to, { method: method ?? 'PUT', headers: { 'content-type': 'application/pdf', ...headers }, body: '%PDF' });
  await li.user.call('POST', '/storage/upload/complete', { fileId });
  const id = await ask(sick, '2027-05-03', '2027-05-04');
  await li.user.create('hr_leave_document', { name: 'Medical note', leave_request: id, file: fileId });
  expect((await send(id)).ok).toBe(true);
  await wait(1000);
  expect((await manager.user.call('GET', `/data/hr_leave_request/${id}`)).ok, 'the manager reads the request').toBe(true);
  const opens = async (who: { token?: string }) => (await fetch(`${app.origin}/api/v1/storage/files/${fileId}/url`, { headers: { authorization: `Bearer ${(who as { token: string }).token}` }, redirect: 'manual' })).status;
  expect([await opens(li.user as never), await opens(hr.user as never), await opens(app.owner as never)]).toEqual([200, 200, 200]);
  expect([await opens(manager.user as never), await opens(finance.user as never)]).toEqual([403, 403]);
});
