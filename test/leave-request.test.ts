// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { beforeAll, describe, expect, it } from 'vitest';
import { quiet, signUpPerson, systemUpdate, type Person } from './helpers/verify-stack';
import {
  admin, ask, asked, balanceOf, calendar, call, create, decide, E, endEarly, fromToday, grant, inbox, left, leaveCompany, P, patch, pending, reads, reassign, row, said, send, T, told, until, verify, type Who,
} from './helpers/leave';

/** What the worked example leaves out (`leave.test.ts`): who may change what, who reads what, and what happens when something changes around a leave. Eve is a second HR person. */
type Rec = Record<string, any>;
const REQUEST = 'hr_leave_request';
beforeAll(async () => {
  await leaveCompany(['eve', 'omar', 'hr_specialist'], ['uma', 'mark']);
  for (const who of [P.dana!, P.eve!]) await grant(who, { starts_on: '2027-01-01', granted: 10 });
}, 180_000);

/** Every leave takes a week of its own, so that none overlaps another. */
let week = 0;
const days = (length = 1) => {
  const at = (add: number) => new Date(Date.UTC(2027, 3, 5 + 7 * week + add)).toISOString().slice(0, 10);
  const dates = { start_date: at(0), end_date: at(length - 1) };
  week += 1;
  return dates;
};
const sick = (who: Who, more: Rec = {}) => ask(who, { leave_type: T.sick, ...days(), ...more });
const sent = async (who: Who, more: Rec = {}) => {
  const id = await sick(who, more);
  expect(await send(who, id)).toBe(200);
  return id;
};
const approved = async (who: Who, approver: Who, more: Rec = {}) => {
  const id = await sent(who, more);
  expect(await decide(approver, id)).toBe(200);
  return id;
};
const status = async (id: string) => (await row(REQUEST, id)).status;
const recall = async (who: Person, id: string) => {
  expect(said(await call(who, 'POST', `/approvals/requests/${(await pending(id)).id}/recall`, {}))).toBe(200);
  await until(async () => (await status(id)) === 'draft');
};
/** A write that no hook and no flow sees, as when a run was lost. */
const quietly = (object: string, doc: Rec) =>
  verify.kernel.getService<Rec>('objectql').update(object, doc, { where: { id: doc.id }, context: { isSystem: true, skipTriggers: true, skipAutomations: true } });
/** The nightly check, by hand: how many rows it wrote. */
const night = async (): Promise<number> => {
  const written = async () => (await Promise.all([REQUEST, 'hr_leave_document', 'hr_leave_balance'].map((object) => verify.rows(object, {})))).flat().map((record) => `${record.id} ${record.updated_at}`);
  const before = await written();
  await new Promise((done) => setTimeout(done, 5));
  const run = await verify.flows.run('leave_nightly', {}, { system: true });
  expect(run.success, JSON.stringify(run)).toBe(true);
  return (await written()).filter((record) => !before.includes(record)).length;
};

