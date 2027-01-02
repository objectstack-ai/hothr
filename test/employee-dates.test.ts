// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { VerifyStack } from '@objectstack/verify';
import { dateFlows } from '../src/base/flows';
import { hothrStack, signUpPerson, systemUpdate, type Person } from './helpers/verify-stack';

/**
 * ═══ The dates of joining and leaving, rule by rule (docs/phases/06/design.md) ═══
 *
 * The clock is the test's, and only goes forward: a notice that was sent is remembered by
 * its time. Each test has employees of its own and reads the notices that name them.
 * The worked example is in `./employee-dates-example.test.ts`, who reads what in
 * `./employee-dates-rights.test.ts`.
 */
type Rec = Record<string, any>;
const EMPLOYEE = '/data/hr_employee';
const SETTING = '/data/hr_setting';
const DAY = 86_400_000;
const NIGHTLY = dateFlows.filter((f) => f.type === 'schedule').map((f) => f.name);

let verify: VerifyStack;
let organization: string;
let setting: string;
const who: Record<string, Person> = {};
let today = '2027-03-10';
let n = 0;
const plus = (days: number, from = today): string => new Date(Date.parse(from) + days * DAY).toISOString().slice(0, 10);
const long = (day: string): string => new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(day));
const goTo = (day: string, time = '09:00'): void => { today = day; vi.setSystemTime(Date.parse(`${day}T${time}:00Z`)); };

const call = async (as: string, method: string, path: string, body?: Rec): Promise<{ status: number; body: Rec }> => {
  const res = await verify.apiAs(who[as]!.token, method, path, body);
  return { status: res.status, body: (await res.json().catch(() => ({}))) as Rec };
};
const ok = async (...args: Parameters<typeof call>): Promise<Rec> => {
  const { status, body } = await call(...args);
  expect(status, JSON.stringify([args, body])).toBeLessThan(300);
  return body;
};
const person = async (name: string, positions: string[] = ['hr_employee'], permissionSets: string[] = []): Promise<Person> => {
  who[name] = await signUpPerson(verify, `${name.toLowerCase()}@dates.test`, { name, positions, permissionSets });
  for (const session of await verify.rows('sys_session', { user_id: who[name]!.id })) await systemUpdate(verify, 'sys_session', { id: session.id, expires_at: '2040-01-01T00:00:00.000Z' });
  return who[name]!;
};
const employee = async (name: string, more: Rec = {}): Promise<string> => String((await ok('Hr', 'POST', EMPLOYEE, { employee_number: `D${++n}`, name, hire_date: '2024-03-01', ...more })).id);
const change = (id: string, doc: Rec) => ok('Hr', 'PATCH', `${EMPLOYEE}/${id}`, doc);
const set = (doc: Rec) => ok('Hr', 'PATCH', `${SETTING}/${setting}`, doc);
const day = (value: unknown): string | null => (value ? (value instanceof Date ? value.toISOString() : String(value)).slice(0, 10) : null);
const dates = async (id: string) => {
  const r = (await verify.rows('hr_employee', { id }))[0]!;
  return { status: r.status, planned: day(r.planned_last_day), last: day(r.last_day), keep: day(r.keep_data_until), reviewed: day(r.data_reviewed_on) };
};
/** Until this is over, a write of `object` fails when `hits` says so. */
const failing = async (object: string, event: string, hits: (input: Rec) => boolean, during: () => Promise<void>): Promise<number> => {
  let on = true;
  let times = 0;
  verify.kernel.getService<Rec>('objectql').registerHook(event, async (ctx: Rec) => { if (on && hits({ ...ctx.input, id: ctx.previous?.id })) { times += 1; throw new Error('Refused by the test'); } }, { object, priority: 1 });
  try { await during(); } finally { on = false; }
  return times;
};

