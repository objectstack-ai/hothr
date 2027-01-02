// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import { afterAll, beforeAll, expect, test } from 'vitest';
import { expectOk, startApp, type RunningApp } from '../kit/app';
import { people, type Person } from '../kit/people';

/** The nightly check (#42), started by the server's own clock, and somebody in HR who empties Account at the same moment. */
let app: RunningApp;
let hr: Person;
let boss: Person;
beforeAll(async () => {
  app = await startApp('test/postgres/nightly.config.ts');
  [hr] = (await people(app, 1, 'hr_specialist')) as [Person];
  [boss] = (await people(app, 1, 'hr_employee')) as [Person];
});
afterAll(() => app?.stop());

let made = 0;
const linked = async () => {
  const [person] = (await people(app, 1, 'hr_employee')) as [Person];
  const number = `N${++made}`;
  const { id } = await hr.user.create('hr_employee', { employee_number: number, name: number, hire_date: '2026-01-05', user: person.id });
  return { person, id };
};
/** Written beside the app, as if the flow that follows a user had failed. */
const quietly = (user: string, manager: string) => app.database.query(`update sys_user set manager_id = '${manager}' where id = '${user}'`);
const stored = async (id: string) => (await app.database.query<Record<string, string | null>>(`select "user", owner_id, manager from hr_employee where id = '${id}'`))[0]!;

test('a wrong copy is corrected without anybody doing anything', async () => {
  const { person, id } = await linked();
  expect((await stored(id)).manager).toBeNull();
  await quietly(person.id, boss.id);
  await expect.poll(async () => (await stored(id)).manager, { timeout: 30_000 }).toBe(boss.id);
  expect(await stored(id)).toEqual({ user: person.id, owner_id: person.id, manager: boss.id });
});

test('Account is emptied while the check is about to write: it stays empty, and nothing stays theirs', async () => {
  for (const first of ['HR', 'the check']) {
    const { person, id } = await linked();
    const letGo = await app.database.hold(`select id from hr_employee where id = '${id}' for update`);
    const empty = () => hr.user.call('PATCH', `/data/hr_employee/${id}`, { user: null });
    let answer: ReturnType<typeof empty>;
    try {
      if (first === 'HR') {
        answer = empty();
        await app.database.waiting(1);
        await quietly(person.id, boss.id);
      } else {
        await quietly(person.id, boss.id);
        await app.database.waiting(1);
        answer = empty();
      }
      await app.database.waiting(2);
    } finally {
      await letGo();
    }
    expectOk(await answer, first);
    await new Promise((done) => setTimeout(done, 2500)); // two more runs
    expect(await stored(id), `${first} first`).toMatchObject({ user: null, owner_id: null });
    expect(expectOk(await person.user.call('GET', '/data/hr_employee'), 'read').data.records, `${first} first`).toEqual([]);
  }
});