describe('the status', () => {
  const TABLE: Record<string, string[]> = { draft: ['submitted'], submitted: [], approved: ['cancelled'], rejected: ['draft'], cancelled: [] };
  const ALL = Object.keys(TABLE);

  it('every change that the table does not name is refused, whoever writes it', async () => {
    const make: Record<string, (who: Person, approver: Person) => Promise<string>> = {
      draft: (who) => sick(who),
      submitted: (who) => sent(who),
      approved: (who, approver) => approved(who, approver),
      rejected: async (who, approver) => {
        const id = await sent(who);
        expect(await decide(approver, id, 'reject')).toBe(200);
        return id;
      },
      cancelled: async (who, approver) => {
        const id = await approved(who, approver);
        expect(await patch(who, REQUEST, id, { status: 'cancelled' })).toBe(200);
        return id;
      },
    };
    for (const from of ALL) {
      const [li, dana] = [await make[from]!(P.li!, P.mark!), await make[from]!(P.dana!, P.omar!)];
      for (const [who, id] of [['li', li], ['dana', li], ['dana', dana], ['admin', li]] as const) {
        for (const to of ALL.filter((name) => name !== from && !TABLE[from]!.includes(name))) {
          const answer = await patch(who === 'admin' ? admin : P[who]!, REQUEST, id, { status: to });
          expect(await status(id), `${who}: ${from} > ${to}: ${answer}`).toBe(from);
          expect(answer, `${who}: ${from} > ${to}`).not.toBe(200);
        }
      }
    }
  }, 120_000);

  it('what was sent is not edited, by nobody, and only a draft is deleted', async () => {
    const id = await approved(P.li!, P.mark!);
    for (const who of [P.li!, P.dana!, admin]) {
      for (const change of [{ end_date: '2028-01-03' }, { starts_midday: true }, { reason: 'Another' }, { leave_type: T.parental }]) expect(await patch(who, REQUEST, id, change), JSON.stringify(change)).not.toBe(200);
      expect(said(await call(who, 'DELETE', `/data/${REQUEST}/${id}`))).not.toBe(200);
    }
    expect(said(await call(P.li!, 'DELETE', `/data/${REQUEST}/${await sick(P.li!)}`))).toBe(200);
  });

  it('an assistant prepares a request, and leaves sending and cancelling to the person', async () => {
    // As the platform says it of an assistant that was signed in through the browser (`expense-assistant-submit.test.ts` signs one in).
    const context = { ...(await verify.contextFor(P.li!.token)), principalKind: 'agent' };
    const as = (id: string, doc: Rec) => verify.kernel.getService<Rec>('objectql').update(REQUEST, { id, ...doc }, { where: { id }, context });
    const [draft, leave] = [await sick(P.li!), await approved(P.li!, P.mark!)];
    await as(draft, { reason: 'Prepared' });
    expect((await row(REQUEST, draft)).reason).toBe('Prepared');
    await expect(as(draft, { status: 'submitted' })).rejects.toThrow(/An assistant does not send leave/);
    await expect(as(leave, { status: 'cancelled' })).rejects.toThrow(/An assistant does not cancel leave/);
    expect([await status(draft), await status(leave)]).toEqual(['draft', 'approved']);
  });

  it('a leave that has started: HR, but not for their own, and an administrator', async () => {
    const started = { leave_type: T.parental, start_date: fromToday(-1), end_date: fromToday(5) };
    const [mark, dana] = [await approved(P.mark!, P.omar!, started), await approved(P.dana!, P.omar!, started)];
    expect(await patch(P.mark!, REQUEST, mark, { status: 'cancelled' })).toMatch(/^403 This leave has started. HR/);
    expect(await endEarly(P.mark!, mark, fromToday(1))).toMatch(/^403/);
    expect(await endEarly(P.dana!, mark, fromToday(1))).toBe(200);
    expect((await row(REQUEST, mark)).days).toBe(3);
    expect(await patch(P.dana!, REQUEST, mark, { status: 'cancelled' })).toBe(200);
    expect(await patch(P.dana!, REQUEST, dana, { status: 'cancelled' })).toMatch(/^403 This leave has started, and it is your own/);
    expect(await endEarly(P.dana!, dana, fromToday(1))).toMatch(/^403 Another HR person/);
    expect(await endEarly(admin, dana, fromToday(1))).toBe(200);
    expect(await patch(admin, REQUEST, dana, { status: 'cancelled' })).toBe(200);
  });

  it('the day a leave starts is that of the company, not of UTC: the evening before, and the morning of the first day', async () => {
    const { tenantId } = await verify.contextFor(admin);
    await verify.seed('sys_setting', [{ namespace: 'localization', key: 'timezone', scope: 'tenant', organization_id: tenantId, value: 'UTC' }]);
    const [setting] = await verify.rows('sys_setting', { namespace: 'localization', key: 'timezone' });
    try {
      // At every hour one of the two has another day than UTC.
      for (const zone of ['Pacific/Pago_Pago', 'Pacific/Kiritimati']) {
        const today = new Intl.DateTimeFormat('en-CA', { timeZone: zone }).format(new Date());
        const tomorrow = new Date(Date.parse(today) + 86_400_000).toISOString().slice(0, 10);
        const starts = async (day: string) => approved(P.uma!, P.mark!, { leave_type: T.parental, start_date: day, end_date: day });
        const [morning, evening] = [await starts(today), await starts(tomorrow)];
        await systemUpdate(verify, 'sys_setting', { id: setting!.id, value: zone });
        expect(await patch(P.uma!, REQUEST, morning, { status: 'cancelled' }), `${zone}: the morning of the first day`).toMatch(/^403 This leave has started/);
        expect(await patch(P.uma!, REQUEST, evening, { status: 'cancelled' }), `${zone}: the evening before`).toBe(200);
        await systemUpdate(verify, 'sys_setting', { id: setting!.id, value: 'UTC' });
        expect(await patch(P.dana!, REQUEST, morning, { status: 'cancelled' })).toBe(200);
      }
    } finally {
      await systemUpdate(verify, 'sys_setting', { id: setting!.id, value: 'UTC' });
    }
  });

  it('the days stand once it is sent, whatever a person writes on it', async () => {
    const [li, dana] = [await approved(P.li!, P.mark!, days(2)), await approved(P.dana!, P.omar!, days(2))];
    for (const id of [li, dana]) {
      const { start_date, end_date } = await row(REQUEST, id);
      const [first, last] = [String(start_date).slice(0, 10), String(end_date).slice(0, 10)];
      // A holiday that is entered later: counting again would show.
      const holiday = await create(admin, 'sys_work_calendar_exception', { calendar, date: first, kind: 'off' });
      for (const who of [P.li!, P.dana!, admin]) {
        for (const doc of [{ end_date: last }, { end_date: `${last}T00:00:00+14:00` }, { end_date: `${last}T00:00:00-12:00` }, { start_date: `${first}T00:00:00+14:00`, end_date: last }, { end_date: last, ends_midday: false }]) {
          await patch(who, REQUEST, id, doc);
          const now = await row(REQUEST, id);
          expect([now.days, String(now.start_date).slice(0, 10), String(now.end_date).slice(0, 10)], JSON.stringify(doc)).toEqual([2, first, last]);
        }
      }
      if (id === li) {
        expect(await endEarly(P.dana!, id, last), 'HR counts it again').toBe(200);
        expect((await row(REQUEST, id)).days).toBe(1);
        await told('li', id, 'The days of the leave of li changed');
      }
      expect(said(await call(admin, 'DELETE', `/data/sys_work_calendar_exception/${holiday}`))).toBe(200);
    }
    const { start_date } = days();
    const draft = await sick(P.li!, { start_date: `${start_date}T00:00:00+14:00`, end_date: ` ${start_date}T00:00:00+14:00` });
    expect((await row(REQUEST, draft)).days, 'a draft is counted by its dates').toBe(1);
  });

  it('a request starts as a draft', async () => {
    for (const to of ['submitted', 'approved', 'cancelled']) {
      for (const [who, whose] of [[P.li!, {}], [P.dana!, { employee: E.li }]] as const) expect(said(await call(who, 'POST', `/data/${REQUEST}`, { ...whose, leave_type: T.sick, ...days(), status: to })), to).toMatch(/^409 A request starts as a draft/);
    }
    const draft = await sick(P.li!);
    expect(await patch(P.dana!, REQUEST, draft, { employee: null })).toMatch(/^409 The employee of a request never changes/);
    expect((await row(REQUEST, draft)).employee).toBe(E.li);
  });

  it('a weekend is no leave, and a morning and an afternoon of one day are two', async () => {
    const { start_date } = days();
    const saturday = new Date(Date.parse(start_date) + 5 * 86_400_000).toISOString().slice(0, 10);
    expect(await send(P.li!, await sick(P.li!, { start_date: saturday, end_date: saturday }))).toMatch(/^409 There is no working day/);
    const day = { start_date, end_date: start_date };
    await sent(P.li!, { ...day, ends_midday: true });
    await sent(P.li!, { ...day, starts_midday: true });
    expect(await send(P.li!, await sick(P.li!, { ...day, starts_midday: true }))).toMatch(/^409 This overlaps/);
  });

  it('the approver goes with Back to Draft, and the manager is that of the moment it is sent', async () => {
    const id = await sent(P.li!);
    await until(async () => (await row(REQUEST, id)).approver === P.mark!.id);
    await recall(P.li!, id);
    expect((await row(REQUEST, id)).approver ?? null).toBeNull();
    const draft = await sick(P.dana!, { employee: E.sam });
    await quietly('hr_employee', { id: E.sam, manager: P.omar!.id });
    expect((await row(REQUEST, draft)).manager, 'no flow has run').toBe(P.mark!.id);
    expect(await send(P.dana!, draft)).toBe(200);
    expect((await row(REQUEST, draft)).manager).toBe(P.omar!.id);
    await systemUpdate(verify, 'hr_employee', { id: E.sam, manager: P.mark!.id });
  });

  it('End Early: never longer, not by half a day, and not before the first day', async () => {
    const id = await approved(P.li!, P.mark!, days(5));
    const { start_date, end_date } = await row(REQUEST, id);
    const on = (add: number) => new Date(Date.parse(String(start_date).slice(0, 10)) + add * 86_400_000).toISOString().slice(0, 10);
    expect(await endEarly(P.dana!, id, on(2), true)).toBe(200);
    expect((await row(REQUEST, id)).days).toBe(2.5);
    expect(await endEarly(P.dana!, id, on(2))).toMatch(/^409 End Early never/);
    expect(await endEarly(P.dana!, id, String(end_date).slice(0, 10))).toMatch(/^409 End Early never/);
    expect(await endEarly(P.dana!, id, on(-1))).toMatch(/^409 The new last day is before/);
    const half = await approved(P.li!, P.mark!, { ...days(2), starts_midday: true });
    const first = String((await row(REQUEST, half)).start_date).slice(0, 10);
    expect(await endEarly(P.dana!, half, first, true), 'nothing would be left').toMatch(/^409 No day of this leave/);
    expect((await row(REQUEST, half)).days).toBe(1.5);
    const calendarDays = await approved(P.li!, P.mark!, { leave_type: T.parental, ...days(4) });
    expect(await endEarly(P.dana!, calendarDays, String((await row(REQUEST, calendarDays)).start_date).slice(0, 10), true)).toBe(200);
    expect(await row(REQUEST, calendarDays), 'calendar days have no halves').toMatchObject({ days: 1, ends_midday: false });
  });
});