const read = new Set<string>();
/** The notices about this employee that nobody has asked for yet, as `Name: title`. */
const told = async (about: string): Promise<string[]> => {
  const names = Object.fromEntries(Object.entries(who).map(([name, p]) => [p.id, name]));
  let fresh: Rec[] = [];
  for (let quiet = 0, before = -1, polls = 0; quiet < 3; polls += 1) {
    await new Promise((r) => setTimeout(r, 60));
    fresh = (await verify.rows('sys_inbox_message', {})).filter((m) => !read.has(String(m.id)) && String(m.title).includes(about));
    const waiting = (await verify.rows('sys_notification_delivery', {})).some((d) => ['pending', 'in_flight'].includes(String(d.status)) && Date.now() - Date.parse(String(d.created_at)) < DAY) && polls < 50;
    quiet = fresh.length === before && !waiting ? quiet + 1 : 0;
    before = fresh.length;
  }
  for (const m of fresh) read.add(String(m.id));
  return fresh.map((m) => `${names[String(m.user_id)] ?? m.user_id}: ${m.title}`).sort();
};
const night = async (on = today): Promise<void> => {
  goTo(on, '20:00');
  for (const name of NIGHTLY) {
    const run = await verify.flows.run(name, {}, { system: true });
    expect(run.success, JSON.stringify([name, run])).toBe(true);
  }
};
/** The platform's nightly cleaning takes notices older than 90 days, and with them its memory. */
const forget = async (olderThan: number): Promise<void> => {
  for (const old of await verify.rows('sys_notification', {})) if (Date.parse(String(old.created_at)) < olderThan) await verify.kernel.getService<Rec>('objectql').delete('sys_notification', { where: { id: old.id }, context: { isSystem: true } });
};
const body = async (title: string): Promise<string> => JSON.stringify((await verify.rows('sys_inbox_message', { title })).at(-1));

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: Date.parse('2027-03-10T09:00:00Z') });
  verify = await hothrStack();
  const token = await verify.signIn();
  const context = await verify.contextFor(token);
  organization = String(context.tenantId);
  who.Admin = { token, id: String(context.userId) };
  for (const session of await verify.rows('sys_session', {})) await systemUpdate(verify, 'sys_session', { id: session.id, expires_at: '2040-01-01T00:00:00.000Z' });
  await person('Hr', ['hr_employee', 'hr_specialist']);
  await person('Boss');
  setting = String((await ok('Hr', 'POST', SETTING, {})).id);
}, 180_000);
beforeEach(() => goTo(plus(1)));
afterAll(() => { vi.useRealTimers(); });

const ends = (who: string, what: 'contract' | 'probation', name: string, on: string) => `${who}: End of the ${what} of ${name}: ${long(on)}`;

