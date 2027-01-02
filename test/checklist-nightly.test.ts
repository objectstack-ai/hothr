// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DAY, P, at, change, company, date, employee, engine, failing, list, mark, night, ok, owners, person, plus, prepare, press, settle, start, tasks, told, verify, type Rec,
} from './helpers/checklist';
import { systemUpdate } from './helpers/verify-stack';

/**
 * ═══ What fails is made good by the nightly run, and told once (docs/phases/06/design.md) ═══
 *
 * The platform keeps in mind for 90 days which notice was sent, and `forget` is its cleaning.
 */
beforeAll(async () => { await company(); await person('boss'); await person('peer'); }, 180_000);
beforeEach(() => at(plus(1)));
afterAll(() => { vi.useRealTimers(); });

const forget = async (): Promise<void> => {
  for (const old of await verify.rows('sys_notification', {})) if (Date.parse(String(old.created_at)) < Date.now() - 90 * DAY) await engine().delete('sys_notification', { where: { id: old.id }, context: { isSystem: true } });
};
const leaving = async (name: string, more: Rec = {}): Promise<string> => {
  await employee(name, { manager: P.boss!.id, planned_last_day: plus(40), ...more });
  const id = await prepare(name, 'leaving');
  await told(name);
  return id;
};
const follows = (_: Rec, previous: Rec) => 'event_key' in previous;
/** Three more nights, and one after the platform has forgotten. */
const quiet = async (name: string): Promise<void> => {
  for (let i = 0; i < 3; i += 1) { await night(plus(1)); expect(await told(name), `night ${i + 1} after`).toEqual([]); }
};