describe('the approval', () => {
  it('nobody decides their own or what they sent, however many HR people there are', async () => {
    // Omar has no manager: the HR people are asked, without whoever sent it. Dana is not their own approver either.
    const entered = await sick(P.dana!, { employee: E.omar });
    expect(await send(P.dana!, entered)).toBe(200);
    expect(await asked(entered), 'without the sender').toEqual(['eve']);
    await systemUpdate(verify, 'sys_user', { id: P.dana!.id, manager_id: null });
    const own = await sick(P.eve!, { employee: E.dana });
    expect(await send(P.eve!, own)).toBe(200);
    // Both HR people are left out, one as the person and one as the sender.
    expect((await pending(own)).pending_approvers, 'the administrators').toContain(String((await verify.contextFor(admin)).userId));
    expect(await asked(own)).toEqual([]);
    const hers = await sent(P.dana!);
    expect(await asked(hers), 'without the person').toEqual(['eve']);
    await systemUpdate(verify, 'sys_user', { id: P.dana!.id, manager_id: P.omar!.id });
  });

  it('a manager who sent it, and one whose account is switched off', async () => {
    await systemUpdate(verify, 'hr_employee', { id: E.sam, manager: P.dana!.id });
    const sam = await sick(P.dana!, { employee: E.sam });
    expect(await send(P.dana!, sam)).toBe(200);
    expect(await asked(sam), 'the manager of the sender').toEqual(['omar']);
    await systemUpdate(verify, 'hr_employee', { id: E.sam, manager: P.mark!.id });
    await systemUpdate(verify, 'sys_user', { id: P.mark!.id, banned: true });
    const li = await sent(P.li!);
    expect(await asked(li)).toEqual(['dana', 'eve']);
    await systemUpdate(verify, 'sys_user', { id: P.mark!.id, banned: false });
  });

  it('nobody decides a leave that became their own while it waited', async () => {
    let number = 0;
    const became = async (name: string, more: Rec, hand = false) => {
      const person = await signUpPerson(verify, `${name}@leave.test`, { name, positions: ['hr_employee', ...(more.manager ? [] : ['hr_specialist'])] });
      P[name] = person;
      const worker = await create(admin, 'hr_employee', { employee_number: `L-OWN-${++number}`, name, hire_date: '2025-01-06', ...(more.manager ? { manager: hand ? P.mark!.id : person.id } : {}) });
      const id = await sick(P.dana!, { employee: worker });
      expect(await send(P.dana!, id)).toBe(200);
      if (hand) expect(await reassign(id, person.id)).toBe(200);
      expect(await asked(id)).toContain(name);
      expect(await patch(P.eve!, 'hr_employee', worker, { user: person.id })).toBe(200);
      await until(async () => (await row(REQUEST, id)).owner_id === person.id);
      await decide(person, id);
      await until(async () => (await status(id)) !== 'submitted');
      expect(await status(id), name).toBe('draft');
      await told('dana', id, `The leave request of ${name} is a draft again`);
      return id;
    };
    await became('wes', { manager: true });
    await became('hana', {});
    const id = await became('ines', { manager: true }, true);
    // Sent again, it is known to be theirs.
    expect(await send(P.dana!, id)).toBe(200);
    expect(await asked(id)).not.toContain('ines');
    // Somebody else's approval counts as before.
    await systemUpdate(verify, 'sys_user_position', { id: (await verify.rows('sys_user_position', { user_id: P.hana!.id, position: 'hr_specialist' }))[0]!.id, position: 'hr_expense_accountant' });
  });

  it('handed to another person: they read the request, and Approver names them', async () => {
    const id = await sent(P.li!);
    expect(await reads(P.omar!, REQUEST, id)).toBe(404);
    expect(await reassign(id, P.omar!.id)).toBe(200);
    await until(async () => (await row(REQUEST, id)).approver === P.omar!.id);
    expect(await reads(P.omar!, REQUEST, id)).toBe(200);
    expect(await decide(P.omar!, id)).toBe(200);
  });

  it('the reason for a rejection is on the request, until it is sent again', async () => {
    const id = await sent(P.li!);
    expect(await decide(P.mark!, id, 'reject', 'Too many are away')).toBe(200);
    expect((await call(P.li!, 'GET', `/data/${REQUEST}/${id}`)).body.record).toMatchObject({ status: 'rejected', rejection_reason: 'Too many are away' });
    expect(await patch(P.li!, REQUEST, id, { rejection_reason: 'Mine' })).toBe(200);
    expect((await row(REQUEST, id)).rejection_reason, 'nobody writes it').toBe('Too many are away');
    expect(await patch(P.li!, REQUEST, id, { status: 'draft' })).toBe(200);
    expect(await send(P.li!, id)).toBe(200);
    expect((await row(REQUEST, id)).rejection_reason ?? null).toBeNull();
  });

  it('nobody is asked for five minutes: a person may set it back, and not before', async () => {
    const id = await sent(P.li!);
    expect(await patch(P.li!, REQUEST, id, { status: 'draft' })).not.toBe(200);
    // As if its approval had never opened.
    const approval = await pending(id);
    await quietly('sys_approval_request', { id: approval.id, status: 'recalled', record_id: 'none' });
    expect(await patch(P.li!, REQUEST, id, { status: 'draft' })).toMatch(/^409 This request was just sent/);
    await quiet(verify, REQUEST, id);
    expect(await patch(P.li!, REQUEST, id, { status: 'draft' })).toBe(200);
  });
});