describe.each([['contract', 'contract_end_date', 'contract_notice_days', 60], ['probation', 'probation_end_date', 'probation_notice_days', 30]] as const)('the notices before a %s ends', (what, field, days, usual) => {
  const both = (name: string, on: string) => [ends('Boss', what, name, on), ends('Hr', what, name, on)];

  it('the first and the second, each once, whatever the run finds on the days after', async () => {
    const name = `Once ${what}`;
    const on = plus(usual + 1);
    await employee(name, { manager: who.Boss!.id, [field]: on });
    await night();
    expect(await told(name), 'a day too early').toEqual([]);
    await night(plus(1));
    expect(await told(name), `${usual} days before`).toEqual(both(name, on));
    for (let i = 0; i < 3; i += 1) { await night(plus(1)); expect(await told(name), `day ${i + 1} after`).toEqual([]); }
    await night(plus(-8, on));
    expect(await told(name), '8 days before').toEqual([]);
    await night(plus(-7, on));
    expect(await told(name), '7 days before').toEqual(both(name, on));
    for (let i = 0; i < 3; i += 1) { await night(plus(1)); expect(await told(name), `day ${i + 1} after the second`).toEqual([]); }
  });

  it('another date is told again, and one that is entered late in the next run', async () => {
    const name = `Another ${what}`;
    const id = await employee(name, { manager: who.Boss!.id, [field]: plus(20) });
    await night();
    expect(await told(name)).toEqual(both(name, plus(20)));
    await change(id, { [field]: plus(21) });
    await night();
    expect(await told(name)).toEqual(both(name, plus(21)));
    await change(id, { [field]: plus(3) });
    await night();
    expect(await told(name), 'one notice, not the first and the second').toEqual(both(name, plus(3)));
    await change(id, { [field]: today });
    await night(plus(1));
    expect(await told(name), 'entered on the day itself').toEqual(both(name, plus(-1)));
    await change(id, { [field]: null });
    await night(plus(1));
    expect(await told(name)).toEqual([]);
  });

  it('a date that was entered late is told in the next run, however late, and once', async () => {
    const name = `Late ${what}`;
    const id = await employee(name, { manager: who.Boss!.id, [field]: plus(-400) });
    const late = plus(-400);
    await night();
    expect(await told(name)).toEqual(both(name, late));
    for (const days of [1, 58, 32]) {
      await night(plus(days));
      // The platform forgets a notice after 90 days.
      await forget(Date.now() - 90 * DAY);
      await night();
      expect(await told(name), `${days} days more`).toEqual([]);
    }
    await change(id, { [field]: plus(-3) });
    await night();
    expect(await told(name), 'another date').toEqual(both(name, plus(-3)));
  });

  it('the company sets the days; 0 leaves the second, and empty counts as the usual', async () => {
    await set({ [days]: 10 });
    const id = await employee(`Days ${what}`, { manager: who.Boss!.id, [field]: plus(11) });
    await night();
    expect(await told(`Days ${what}`)).toEqual([]);
    await change(id, { [field]: plus(10) });
    await night();
    expect(await told(`Days ${what}`)).toHaveLength(2);
    await set({ [days]: 0 });
    await change(id, { [field]: plus(8) });
    await night();
    expect(await told(`Days ${what}`)).toEqual([]);
    await change(id, { [field]: plus(7) });
    await night();
    expect(await told(`Days ${what}`)).toHaveLength(2);
    await set({ [days]: null });
    await change(id, { [field]: plus(usual) });
    await night();
    expect(await told(`Days ${what}`)).toHaveLength(2);
    await set({ [days]: usual });
  });

  it('none when the planned last day is not after the date, and the usual ones when it is', async () => {
    const names = [-1, 0, 1].map((later) => `Plan ${later} ${what}`);
    for (const [i, later] of [-1, 0, 1].entries()) await employee(names[i]!, { manager: who.Boss!.id, [field]: plus(20), planned_last_day: plus(20 + later) });
    await night();
    expect(await told(`Plan -1 ${what}`)).toEqual([]);
    expect(await told(`Plan 0 ${what}`)).toEqual([]);
    expect(await told(`Plan 1 ${what}`)).toEqual(both(`Plan 1 ${what}`, plus(20)));
  });

  it('not to a manager in finance, by position or by set, nor to one who is switched off; HR is told', async () => {
    const managers: [string, string[], string[]][] = [[`Finance${what}`, ['hr_employee', 'hr_finance_manager'], []], [`Accountant${what}`, ['hr_employee', 'hr_expense_accountant'], []], [`Set${what}`, ['hr_employee'], ['hr_finance_manager']], [`Off${what}`, ['hr_employee'], []]];
    for (const [name, positions, sets] of managers) {
      await person(name, positions, sets);
      await employee(`Under ${name}`, { manager: who[name]!.id, [field]: plus(20) });
    }
    await systemUpdate(verify, 'sys_user', { id: who[`Off${what}`]!.id, banned: true });
    await person(`Was${what}`);
    await verify.seed('sys_user_position', [{ user_id: who[`Was${what}`]!.id, position: 'hr_finance_manager', organization_id: organization, valid_until: `${plus(-1)}T00:00:00.000Z` }]);
    await employee(`Under Was${what}`, { manager: who[`Was${what}`]!.id, [field]: plus(20) });
    await employee(`Under none ${what}`, { [field]: plus(20) });
    await night();
    for (const [name] of managers) expect(await told(`Under ${name}`), name).toEqual([ends('Hr', what, `Under ${name}`, plus(20))]);
    expect(await told(`Under Was${what}`), 'whose finance position has ended').toEqual([ends('Hr', what, `Under Was${what}`, plus(20)), ends(`Was${what}`, what, `Under Was${what}`, plus(20))]);
    expect(await told(`Under none ${what}`)).toEqual([ends('Hr', what, `Under none ${what}`, plus(20))]);
  });

  it('nothing for somebody who has left', async () => {
    await employee(`Gone ${what}`, { manager: who.Boss!.id, [field]: plus(5), status: 'left', last_day: plus(-1) });
    await night();
    expect(await told(`of Gone ${what}`)).toEqual([]);
  });
});