describe('a run that failed', () => {
  it.each([
    ['moved', (name: string) => change(name, { planned_last_day: plus(50) }), 'Your tasks for %s have new days', 'under_way'],
    ['emptied', (name: string) => change(name, { planned_last_day: null }), 'Your open tasks for %s are no longer needed', 'cancelled'],
  ] as const)('the day was %s: the list follows at night, and everybody is told once', async (how, doing, words, status) => {
    const name = `Lost ${how}`;
    const id = await leaving(name);
    await start(id);
    await told(name);
    const before = (await list(id)).day;
    expect(await failing('hr_checklist', 'beforeUpdate', follows, async () => { await doing(name); await settle(); })).toBeGreaterThan(0);
    expect(await told(name)).toEqual([]);
    expect(await list(id)).toMatchObject({ day: before, status: 'under_way' });
    await night();
    // Who changed the record is not known then: Dana hears of it too.
    expect(await told(name)).toEqual([`boss: ${words.replace('%s', name)}`, `dana: ${words.replace('%s', name)}`]);
    expect((await list(id)).status).toBe(status);
    await quiet(name);
  });

  it('a notice that was lost goes out in the next night, and only to those who were to be told', async () => {
    const id = await leaving('Unsent');
    const lost = (during: () => Promise<unknown>) => failing('sys_notification', 'beforeInsert', () => true, async () => { await during(); await settle(); });
    expect(await lost(() => start(id))).toBeGreaterThan(0);
    expect(await told('Unsent')).toEqual([]);
    await night(plus(1));
    expect(await told('Unsent')).toEqual(['boss: You have tasks for Unsent']);
    const task = (await tasks(id)).find((t) => t.assigned_to === P.boss!.id)!;
    expect(await lost(() => ok('dana', 'PATCH', `/data/hr_checklist_task/${task.id}`, { assigned_to: P.peer!.id }))).toBeGreaterThan(0);
    await night(plus(1));
    expect(await told('Unsent')).toEqual(['peer: You have a new task for Unsent']);
    expect(await lost(() => press('dana', id, 'cancelled'))).toBeGreaterThan(0);
    await night(plus(1));
    expect(await told('Unsent')).toEqual(['boss: Your open tasks for Unsent are no longer needed', 'peer: Your open tasks for Unsent are no longer needed']);
    await quiet('Unsent');
    await night(plus(91));
    await forget();
    await night();
    expect((await told('Unsent')).filter((t) => t.includes('tasks')), 'the platform has forgotten it').toEqual([]);
  });

  it('a task that is given after the days moved: the notice that was lost does not tell that person of days that they have not known', async () => {
    const id = await leaving('Since');
    await start(id);
    await told('Since');
    expect(await failing('sys_notification', 'beforeInsert', () => true, async () => { await change('Since', { planned_last_day: plus(50) }); await settle(); })).toBeGreaterThan(0);
    at(plus(0), '12:00');
    await ok('dana', 'POST', '/data/hr_checklist_task', { checklist: id, what: 'Since then', due_on: plus(70), assigned_to: P.peer!.id });
    expect(await told('Since')).toEqual(['peer: You have a new task for Since']);
    await night();
    expect(await told('Since')).toEqual(['boss: Your tasks for Since have new days']);
    await quiet('Since');
    await night(plus(91));
    await forget();
    await night();
    expect(await told('Since'), 'the platform has forgotten it').toEqual(expect.not.arrayContaining(['peer: You have a new task for Since']));
  });

  it('a run that stopped between the list and its notice: both parts once', async () => {
    const [first, second] = [await leaving('Half one'), await leaving('Half two')];
    for (const id of [first, second]) await start(id);
    await told('Half');
    // Both changes reach no list. Then one list cannot be written in the night either.
    await failing('hr_checklist', 'beforeUpdate', follows, async () => { await change('Half one', { planned_last_day: plus(60) }); await change('Half two', { planned_last_day: plus(60) }); await settle(); });
    expect(await failing('hr_checklist', 'beforeUpdate', (_, previous) => previous.id === first, () => night())).toBeGreaterThan(0);
    expect(await told('Half')).toEqual(['boss: Your tasks for Half two have new days', 'dana: Your tasks for Half two have new days']);
    await night(plus(1));
    expect(await told('Half')).toEqual(['boss: Your tasks for Half one have new days', 'dana: Your tasks for Half one have new days']);
    await quiet('Half');
  });

  it('the account of somebody who joins did not reach the list: their task passes at night', async () => {
    await employee('Later', { manager: P.boss!.id, hire_date: plus(5) });
    const id = await prepare('Later', 'joining');
    await start(id);
    await person('later');
    await told('Later');
    await failing('hr_checklist', 'beforeUpdate', follows, async () => { await change('Later', { user: P.later!.id }); await settle(); });
    expect(await owners(id)).not.toContain('later');
    await told('Later');
    await night();
    expect((await owners(id)).filter((o) => o === 'later')).toHaveLength(1);
    expect(await told('new task for Later')).toEqual(['later: You have a new task for Later']);
  });

  it('a list that is being prepared is left alone, and Start corrects it; one that fits is not touched by what was done', async () => {
    const id = await leaving('Hushed');
    const [first] = await tasks(id);
    const before45 = date((await list(id)).day);
    await failing('hr_checklist', 'beforeUpdate', follows, async () => { await change('Hushed', { planned_last_day: plus(45) }); await settle(); });
    await night();
    expect(date((await list(id)).day)).toBe(before45);
    await start(id);
    expect(date((await list(id)).day)).toBe(plus(45));
    expect(date((await tasks(id))[0]!.due_on)).toBe(plus(5, date(first!.due_on)!));
    expect(await told('Hushed')).toEqual(['boss: You have tasks for Hushed']);
    const trail = async () => (await verify.rows('sys_activity', { record_id: id })).length + (await verify.rows('sys_audit_log', { record_id: id })).length;
    const before = await trail();
    await night(plus(1));
    await settle();
    expect(await trail(), 'no line in its history').toBe(before);
  });
});

it('the day was emptied and the list does not know it yet: Start says so, and the night leaves it to HR', async () => {
  const id = await leaving('Emptied');
  await failing('hr_checklist', 'beforeUpdate', follows, async () => { await change('Emptied', { planned_last_day: null }); await settle(); });
  expect(await press('dana', id, 'under_way')).toMatch(/^409 There is no last day yet/);
  await night();
  expect((await list(id)).status).toBe('preparing');
  expect(await press('dana', id, 'cancelled')).toBe('200');
  expect(await told('Emptied')).toEqual([]);
});