describe('notices', () => {
  it('a leave that is ended early: one notice, also when only the last day moves', async () => {
    const title = 'The days of the leave of li changed';
    // Monday to Sunday, ended on Saturday, and then on Thursday.
    const id = await approved(P.li!, P.mark!, days(7));
    const on = async (add: number) => new Date(Date.parse(String((await row(REQUEST, id)).start_date).slice(0, 10)) + add * 86_400_000).toISOString().slice(0, 10);
    expect(await endEarly(P.dana!, id, await on(6)), 'counted again, and the same').toBe(200);
    for (const [add, count] of [[5, 1], [3, 2]] as const) {
      expect(await endEarly(P.dana!, id, await on(add))).toBe(200);
      for (const name of ['li', 'mark']) await until(async () => (await inbox(name, id)).filter((each) => each === title).length === count);
    }
    expect(await endEarly(P.dana!, id, await on(3)), 'nothing changes').toBe(200);
    await new Promise((done) => setTimeout(done, 500));
    expect((await inbox('li', id)).filter((each) => each === title)).toHaveLength(2);
  });

  it('who manages only workers without an account is asked for a substitute too', async () => {
    await systemUpdate(verify, 'hr_employee', { id: E.sam, manager: P.eve!.id });
    const id = await approved(P.eve!, P.omar!);
    await told('eve', id, 'Name who approves while you are away');
    await systemUpdate(verify, 'hr_employee', { id: E.sam, manager: P.mark!.id });
  });

  it('a cancelled leave: the manager, and the employee when somebody else cancelled it, without the kind of leave', async () => {
    const own = await approved(P.li!, P.mark!);
    expect(await patch(P.li!, REQUEST, own, { status: 'cancelled' })).toBe(200);
    await told('mark', own, 'Leave of li is cancelled');
    expect(await inbox('li', own)).toEqual([]);
    const byHr = await approved(P.li!, P.mark!);
    expect(await patch(P.dana!, REQUEST, byHr, { status: 'cancelled' })).toBe(200);
    for (const name of ['mark', 'li']) await told(name, byHr, 'Leave of li is cancelled');
    for (const notice of await verify.rows('sys_inbox_message', { user_id: P.mark!.id })) {
      if (String(notice.action_url).includes(byHr)) expect(JSON.stringify(notice)).not.toContain('Sick');
    }
  });
});