describe('who is HR and who an administrator, at that moment', () => {
  it('HR by position or by set; neither when it has ended, has not begun, is of another company, or the account is switched off', async () => {
    const limits: Record<string, Rec> = {
      Ended: { valid_until: `${today}T12:00:00.000Z` }, Later: { valid_from: '2039-01-01T00:00:00.000Z' }, Abroad: { organization_id: 'org_of_another_company' }, Now: { valid_until: '2039-01-01T00:00:00.000Z' },
    };
    for (const [name, limit] of Object.entries(limits)) {
      for (const by of ['Position', 'Set']) {
        const { id: user_id } = await person(`${name}${by}`);
        const row = { user_id, organization_id: organization, ...limit };
        if (by === 'Set') await verify.seed('sys_user_permission_set', [{ ...row, permission_set: 'hr_specialist' }]);
        else await verify.seed('sys_user_position', [{ ...row, position: 'hr_specialist' }]);
      }
    }
    await person('OffHr', ['hr_employee', 'hr_specialist']);
    await systemUpdate(verify, 'sys_user', { id: who.OffHr!.id, banned: true });
    // Every notice that HR gets: an end, who depends on somebody, somebody has left, and data to review.
    await set({ keep_data_months: 1 });
    await person('Chief');
    const chief = await employee('Chief', { user: who.Chief!.id });
    await employee('Everybody', { manager: who.Chief!.id, contract_end_date: plus(20) });
    const old = await employee('Old', { status: 'left', last_day: plus(-90) });
    expect((await dates(old)).keep).toBeTruthy();
    goTo(today, '13:00');
    await change(chief, { planned_last_day: plus(-1) });
    const now = ['Hr', 'NowPosition', 'NowSet'];
    expect(await told('Chief leaves')).toEqual(now.map((name) => `${name}: Chief leaves: who takes over their people?`));
    await night();
    expect(await told('of Everybody')).toEqual(['Chief', ...now].map((name) => ends(name, 'contract', 'Everybody', plus(20))));
    expect(await told('Chief has left')).toEqual(now.map((name) => `${name}: Chief has left`));
    expect(await told('the data of Old')).toEqual(now.map((name) => `${name}: The time to keep the data of Old is over`));
    expect(await told('Chief leaves')).toEqual(['Admin: Chief leaves: who takes over their people?']);
    for (const name of ['NowPosition', 'NowSet']) {
      for (const object of ['sys_user_position', 'sys_user_permission_set']) for (const row of await verify.rows(object, { user_id: who[name]!.id })) await systemUpdate(verify, object, { id: row.id, valid_until: `${today}T00:00:00.000Z` });
    }
  }, 30_000);

  it('the administrators: not one whose rights have ended, nor one of the organization alone, who reads no employee record', async () => {
    await person('AdminEnded');
    await verify.seed('sys_user_permission_set', [{ user_id: who.AdminEnded!.id, permission_set: 'admin_full_access', valid_until: `${today}T12:00:00.000Z` }]);
    await person('AdminNow', [], ['admin_full_access']);
    await person('AdminAndHr', ['hr_employee', 'hr_specialist'], ['admin_full_access']);
    await person('Owner', []);
    const [member] = await verify.rows('sys_member', { user_id: who.Owner!.id });
    await systemUpdate(verify, 'sys_member', { id: member!.id, role: 'owner' });
    await verify.seed('sys_user_permission_set', [{ user_id: who.Owner!.id, permission_set: 'organization_admin', organization_id: organization }]);
    await person('Head');
    const head = await employee('Head', { user: who.Head!.id });
    await employee('Report of Head', { manager: who.Head!.id });
    await change(head, { planned_last_day: plus(7) });
    const title = 'Head leaves: who takes over their people?';
    expect(await told('Head leaves')).toEqual([`AdminAndHr: ${title}`, `Hr: ${title}`]);
    await night();
    expect(await told('Head leaves')).toEqual(['Admin', 'AdminAndHr', 'AdminNow'].map((name) => `${name}: ${title}`));
    for (const row of await verify.rows('sys_user_permission_set', { permission_set: 'admin_full_access' })) if ([who.AdminNow!.id, who.AdminAndHr!.id].includes(row.user_id)) await systemUpdate(verify, 'sys_user_permission_set', { id: row.id, valid_until: `${today}T00:00:00.000Z` });
    for (const row of await verify.rows('sys_user_position', { user_id: who.AdminAndHr!.id, position: 'hr_specialist' })) await systemUpdate(verify, 'sys_user_position', { id: row.id, valid_until: `${today}T00:00:00.000Z` });
  });
});

