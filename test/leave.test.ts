// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { beforeAll, describe, expect, it } from 'vitest';
import { systemUpdate } from './helpers/verify-stack';
import { admin, ask, asked, balanceOf, calendar, call, create, decide, E, endEarly, fromToday, grant, inbox, left, leaveCompany, P, patch, pending, reads, row, said, send, T, told, until, verify, type Who } from './helpers/leave';

/** The worked example of docs/phases/04/design.md. The numbers are those of the design. Only 9 and 10 need today: what they say of a day that has come is shown with other leave. */
beforeAll(() => leaveCompany(), 180_000);

describe('leave, in the order of the worked example', () => {
  const made: Record<string, string> = {};
  const rows = async (who: Who, object: string) => (await call(who, 'GET', `/data/${object}?top=100`)).body.records.length;

  it('1: HR grants a year, and not to themselves', async () => {
    expect(await grant(P.dana!, { starts_on: '2027-01-01', granted: 10 })).toMatchObject({ made: 6, kept: 0, self: 1, other: 0 });
    expect(await grant(P.li!, { starts_on: '2029-01-01', granted: 10 })).toMatch(/^403/);
    const own = { leave_type: T.annual, starts_on: '2027-01-01', ends_on: '2027-12-31', granted: 10 };
    expect(said(await call(P.dana!, 'POST', '/data/hr_leave_balance', { ...own, employee: E.dana }))).toMatch(/^403 Nobody changes their own leave balance/);
    await create(admin, 'hr_leave_balance', { ...own, employee: E.dana });
    expect(await patch(P.dana!, 'hr_leave_balance', (await balanceOf('li', '2027-01-01')).id, { granted: 5 })).toBe(200);
  });

  it('2, 3: days without weekends and holidays, and no more than remain', async () => {
    made.february = await ask(P.li!, { leave_type: T.annual, start_date: '2027-02-05', starts_midday: true, end_date: '2027-02-15' });
    expect((await row('hr_leave_request', made.february)).days).toBe(2.5);
    expect(await send(P.li!, made.february)).toBe(200);
    expect(await asked(made.february)).toEqual(['mark']);
    expect(await decide(P.mark!, made.february)).toBe(200);
    expect(await left('li')).toEqual({ approved: 2.5, waiting: 0, remaining: 2.5 });
    made.march = await ask(P.li!, { leave_type: T.annual, start_date: '2027-03-01', end_date: '2027-03-03' });
    expect(await send(P.li!, made.march)).toMatch(/^409 Not enough days of Annual Leave: this takes 3, and 2.5 remain/);
    expect(await patch(P.li!, 'hr_leave_request', made.march, { end_date: '2027-03-02' })).toBe(200);
    expect(await send(P.li!, made.march)).toBe(200);
    expect(await left('li')).toEqual({ approved: 2.5, waiting: 2, remaining: 0.5 });
  });

  it('4: a manager who goes on leave is told to name a substitute, and nobody else is', async () => {
    made.mark = await ask(P.mark!, { leave_type: T.annual, start_date: '2027-03-01', end_date: '2027-03-05' });
    expect(await send(P.mark!, made.mark)).toBe(200);
    expect(await decide(P.omar!, made.mark)).toBe(200);
    expect((await row('hr_leave_request', made.mark)).days).toBe(5);
    await told('mark', made.mark, 'Name who approves while you are away');
    expect(await inbox('li', made.february!)).toEqual([]);
  });

  it('5, 6, 7: who decides', async () => {
    made.sam = await ask(P.dana!, { employee: E.sam, leave_type: T.sick, start_date: '2027-03-02', end_date: '2027-03-03' });
    expect(await send(P.dana!, made.sam)).toBe(200);
    expect(await asked(made.sam)).toEqual(['mark']);
    expect(await decide(P.dana!, made.sam)).toMatch(/^403/);
    expect((await row('hr_leave_request', made.sam)).days).toBe(2);
    made.ana = await ask(P.dana!, { employee: E.ana, leave_type: T.parental, start_date: '2027-03-01', end_date: '2027-06-06' });
    expect((await row('hr_leave_request', made.ana)).days).toBe(98);
    expect(await send(P.dana!, made.ana)).toBe(200);
    expect(await decide(P.mark!, made.ana)).toBe(200);
    const omar = await ask(P.omar!, { leave_type: T.sick, start_date: '2027-04-05', end_date: '2027-04-05' });
    expect(await send(P.omar!, omar)).toBe(200);
    expect(await asked(omar), 'nobody above: HR').toEqual(['dana']);
    const dana = await ask(P.dana!, { leave_type: T.annual, start_date: '2027-04-12', end_date: '2027-04-13' });
    expect(await send(P.dana!, dana)).toBe(200);
    expect(await asked(dana)).toEqual(['omar']);
  });

  it('after step 7: how many rows each person reads', async () => {
    const read: Record<string, number[]> = {};
    for (const name of ['dana', 'mark', 'omar', 'li', 'ruth']) read[name] = [await rows(P[name]!, 'hr_leave_request'), await rows(P[name]!, 'hr_leave_balance')];
    expect(read).toEqual({ dana: [7, 7], mark: [5, 1], omar: [3, 1], li: [2, 1], ruth: [0, 1] });
  });

  it('8, 11: no overlap, and an approved leave never goes back', async () => {
    const overlap = await ask(P.li!, { leave_type: T.sick, start_date: '2027-03-02', end_date: '2027-03-04' });
    expect(await send(P.li!, overlap)).toMatch(/^409 This overlaps/);
    for (const who of [P.li!, P.dana!]) {
      await patch(who, 'hr_leave_request', made.february!, { status: 'draft' });
      expect((await row('hr_leave_request', made.february!)).status).toBe('approved');
    }
  });

  it('9: HR ends a leave early, and nobody cancels their own that has started', async () => {
    expect(await endEarly(P.dana!, made.mark!, '2027-03-03', true)).toBe(200);
    expect([(await row('hr_leave_request', made.mark!)).days, (await left('mark')).remaining]).toEqual([2.5, 7.5]);
    await told('mark', made.mark!, 'The days of the leave of mark changed');
    await told('omar', made.mark!, 'The days of the leave of mark changed');
    const started = await ask(P.mark!, { leave_type: T.parental, start_date: fromToday(-1), end_date: fromToday(1) });
    expect(await send(P.mark!, started)).toBe(200);
    expect(await decide(P.omar!, started)).toBe(200);
    expect(await patch(P.mark!, 'hr_leave_request', started, { status: 'cancelled' })).toMatch(/^403 This leave has started/);
  });

  it('10: another manager reads what is not over', async () => {
    const over = await ask(P.li!, { leave_type: T.sick, start_date: '2026-03-02', end_date: '2026-03-02' });
    expect(await send(P.li!, over)).toBe(200);
    expect(await decide(P.mark!, over)).toBe(200);
    await systemUpdate(verify, 'sys_user', { id: P.li!.id, manager_id: P.ruth!.id });
    await until(async () => (await reads(P.ruth!, 'hr_leave_request', made.march!)) === 200);
    expect(await reads(P.ruth!, 'hr_leave_request', over)).toBe(404);
    expect(await reads(P.mark!, 'hr_leave_request', over)).toBe(200);
    expect(await reads(P.mark!, 'hr_leave_request', made.march!), 'until it is decided').toBe(200);
    const later = await ask(P.li!, { leave_type: T.sick, start_date: '2027-06-07', end_date: '2027-06-07' });
    expect(await send(P.li!, later)).toBe(200);
    expect([await asked(later), await reads(P.mark!, 'hr_leave_request', later)], 'the former manager reads no later request').toEqual([['ruth'], 404]);
  });

  it('13: days carried over are moved on, and never more than remain', async () => {
    const next = { employee: E.mark, leave_type: T.annual, starts_on: '2028-01-01', ends_on: '2028-12-31' };
    const both = async () => [(await left('mark', '2028-01-01')).remaining, (await left('mark')).remaining];
    const id = await create(P.dana!, 'hr_leave_balance', { ...next, carried: 3 });
    expect(await both()).toEqual([3, 4.5]);
    await grant(P.dana!, { starts_on: '2028-01-01', granted: 10 });
    expect(await both()).toEqual([13, 4.5]);
    expect(await patch(P.dana!, 'hr_leave_balance', id, { carried: 5 })).toBe(200);
    expect(await both()).toEqual([15, 2.5]);
    const three = await ask(P.mark!, { leave_type: T.annual, start_date: '2027-08-02', end_date: '2027-08-04' });
    expect(await send(P.mark!, three), 'the next year took the days over').toMatch(/^409 Not enough days of .+: this takes 3, and 2.5 remain until 2027-12-31/);
    expect(await patch(P.dana!, 'hr_leave_balance', id, { carried: 8 })).toMatch(/^409 Days that remain in the balance until [\d-]+: 7.5\./);
  });

  it('14: over New Year', async () => {
    const parental = await ask(P.ruth!, { leave_type: T.parental, start_date: '2027-12-01', end_date: '2028-03-01' });
    expect((await row('hr_leave_request', parental)).days).toBe(92);
    expect(await send(P.ruth!, parental)).toBe(200);
    expect(await send(P.ruth!, await ask(P.ruth!, { leave_type: T.parental, start_date: '2028-02-28', end_date: '2028-03-05' }))).toMatch(/^409 This overlaps/);
    expect(await patch(admin, 'sys_work_calendar', calendar, { maintained_through: '2027-12-31' })).toBe(200);
    const newYear = { start_date: '2027-12-30', end_date: '2028-01-04' };
    expect(await send(P.li!, await ask(P.li!, { leave_type: T.sick, ...newYear }))).toMatch(/^409 The working calendar goes up to 2027-12-31/);
    expect(await send(P.li!, await ask(P.li!, { leave_type: T.annual, ...newYear }))).toMatch(/^409 The leave year ends on 2027-12-31/);
    expect(await patch(admin, 'sys_work_calendar', calendar, { maintained_through: '2028-12-31' })).toBe(200);
  });

  it('15: a leave year from April', async () => {
    const type = await create(P.dana!, 'hr_leave_type', { name: 'Holiday', uses_balance: true, count_by: 'working' });
    await grant(P.dana!, { leave_type: type, starts_on: '2027-04-01', granted: 10 });
    const request = await ask(P.li!, { leave_type: type, start_date: '2027-12-30', end_date: '2028-01-04' });
    expect(await send(P.li!, request)).toBe(200);
    expect((await row('hr_leave_request', request)).days).toBe(4);
    expect(await send(P.li!, await ask(P.li!, { leave_type: type, start_date: '2028-03-30', end_date: '2028-04-03' }))).toMatch(/^409 The leave year ends on 2028-03-31/);
  });

  it('nobody left: the administrators, and the only HR person who is the only administrator waits', async () => {
    await systemUpdate(verify, 'sys_user', { id: P.dana!.id, manager_id: null });
    const dana = await ask(P.dana!, { leave_type: T.sick, start_date: '2027-08-02', end_date: '2027-08-02' });
    expect(await send(P.dana!, dana)).toBe(200);
    const adminId = String((await verify.contextFor(admin)).userId);
    expect((await pending(dana)).pending_approvers).toContain(adminId);
    expect(await asked(dana)).toEqual([]);
    await create(P.dana!, 'hr_employee', { employee_number: 'L-ADMIN', name: 'Admin', hire_date: '2025-01-06', user: adminId });
    const [position] = await verify.rows('sys_user_position', { user_id: P.dana!.id, position: 'hr_specialist' });
    await systemUpdate(verify, 'sys_user_position', { id: position!.id, user_id: adminId });
    const own = await ask(admin, { leave_type: T.sick, start_date: '2027-08-03', end_date: '2027-08-03' });
    expect(await send(admin, own)).toBe(200);
    expect((await pending(own)).status).toBe('pending');
    expect(await decide(admin, own)).not.toBe(200);
    expect((await row('hr_leave_request', own)).status).toBe('submitted');
  });
});
