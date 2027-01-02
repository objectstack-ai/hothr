// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { afterAll, beforeAll, expect, test } from 'vitest';
import { expectOk, startApp, type RunningApp } from '../kit/app';
import { people, type Person } from '../kit/people';

/** What `submit-interrupted.test.ts` shows for expenses, for leave: what reads Submitted has an open approval (docs/phases/04/design.md). */
let app: RunningApp;
let hr: Person;
let li: Person;
let mark: Person;
let worker: string;
let parental: string;
beforeAll(async () => {
  app = await startApp('test/postgres/not-asked.config.ts');
  [hr] = (await people(app, 1, 'hr_specialist')) as [Person];
  [li, mark] = (await people(app, 2, 'hr_employee')) as [Person, Person];
  expectOk(await app.owner.call('POST', '/auth/admin/set-user-manager', { userId: li.id, managerId: mark.id }), 'set the manager');
  await hr.user.create('hr_employee', { employee_number: 'I1', name: 'Li Wei', hire_date: '2025-01-06', user: li.id });
  worker = (await hr.user.create('hr_employee', { employee_number: 'I2', name: 'Sam Roe', hire_date: '2025-01-06', manager: mark.id })).id;
  parental = (await hr.user.create('hr_leave_type', { name: 'Parental Leave', uses_balance: false, count_by: 'calendar' })).id;
});
afterAll(() => app?.stop());

const statusOf = async (id: string) => (await app.database.query<{ status: string }>(`select status from hr_leave_request where id = '${id}'`))[0]!.status;
const open = (id: string) => app.database.query<{ id: string }>(`select id from sys_approval_request where record_id = '${id}' and status = 'pending'`);

test('the server stops while leave is sent: it is a draft again, who sent it is told, and it can be sent again', async () => {
  const dates = { leave_type: parental, start_date: '2027-08-02', end_date: '2027-08-06' };
  const requests = [[li, (await li.user.create('hr_leave_request', dates)).id], [hr, (await hr.user.create('hr_leave_request', { ...dates, employee: worker })).id]] as const;
  const send = (who: Person, id: string) => who.user.call('PATCH', `/data/hr_leave_request/${id}`, { status: 'submitted' });
  const letGo = await app.database.hold('lock table sys_approval_request in share mode');
  const calls = requests.map(([who, id]) => send(who, id).catch(() => undefined));
  await app.database.waiting(2);
  await app.kill();
  await Promise.all(calls);
  await app.database.query("select pg_terminate_backend(pid) from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'");
  await letGo();
  for (const [, id] of requests) expect([await statusOf(id), (await open(id)).length], 'sent, and nobody is asked').toEqual(['submitted', 0]);

  await app.restart();
  for (const [who, id] of requests) {
    await expect.poll(() => statusOf(id), { timeout: 60_000 }).toBe('draft');
    // Of a worker, it is HR who sent it.
    const told = async () => (await app.database.query<{ title: string }>(`select title from sys_inbox_message where user_id = '${who.id}' and action_url like '%${id}%'`)).map((notice) => notice.title);
    await expect.poll(told, { timeout: 20_000 }).toEqual([expect.stringMatching(/^The leave request of (Li Wei|Sam Roe) is a draft again$/)]);
    expectOk(await send(who, id), 'send again');
    await expect.poll(async () => (await open(id)).length, { timeout: 20_000 }).toBe(1);
  }
  // What waits for its approver stays: several more looks have passed.
  await new Promise((done) => setTimeout(done, 4_000));
  for (const [, id] of requests) expect([await statusOf(id), (await open(id)).length]).toEqual(['submitted', 1]);
});