describe('who depends on somebody who leaves', () => {
  let lead: string;
  const title = (name: string) => `${name} leaves: who takes over their people?`;
  beforeAll(async () => {
    await person('Lead');
    lead = await employee('Lead', { user: who.Lead!.id });
    await employee('Reports One', { manager: who.Lead!.id });
    await employee('Reports Two', { manager: who.Lead!.id });
    await employee('Reports Left', { manager: who.Lead!.id, status: 'left', last_day: '2027-01-31' });
    await employee('Filed One', { expense_filer: who.Lead!.id });
    await employee('Filed Left', { expense_filer: who.Lead!.id, status: 'left', last_day: '2027-01-31' });
  });

  it('HR hears at each change who reports to them and for whom they file; the administrators seven days before, once for a day', async () => {
    await change(lead, { planned_last_day: plus(30) });
    expect(await told('Lead leaves')).toEqual([`Hr: ${title('Lead')}`]);
    const text = await body(title('Lead'));
    expect(text).toContain(`The planned last day is on the employee record. Report to them: Reports One, Reports Two. They file expenses for: Filed One.`);
    await change(lead, { job_title: 'Lead of all' });
    await change(lead, { planned_last_day: plus(30) });
    expect(await told('Lead leaves'), 'saved again with the same day').toEqual([]);
    await change(lead, { planned_last_day: plus(20) });
    expect(await told('Lead leaves')).toEqual([`Hr: ${title('Lead')}`]);
    const on = plus(20);
    await night(plus(-8, on));
    expect(await told('Lead leaves')).toEqual([]);
    for (const expected of [[`Admin: ${title('Lead')}`], [], [], []]) { await night(plus(1)); expect(await told('Lead leaves')).toEqual(expected); }
    await change(lead, { planned_last_day: plus(1, on) });
    expect(await told('Lead leaves')).toEqual([`Hr: ${title('Lead')}`]);
    await night();
    expect(await told('Lead leaves'), 'another day').toEqual([`Admin: ${title('Lead')}`]);
  });

  it('HR empties the day: they stay, and nobody hears any more', async () => {
    const before = await dates(lead);
    await change(lead, { planned_last_day: null });
    await night(plus(3, before.planned!));
    expect(await told('Lead leaves')).toEqual([]);
    expect(await dates(lead)).toEqual({ status: 'active', planned: null, last: null, keep: null, reviewed: null });
  });

  it('set to Left by hand, without a planned day: HR and the administrators both hear it then', async () => {
    await change(lead, { status: 'left', last_day: today });
    expect(await told('Lead leaves')).toEqual([`Admin: ${title('Lead')}`, `Hr: ${title('Lead')}`]);
    await night(plus(1));
    expect(await told('Lead')).toEqual([]);
  });

  it('set to Left by hand with a planned day: HR heard of it then, and the administrators hear it now', async () => {
    await person('Planned');
    const planned = await employee('Planned', { user: who.Planned!.id, planned_last_day: plus(30) });
    await employee('Report of Planned', { manager: who.Planned!.id });
    await told('Planned');
    await change(planned, { status: 'left', last_day: plus(-1) });
    expect(await told('Planned leaves')).toEqual([`Admin: ${title('Planned')}`]);
  });

  it('an administrator who is HR too reads it once', async () => {
    await person('Both', ['hr_employee', 'hr_specialist'], ['admin_full_access']);
    await person('Quits');
    const quits = await employee('Quits', { user: who.Quits!.id });
    await employee('Report of Quits', { manager: who.Quits!.id });
    await change(quits, { status: 'left', last_day: today });
    expect(await told('Quits leaves')).toEqual(['Admin', 'Both', 'Hr'].map((name) => `${name}: ${title('Quits')}`));
    for (const object of ['sys_user_position', 'sys_user_permission_set']) for (const row of await verify.rows(object, { user_id: who.Both!.id })) await systemUpdate(verify, object, { id: row.id, valid_until: `${today}T00:00:00.000Z` });
  });

  it('nobody depends on themselves, also who is their own manager', async () => {
    await person('Own');
    await systemUpdate(verify, 'sys_user', { id: who.Own!.id, manager_id: who.Own!.id });
    const own = await employee('Own', { user: who.Own!.id });
    expect((await verify.rows('hr_employee', { id: own }))[0]!.manager).toBe(who.Own!.id);
    await change(own, { planned_last_day: plus(3) });
    expect(await told('Own leaves')).toEqual([]);
  });

  it('a day that is moved away and back is told both times', async () => {
    await person('Back');
    const back = await employee('Back And Forth', { user: who.Back!.id, planned_last_day: plus(5) });
    await employee('Report of Back', { manager: who.Back!.id });
    await change(back, { planned_last_day: plus(7) });
    await change(back, { planned_last_day: plus(5) });
    await night();
    expect(await told('Back And Forth leaves')).toEqual([`Admin: ${title('Back And Forth')}`, `Hr: ${title('Back And Forth')}`, `Hr: ${title('Back And Forth')}`]);
    for (const days of [6, 5]) await change(back, { planned_last_day: plus(days) });
    await night();
    expect(await told('Back And Forth leaves')).toEqual([`Admin: ${title('Back And Forth')}`, `Hr: ${title('Back And Forth')}`, `Hr: ${title('Back And Forth')}`]);
  });

  it('without anybody, or without an account, there is no notice', async () => {
    await person('Alone');
    const alone = await employee('Alone', { user: who.Alone!.id });
    const noAccount = await employee('No Account');
    for (const id of [alone, noAccount]) await change(id, { planned_last_day: plus(2) });
    await night();
    for (const name of ['Alone', 'No Account']) expect(await told(name)).toEqual([]);
  });
});