describe('who reads what', () => {
  const list = async (who: Who, object: string) => ((await call(who, 'GET', `/data/${object}?top=100`)).body.records as Rec[]).map((record) => record.id);

  it('a draft is for the employee and HR, also one that was taken back', async () => {
    const id = await sick(P.li!);
    expect([await reads(P.mark!, REQUEST, id), await reads(P.dana!, REQUEST, id)]).toEqual([404, 200]);
    expect(await send(P.li!, id)).toBe(200);
    expect(await reads(P.mark!, REQUEST, id)).toBe(200);
    await recall(P.li!, id);
    expect(await reads(P.mark!, REQUEST, id)).toBe(404);
  });

  it('finance finds no request and no paper, by list, search or total', async () => {
    const id = await approved(P.li!, P.mark!);
    await create(P.li!, 'hr_leave_document', { name: 'Medical note', leave_request: id });
    for (const [who, papers] of [[P.ruth!, 0], [P.mark!, 0], [P.li!, 1]] as const) {
      const found = (await list(who, 'hr_leave_document')).length;
      expect(found > 0, 'papers in the list').toBe(papers > 0);
      const total = (await call(who, 'POST', '/data/hr_leave_document/query', { aggregations: [{ function: 'count', alias: 'n' }] })).body;
      expect(Number(total.records?.[0]?.n ?? 0) > 0, JSON.stringify(total)).toBe(papers > 0);
      const search = (await call(who, 'GET', '/search?q=Medical&limit=50')).body;
      expect(JSON.stringify(search).includes('Medical note'), 'papers in the search').toBe(papers > 0);
    }
    expect(await list(P.ruth!, REQUEST)).toEqual([]);
    expect(JSON.stringify((await call(P.ruth!, 'GET', '/search?q=Sick&limit=50')).body)).not.toContain(id);
    const total = (await call(P.ruth!, 'POST', `/data/${REQUEST}/query`, { aggregations: [{ function: 'sum', field: 'days', alias: 'n' }] })).body;
    expect(Number(total.records?.[0]?.n ?? 0), JSON.stringify(total)).toBe(0);
  });

  it('papers are for the employee and HR, also when somebody shares them by hand', async () => {
    const id = await sent(P.li!);
    const paper = await create(P.li!, 'hr_leave_document', { name: 'Medical note', leave_request: id });
    await verify.seed('sys_record_share', [{ object_name: 'hr_leave_document', record_id: paper, recipient_type: 'user', recipient_id: P.mark!.id, access_level: 'read', source: 'manual' }]);
    for (const [name, answer] of [['li', 200], ['dana', 200], ['mark', 404], ['omar', 404], ['ruth', 404]] as const) expect(await reads(P[name]!, 'hr_leave_document', paper), name).toBe(answer);
    expect(said(await call(P.li!, 'DELETE', `/data/hr_leave_document/${paper}`))).toMatch(/^403/);
    expect(await patch(P.dana!, 'hr_leave_document', paper, { leave_request: await sick(P.li!) })).toMatch(/^409 A paper stays/);
    expect(said(await call(P.dana!, 'DELETE', `/data/hr_leave_document/${paper}`))).toBe(200);
    const own = await sick(P.dana!);
    const hers = await create(P.dana!, 'hr_leave_document', { name: 'Medical note', leave_request: own });
    expect(await send(P.dana!, own)).toBe(200);
    expect(said(await call(P.dana!, 'DELETE', `/data/hr_leave_document/${hers}`))).toMatch(/^403/);
  });

  it('a request opens for who decides it and not for whom it is shared with by hand', async () => {
    const id = await sick(P.li!);
    const away = { delegator_id: P.mark!.id, delegate_id: P.ruth!.id, valid_from: '2026-01-01T00:00:00Z', valid_until: '2036-01-01T00:00:00Z', reason: 'Away' };
    const delegation = await create(P.mark!, 'sys_approval_delegation', away);
    expect(await send(P.li!, id)).toBe(200);
    expect(await asked(id)).toEqual(['ruth']);
    await verify.seed('sys_record_share', [{ object_name: REQUEST, record_id: id, recipient_type: 'user', recipient_id: P.omar!.id, access_level: 'read', source: 'manual' }]);
    expect(await reads(P.omar!, REQUEST, id)).toBe(404);
    expect(await reads(P.ruth!, REQUEST, id), 'the substitute, while it waits').toBe(200);
    expect(await decide(P.ruth!, id)).toBe(200);
    expect(said(await call(admin, 'DELETE', `/data/sys_approval_delegation/${delegation}`))).toBe(200);
  });

  it('a worker who gets an account reads theirs, and nobody else\'s', async () => {
    const id = await approved(P.dana!, P.mark!, { employee: E.ana });
    const paper = await create(P.dana!, 'hr_leave_document', { name: 'Medical note', leave_request: id });
    P.ana = await signUpPerson(verify, 'ana@leave.test', { name: 'ana', positions: ['hr_employee'] });
    expect(await list(P.ana, REQUEST)).toEqual([]);
    expect(await patch(P.dana!, 'hr_employee', E.ana!, { user: P.ana.id })).toBe(200);
    const balance = (await balanceOf('ana', '2027-01-01')).id;
    for (const [object, its] of [[REQUEST, id], ['hr_leave_document', paper], ['hr_leave_balance', balance]] as const) {
      await until(async () => (await reads(P.ana!, object, its)) === 200);
      expect(await list(P.ana, object), object).toEqual([its]);
    }
  });

  it('a calendar link shows the name and no kind of leave', async () => {
    // A link has the leave of the months around today.
    const id = await approved(P.uma!, P.mark!, { leave_type: T.parental, start_date: fromToday(30), end_date: fromToday(30) });
    const made = await call(P.mark!, 'POST', '/calendar-feeds', { object: REQUEST, view: 'team_calendar' });
    expect(made.status, JSON.stringify(made.body)).toBeLessThan(300);
    const url = JSON.stringify(made.body).match(/\/calendar-feeds\/([^/"]+)\/calendar\.ics/)![1];
    const text = await (await verify.api(`/calendar-feeds/${url}/calendar.ics`)).text();
    expect(text).toContain('SUMMARY:uma');
    expect(text).toContain(id);
    expect(text).not.toMatch(/sick|parental|annual|leave type/i);
  });
});

describe('what changes around a leave', () => {
  it('each night what a lost run left is corrected, and nothing else is written', async () => {
    const id = await approved(P.li!, P.mark!);
    const over = await approved(P.li!, P.mark!, { start_date: '2026-03-02', end_date: '2026-03-02' });
    const paper = await create(P.li!, 'hr_leave_document', { name: 'Medical note', leave_request: id });
    const sam = await sick(P.dana!, { employee: E.sam });
    const balance = (await balanceOf('li', '2027-01-01')).id;
    const theirs = [[REQUEST, id], [REQUEST, over], ['hr_leave_document', paper], ['hr_leave_balance', balance]] as const;
    const owners = () => Promise.all(theirs.map(async ([object, its]) => (await row(object, its)).owner_id ?? null));
    const managers = () => Promise.all([id, over, sam].map(async (its) => {
      const { manager } = await row(REQUEST, its);
      return Object.keys(P).find((name) => P[name]!.id === manager) ?? null;
    }));
    expect(await night(), 'rows that changed hands before are right').toBe(0);

    const lin = await signUpPerson(verify, 'lin@leave.test', { name: 'lin', positions: ['hr_employee'] });
    await quietly('sys_user', { id: lin.id, manager_id: P.ruth!.id });
    // The manager is read-only beside an account.
    for (const doc of [{ user: null }, { manager: P.ruth!.id }, { user: lin.id }]) await quietly('hr_employee', { id: E.li, ...doc });
    await quietly('hr_employee', { id: E.sam, manager: P.omar!.id, status: 'left', last_day: '2027-12-31' });
    expect([await reads(P.li!, 'hr_leave_document', paper), await reads(P.ruth!, REQUEST, id)], 'before the night').toEqual([200, 404]);
    expect(await night()).toBeGreaterThan(0);
    expect(await owners()).toEqual(theirs.map(() => lin.id));
    expect(await managers(), 'what is over stays with the former manager').toEqual(['ruth', 'mark', 'omar']);
    expect([await reads(P.li!, 'hr_leave_document', paper), await reads(P.ruth!, REQUEST, id)]).toEqual([404, 200]);

    for (const doc of [{ user: null }, { manager: null }]) await quietly('hr_employee', { id: E.li, ...doc });
    await night();
    expect([await owners(), await managers()], 'nobody').toEqual([theirs.map(() => null), [null, 'mark', 'omar']]);
    expect(await night(), 'nothing differs').toBe(0);
    await systemUpdate(verify, 'hr_employee', { id: E.li, user: P.li!.id });
    await until(async () => (await row(REQUEST, id)).manager === P.mark!.id);
  });

  it('outside the employment', async () => {
    await systemUpdate(verify, 'hr_employee', { id: E.uma, status: 'left', last_day: '2027-12-01' });
    expect(await send(P.uma!, await sick(P.uma!, { start_date: '2025-01-03', end_date: '2025-01-06' }))).toMatch(/^409 uma joined on 2025-01-06/);
    expect(await send(P.uma!, await sick(P.uma!, { start_date: '2027-12-01', end_date: '2027-12-02' }))).toMatch(/^409 The last day of uma is 2027-12-01/);
    // The platform trims a date, and what is stored is what was judged.
    const draft = await sick(P.uma!, { start_date: '2027-11-30', end_date: '2027-11-30' });
    expect(await patch(P.uma!, REQUEST, draft, { end_date: ' 2027-12-03', status: 'submitted' })).toMatch(/^409 The last day of uma/);
  });

  it('a balance from the recycle bin is judged like a new one', async () => {
    const bin = async (who: Who, id: string) => String((await call(who, 'DELETE', `/data/hr_leave_balance/${id}`)).body.recycleBinEntryId);
    const back = async (who: Who, entry: string) => said(await call(who, 'POST', `/data/hr_leave_balance/recycle-bin/${entry}/restore`, {}));
    const doc = { employee: E.mark, leave_type: T.annual, starts_on: '2028-01-01', ends_on: '2028-12-31' };
    const entry = await bin(admin, await create(P.dana!, 'hr_leave_balance', { ...doc, carried: 3 }));
    expect((await left('mark')).remaining, 'the days are back').toBe(10);
    const other = await create(P.dana!, 'hr_leave_balance', { ...doc, granted: 1 });
    expect(await back(admin, entry)).toMatch(/There is a balance/);
    await bin(admin, other);
    expect(await back(admin, entry)).toBe(200);
    expect([(await left('mark')).remaining, (await left('mark', '2028-01-01')).remaining]).toEqual([7, 3]);
  });

  it('no days beside the balance: the type, another type, somebody else\'s draft, End Early', async () => {
    const id = await ask(P.ruth!, { leave_type: T.annual, start_date: '2027-07-05', end_date: '2027-07-06' });
    expect(await send(P.ruth!, id)).toBe(200);
    expect(await patch(P.dana!, 'hr_leave_type', T.annual!, { uses_balance: false })).toMatch(/^409 Leave of this type was asked for/);
    await recall(P.ruth!, id);
    expect(await patch(P.dana!, 'hr_leave_type', T.sick!, { count_by: 'calendar' })).toMatch(/^409/);
    expect(await patch(admin, REQUEST, id, { end_date: '2027-07-07' })).toMatch(/^403/);
    expect(await patch(admin, REQUEST, id, { status: 'submitted' })).toMatch(/^403/);
    expect(await send(P.ruth!, id)).toBe(200);
    await recall(P.ruth!, id);
    expect(await patch(P.ruth!, REQUEST, id, { leave_type: T.sick, ends_midday: true })).toBe(200);
    expect(await send(P.ruth!, id)).toBe(200);
    expect(await left('ruth')).toEqual({ approved: 0, waiting: 0, remaining: 10 });
    expect(await decide(P.omar!, id)).toBe(200);
    expect(await endEarly(P.dana!, id, '2027-07-06')).toMatch(/^409 End Early never/);
    const old = await create(P.dana!, 'hr_leave_type', { name: 'Old Leave', uses_balance: false, active: false });
    expect(said(await call(P.li!, 'POST', '/data/hr_leave_request', { leave_type: old, start_date: '2027-08-02', end_date: '2027-08-02' }))).toMatch(/^409 Old Leave is no longer used/);
  });
});