describe('somebody with tasks leaves', () => {
  it('HR hears how many, once: those of lists that were started, on whosever list', async () => {
    await person('goer');
    await person('former_hr');
    await verify.seed('sys_user_position', [{ user_id: P.former_hr!.id, position: 'hr_specialist', valid_until: '2026-01-01T00:00:00.000Z' }]);
    await person('later_hr');
    await verify.seed('sys_user_position', [{ user_id: P.later_hr!.id, position: 'hr_specialist', valid_from: '2035-01-01T00:00:00.000Z' }]);
    await person('set_hr', ['hr_employee'], ['hr_specialist']);
    await employee('Goer', { user: P.goer!.id, hire_date: '2024-03-01' });
    const [begun, prepared] = [await leaving('Of Goer', { manager: P.goer!.id }), await leaving('Also Goer', { manager: P.goer!.id })];
    await start(begun);
    await told();
    const words = 'Goer left and still has open tasks';
    const lost = await failing('sys_notification', 'beforeInsert', () => true, async () => { await change('Goer', { status: 'left', last_day: plus(-1) }); await settle(); });
    expect(lost).toBeGreaterThan(0);
    await night();
    expect(await told('Goer left and')).toEqual([`dana: ${words}`, `set_hr: ${words}`]);
    const body = JSON.stringify(await verify.rows('sys_inbox_message', { title: words }));
    expect(body).toContain('Open tasks: 2.');
    expect((await list(prepared)).status).toBe('preparing');
    await quiet('Goer left and');
    await night(plus(91));
    await forget();
    await night();
    expect(await told('Goer left and')).toEqual([]);
  });

  it('at once, and nobody when nothing is open', async () => {
    for (const name of ['idle', 'busy']) { await person(name); await employee(name, { user: P[name]!.id, hire_date: '2024-03-01' }); }
    const id = await leaving('Of both', { manager: P.busy!.id });
    await start(id);
    for (const t of await tasks(id)) if (t.assigned_to === P.busy!.id) { await ok('dana', 'PATCH', `/data/hr_checklist_task/${t.id}`, { assigned_to: P.idle!.id }); await mark('idle', t.id, 'done'); }
    await ok('dana', 'POST', '/data/hr_checklist_task', { checklist: id, what: 'One', due_on: plus(3), assigned_to: P.busy!.id });
    for (const name of ['idle', 'busy']) await change(name, { status: 'left', last_day: plus(-1) });
    expect((await told('still has open tasks')).filter((t) => !t.startsWith('set_hr'))).toEqual(['dana: busy left and still has open tasks']);
    // Back, and gone again: another leaving, and another notice.
    await change('busy', { status: 'active', last_day: null });
    await change('busy', { status: 'left', last_day: plus(0) });
    expect((await told('still has open tasks')).filter((t) => !t.startsWith('set_hr'))).toEqual(['dana: busy left and still has open tasks']);
  });
});

it('a reminder: somebody whose account is off hears nothing, and the others do', async () => {
  const id = await leaving('Switched off', { planned_last_day: plus(2) });
  await start(id);
  await told();
  await systemUpdate(verify, 'sys_user', { id: P.boss!.id, banned: true });
  const due = date((await tasks(id)).find((t) => t.what === 'Return computer, keys and cards')!.due_on)!;
  await night(plus(-1, due));
  expect((await told('due tomorrow')).filter((t) => /^(boss|dana)/.test(t))).toEqual(['dana: You have tasks that are due tomorrow or late']);
  await systemUpdate(verify, 'sys_user', { id: P.boss!.id, banned: false });
});

it('a reminder: tomorrow is that of the company, also in a zone ahead of UTC', async () => {
  const id = await leaving('Zone', { planned_last_day: plus(60) });
  await start(id);
  const mine = async (due: string) => ok('dana', 'POST', '/data/hr_checklist_task', { checklist: id, what: `For ${due}`, due_on: due, assigned_to: P.peer!.id });
  const { tenantId } = await verify.contextFor(P.dana!.token);
  await verify.seed('sys_setting', [{ namespace: 'localization', key: 'timezone', scope: 'tenant', organization_id: tenantId, value: 'UTC' }]);
  const [row] = await verify.rows('sys_setting', { namespace: 'localization', key: 'timezone' });
  try {
    // At 20:00 UTC it is 10:00 on the next day in Kiritimati.
    await systemUpdate(verify, 'sys_setting', { id: row!.id, value: 'Pacific/Kiritimati' });
    await mine(plus(2));
    await told();
    await night(plus(0), ['checklist_reminders']);
    expect((await told('due tomorrow')).filter((t) => t.startsWith('peer'))).toEqual(['peer: You have tasks that are due tomorrow or late']);
  } finally {
    await systemUpdate(verify, 'sys_setting', { id: row!.id, value: 'UTC' });
  }
});

it('no flow failed but those that a test stopped', async () => {
  const failed = (await verify.rows('sys_automation_run', {})).filter((r) => r.status === 'failed' && String(r.flow_name).startsWith('checklist_') && !String(r.error).includes('Refused by the test'));
  expect(failed.map((r) => [r.flow_name, r.error])).toEqual([]);
});