describe('the day is over', () => {
  it('a day long ago makes somebody Left too, and HR hears it once', async () => {
    const id = await employee('Two Years', { planned_last_day: plus(-730) });
    expect((await dates(id)).status).toBe('active');
    const ago = plus(-730);
    await night();
    expect(await dates(id)).toMatchObject({ status: 'left', last: ago, planned: null });
    expect(await told('Two Years has')).toEqual(['Hr: Two Years has left']);
    await night(plus(1));
    expect(await told('Two Years has')).toEqual([]);
  });

  it('by the date of the company: in a zone ahead of UTC a day earlier, in one behind a day later', async () => {
    await verify.seed('sys_setting', [{ namespace: 'localization', key: 'timezone', scope: 'tenant', organization_id: organization, value: 'UTC' }]);
    const [row] = await verify.rows('sys_setting', { namespace: 'localization', key: 'timezone' });
    try {
      // At 20:00 UTC it is 10:00 on the next day in Kiritimati, and 09:00 of the same day in Pago Pago.
      await systemUpdate(verify, 'sys_setting', { id: row!.id, value: 'Pacific/Kiritimati' });
      const ahead = [await employee('Ahead 0', { planned_last_day: today }), await employee('Ahead 1', { planned_last_day: plus(1) })];
      await night();
      expect((await Promise.all(ahead.map(dates))).map((d) => [d.status, d.last])).toEqual([['left', today], ['active', null]]);
      // And at 08:00 UTC, when Pago Pago is a day behind.
      await systemUpdate(verify, 'sys_setting', { id: row!.id, value: 'Pacific/Pago_Pago' });
      goTo(plus(2), '08:00');
      const behind = [await employee('Behind 1', { planned_last_day: plus(-1) }), await employee('Behind 2', { planned_last_day: plus(-2) })];
      expect((await verify.flows.run('employee_leaving_nightly', {}, { system: true })).success).toBe(true);
      expect((await Promise.all(behind.map(dates))).map((d) => [d.status, d.last])).toEqual([['active', null], ['left', plus(-2)]]);
    } finally {
      await systemUpdate(verify, 'sys_setting', { id: row!.id, value: 'UTC' });
    }
  });

  it('one who cannot be set to Left keeps nobody else Active', async () => {
    const [bad, good] = [await employee('Bad', { planned_last_day: plus(-1) }), await employee('Good', { planned_last_day: plus(-1) })];
    expect(await failing('hr_employee', 'beforeUpdate', (input) => input.id === bad, () => night())).toBeGreaterThan(0);
    expect([(await dates(bad)).status, (await dates(good)).status]).toEqual(['active', 'left']);
    const stuck = 'Hr: Bad could not be set to Left';
    expect(await told('Bad')).toEqual([stuck]);
    for (let i = 0; i < 2; i += 1) { await failing('hr_employee', 'beforeUpdate', (input) => input.id === bad, () => night(plus(1))); expect(await told('Bad'), `night ${i + 2}`).toEqual([]); }
    await night(plus(1));
    expect(await dates(bad), 'once it can').toMatchObject({ status: 'left', last: plus(-4) });
    expect(await told('Bad has')).toEqual(['Hr: Bad has left']);
  });

  it('a day that HR empties or moves, or Left that they enter, while the run is under way: nobody hears that it failed', async () => {
    const [emptied, byHand, moved] = [await employee('Emptied Then', { planned_last_day: plus(-1) }), await employee('By Hand Then', { planned_last_day: plus(-1) }), await employee('Moved Then', { planned_last_day: plus(-1) })];
    const waiting = new Map<string, Rec>([[emptied, { planned_last_day: null }], [byHand, { status: 'left', last_day: plus(-3) }], [moved, { planned_last_day: plus(-2) }]]);
    const engine = verify.kernel.getService<Rec>('objectql');
    // The run has its list, and looks for who depends on them: now HR saves.
    engine.registerHook('afterFind', async (ctx: Rec) => {
      const id = [...waiting.keys()].find((one) => JSON.stringify(ctx.input).includes(one));
      if (!id) return;
      const doc = waiting.get(id)!;
      waiting.delete(id);
      await change(id, doc);
    }, { object: 'hr_employee', priority: 1 });
    await night();
    expect(waiting.size).toBe(0);
    expect([await dates(emptied), await dates(byHand), await dates(moved)]).toMatchObject([{ status: 'active', planned: null, last: null }, { status: 'left', last: plus(-3) }, { status: 'active', planned: plus(-2) }]);
    expect([...await told('Emptied Then'), ...await told('By Hand Then'), ...await told('Moved Then')]).toEqual([]);
  });

  it('a notice that cannot be sent keeps nobody Active', async () => {
    await person('Unsent');
    const id = await employee('Unsent', { user: who.Unsent!.id, planned_last_day: plus(-1) });
    await employee('Report of Unsent', { manager: who.Unsent!.id });
    await told('Unsent leaves');
    expect(await failing('sys_notification', 'beforeInsert', () => true, () => night())).toBeGreaterThan(0);
    expect(await told('Unsent')).toEqual([]);
    expect((await dates(id)).status).toBe('left');
    // As after a server that stopped between the two: HR hears in the next run, and once.
    await night(plus(1));
    expect(await told('Unsent has')).toEqual(['Hr: Unsent has left']);
    await night(plus(91));
    await forget(Date.now() - 90 * DAY);
    await night();
    expect(await told('Unsent has')).toEqual([]);
  });

  it('HR sets Left by hand: the last day is the one they enter, and the planned day is emptied', async () => {
    const id = await employee('By Hand', { planned_last_day: plus(20) });
    const { status, body: refusal } = await call('Hr', 'PATCH', `${EMPLOYEE}/${id}`, { status: 'left' });
    expect([status, JSON.stringify(refusal)]).toEqual([400, expect.stringMatching(/last_day|Last Day/)]);
    await change(id, { status: 'left', last_day: plus(-2) });
    expect(await dates(id)).toMatchObject({ status: 'left', last: plus(-2), planned: null });
    await change(id, { planned_last_day: plus(4) });
    expect((await dates(id)).planned, 'it is for who is Active').toBeNull();
  });

  it.each([['probation_end_date', 'Probation Ends On'], ['planned_last_day', 'Planned Last Day']])('%s is not before the first day', async (field, label) => {
    const answer = await call('Hr', 'POST', EMPLOYEE, { employee_number: 'E1', name: 'Early', hire_date: '2027-03-01', [field]: '2027-02-28' });
    expect([answer.status, JSON.stringify(answer.body)]).toEqual([400, expect.stringContaining(`${label} must be on or after Joined On.`)]);
    const id = await employee(`Same ${field}`, { hire_date: '2027-03-01', [field]: '2027-03-01' });
    expect((await call('Hr', 'PATCH', `${EMPLOYEE}/${id}`, { [field]: '2027-02-28' })).status).toBe(400);
  });
});

describe('how long data is kept', () => {
  it('filled at Left and not before the number is set; filled at night for who left earlier; a later number changes none', async () => {
    await set({ keep_data_months: null });
    const id = await employee('Before', { status: 'left', last_day: '2026-10-31' });
    await night();
    expect((await dates(id)).keep).toBeNull();
    await set({ keep_data_months: 24 });
    expect((await dates(id)).keep).toBeNull();
    await night(plus(1));
    expect((await dates(id)).keep).toBe('2028-10-31');
    await set({ keep_data_months: 12 });
    await night(plus(1));
    expect((await dates(id)).keep).toBe('2028-10-31');
    await change(id, { keep_data_until: null });
    expect((await dates(id)).keep, 'emptied by HR, until the night').toBeNull();
    await night(plus(1));
    expect((await dates(id)).keep, 'with the present number').toBe('2027-10-31');
  });

  it.each([[6, '2027-08-31', '2028-02-29'], [6, '2026-08-31', '2027-02-28'], [1, '2027-01-31', '2027-02-28'], [24, '2024-02-29', '2026-02-28'], [12, '2026-12-31', '2027-12-31'], [600, '2027-01-15', '2077-01-15']])('%i months after %s is %s', async (months, last_day, keep) => {
    await set({ keep_data_months: months });
    expect((await dates(await employee('Months', { hire_date: '2020-01-01', status: 'left', last_day }))).keep).toBe(keep);
  });

  it('HR chooses another day for one person, and it stays; a corrected last day moves only the one that was counted', async () => {
    await set({ keep_data_months: 12 });
    const [counted, chosen] = [await employee('Counted', { status: 'left', last_day: '2026-11-30' }), await employee('Chosen', { status: 'left', last_day: '2026-11-30' })];
    await change(chosen, { keep_data_until: '2035-01-01' });
    for (const id of [counted, chosen]) await change(id, { last_day: '2026-12-15' });
    expect([(await dates(counted)).keep, (await dates(chosen)).keep]).toEqual(['2027-12-15', '2035-01-01']);
    await night();
    expect((await dates(chosen)).keep).toBe('2035-01-01');
  });

  it('HR is told when it is over, once on three days in a row, and not when it was reviewed', async () => {
    const [open, done] = [await employee('Open', { status: 'left', last_day: '2026-01-31' }), await employee('Done', { status: 'left', last_day: '2026-01-31' })];
    await change(open, { keep_data_until: today });
    await change(done, { keep_data_until: plus(-1), data_reviewed_on: today });
    await night();
    expect(await told('the data of Open'), 'on the day itself').toEqual([]);
    for (const expected of [['Hr: The time to keep the data of Open is over'], [], []]) { await night(plus(1)); expect(await told('the data of Open')).toEqual(expected); }
    expect(await told('the data of Done')).toEqual([]);
    await night(plus(95));
    expect(await told('the data of Open'), 'the platform still remembers').toEqual([]);
    await forget(Date.now() - 90 * DAY);
    await night();
    expect(await told('the data of Open'), 'again after about three months').toEqual(['Hr: The time to keep the data of Open is over']);
    await change(open, { data_reviewed_on: today });
    await night(plus(95));
    expect(await told('the data of Open')).toEqual([]);
  });

  it('another Keep Data Until is told once it is over, and says nothing anew of who has left', async () => {
    await set({ keep_data_months: null });
    const [chosen, counted] = [await employee('Chosen Later', { planned_last_day: plus(-1) }), await employee('Counted Later', { planned_last_day: plus(-1) })];
    await night();
    for (const name of ['Chosen Later', 'Counted Later']) expect(await told(name)).toEqual([`Hr: ${name} has left`]);
    await change(chosen, { keep_data_until: plus(1) });
    await set({ keep_data_months: 24 });
    await night(plus(1));
    expect((await dates(counted)).keep).not.toBeNull();
    for (const name of ['Chosen Later', 'Counted Later']) expect(await told(name), `${name}, the night after`).toEqual([]);
    const over = ['Hr: The time to keep the data of Chosen Later is over'];
    await night(plus(1));
    expect(await told('Chosen Later')).toEqual(over);
    await change(chosen, { keep_data_until: plus(1) });
    await night(plus(2));
    expect(await told('Chosen Later'), 'another day, over too').toEqual(over);
    await night(plus(1));
    for (const name of ['Chosen Later', 'Counted Later']) expect(await told(name)).toEqual([]);
  });

  it('the three numbers: 8 to 90 days or 0, and 1 to 600 months', async () => {
    for (const field of ['contract_notice_days', 'probation_notice_days']) {
      for (const value of [-1, 1, 7, 91]) expect((await call('Hr', 'PATCH', `${SETTING}/${setting}`, { [field]: value })).status, `${field} ${value}`).toBe(400);
      for (const value of [0, 8, 90]) await set({ [field]: value });
    }
    for (const value of [0, -1, 601]) expect((await call('Hr', 'PATCH', `${SETTING}/${setting}`, { keep_data_months: value })).status, String(value)).toBe(400);
    await set({ contract_notice_days: 60, probation_notice_days: 30, keep_data_months: 600 });
  });
});

describe('coming back', () => {
  it('empties the dates, and makes the private details again where HR had deleted them', async () => {
    await set({ keep_data_months: 12 });
    const [deleted, kept] = [await employee('Back One', { status: 'left', last_day: '2026-12-31' }), await employee('Back Two', { status: 'left', last_day: '2026-12-31' })];
    const details = async (id: string) => verify.rows('hr_employee_private', { employee: id });
    await ok('Hr', 'PATCH', `/data/hr_employee_private/${(await details(kept))[0]!.id}`, { home_address: '12 Sample Street' });
    await ok('Hr', 'PATCH', `/data/hr_employee_private/${(await details(deleted))[0]!.id}`, { home_address: 'Gone Street' });
    await ok('Hr', 'DELETE', `/data/hr_employee_private/${(await details(deleted))[0]!.id}`);
    expect(await details(deleted)).toEqual([]);
    for (const id of [deleted, kept]) {
      await change(id, { data_reviewed_on: today });
      await change(id, { status: 'active' });
      expect(await dates(id)).toEqual({ status: 'active', planned: null, last: null, keep: null, reviewed: null });
    }
    expect((await details(deleted)).map((r) => r.home_address ?? null), 'made again, empty').toEqual([null]);
    expect((await details(kept)).map((r) => r.home_address)).toEqual(['12 Sample Street']);
  });
});

it('the notices speak the language of their reader', () => {
  const sent = ['hr_contract_ends', 'hr_probation_ends', 'hr_employee_left', 'hr_employee_not_left', 'hr_employee_dependents', 'hr_employee_data_review'];
  for (const name of sent) {
    const rows = verify.metadata.items<Rec>('email_template').filter((t) => t.name === name);
    expect(rows.map((t) => t.locale).sort(), name).toEqual(['en-US', 'es-ES', 'ja-JP', 'zh-CN']);
    for (const t of rows) expect(`${t.subject} ${t.bodyText}`, `${name} ${t.locale}`).toMatch(/\{\{employee\}\}/);
  }
});

it('no stored notice about a leaving, or about data to review, holds a day', async () => {
  const about = /hr_employee_(left|not_left|dependents|data_review)/;
  const rows = [...(await verify.rows('sys_notification', {})), ...(await verify.rows('sys_notification_delivery', {}))].filter((r) => about.test(JSON.stringify(r)));
  expect(rows.length).toBeGreaterThan(10);
  for (const row of rows) {
    // When the platform wrote the row is not what it says.
    const said = JSON.stringify(Object.fromEntries(Object.entries(row).filter(([name]) => !/_at$/.test(name))));
    expect(said).not.toMatch(/\d{4}-\d{2}-\d{2}|(January|February|March|April|May|June|July|August|September|October|November|December) \d/);
  }
});
