// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { expect } from 'vitest';
import type { VerifyStack } from '@objectstack/verify';
import { hothrStack, signUpPerson, systemUpdate, type Person } from './verify-stack';

/** The company of the worked example in docs/phases/04/design.md, and what its people do with leave. */
export type Rec = Record<string, any>;
export type Who = Person | string;
export let verify: VerifyStack;
export let admin: string;
/** People by name, their employee records, and the leave types. */
export const P: Record<string, Person> = {};
export const E: Record<string, string> = {};
export const T: Record<string, string> = {};
/** The company's working calendar. */
export let calendar: string;

export const call = async (who: Who, method: string, path: string, body?: unknown) => {
  const answer = await verify.apiAs(typeof who === 'string' ? who : who.token, method, path, body as never);
  return { status: answer.status, body: (await answer.json().catch(() => ({}))) as Rec };
};
export const said = (answer: { status: number; body: Rec }): string | number =>
  (answer.status < 300 ? answer.status : `${answer.status} ${answer.body.error?.message ?? answer.body.message ?? answer.body.error ?? ''}`);
export const row = async (object: string, id: string): Promise<Rec> => (await verify.rows(object, { id }))[0]!;
export const until = async <T>(read: () => Promise<T | undefined | null | false>): Promise<T> => {
  for (let i = 0; i < 100; i++) {
    const found = await read();
    if (found) return found;
    await new Promise((done) => setTimeout(done, 50));
  }
  throw new Error(`nothing came of ${read}`);
};
export const create = async (who: Who, object: string, doc: Rec): Promise<string> => {
  const answer = await call(who, 'POST', `/data/${object}`, doc);
  expect(answer.status, JSON.stringify(answer.body)).toBe(201);
  return String(answer.body.id);
};
export const patch = async (who: Who, object: string, id: string, doc: Rec) => said(await call(who, 'PATCH', `/data/${object}/${id}`, doc));
export const ask = (who: Who, doc: Rec) => create(who, 'hr_leave_request', doc);
export const pending = (id: string) => until(async () => (await verify.rows('sys_approval_request', { record_id: id, status: 'pending' }))[0] as Rec | undefined);
export const send = async (who: Who, id: string) => {
  const answer = await patch(who, 'hr_leave_request', id, { status: 'submitted' });
  if (answer === 200) await pending(id);
  return answer;
};
export const decide = async (who: Who, id: string, decision = 'approve', comment = 'Seen') => {
  const request = await pending(id);
  const answer = said(await call(who, 'POST', `/approvals/requests/${request.id}/${decision}`, { comment }));
  if (answer === 200) await until(async () => (await row('hr_leave_request', id)).status !== 'submitted');
  return answer;
};
export const asked = async (id: string) => {
  const who = String((await pending(id)).pending_approvers);
  return Object.entries(P).filter(([, person]) => who.includes(person.id)).map(([name]) => name);
};
export const grant = async (who: Who, params: Rec) => {
  const answer = await call(who, 'POST', '/actions/hr_leave_balance/grant_leave', { params: { leave_type: T.annual, types: ['full_time', 'part_time', 'temporary', 'intern'], ...params } });
  return answer.status === 200 ? answer.body.data ?? answer.body : said(answer);
};
export const balanceOf = async (name: string, from: string): Promise<Rec> => (await verify.rows('hr_leave_balance', { employee: E[name], starts_on: from }))[0]!;
export const left = async (name: string, from = '2027-01-01') => {
  const { id } = await balanceOf(name, from);
  const { record } = (await call(admin, 'GET', `/data/hr_leave_balance/${id}`)).body;
  return { approved: Number(record.taken ?? 0), waiting: Number(record.waiting ?? 0), remaining: Number(record.remaining) };
};
export const reads = async (who: Who, object: string, id: string) => (await call(who, 'GET', `/data/${object}/${id}`)).status;

/** What the inbox of somebody says about one leave: the titles of its notices. */
export const inbox = async (name: string, id: string): Promise<string[]> =>
  (await verify.rows('sys_inbox_message', { user_id: P[name]!.id })).filter((notice) => String(notice.action_url).includes(id)).map((notice) => String(notice.title));
export const told = (name: string, id: string, title: string) => until(async () => (await inbox(name, id)).includes(title));
export const reassign = async (id: string, to: string) => said(await call(admin, 'POST', `/approvals/requests/${(await pending(id)).id}/reassign`, { to, comment: 'Away' }));
export const endEarly = async (who: Who, id: string, end_date: string, ends_midday = false) =>
  said(await call(who, 'POST', `/actions/hr_leave_request/end_leave_early/${id}`, { params: { end_date, ends_midday } }));
/** Of the real today, for what has to have started or not. */
export const fromToday = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

/** `more` are people beside those of the example: a name, its manager and its positions. */
export const leaveCompany = (...more: [name: string, manager: string, ...positions: string[]][]): Promise<void> => leaveCompanyOn(hothrStack(), ...more);

/** The same company on a stack that a test starts itself. */
export const leaveCompanyOn = async (stack: Promise<VerifyStack>, ...more: [name: string, manager: string, ...positions: string[]][]): Promise<void> => {
  verify = await stack;
  admin = await verify.signIn();
  const all: [string, string, ...string[]][] = [
    ['omar', '', 'hr_finance_manager'], ['dana', 'omar', 'hr_specialist'], ['mark', 'omar'], ['li', 'mark'], ['ruth', 'omar', 'hr_expense_accountant'], ...more,
  ];
  for (const [name, manager, ...positions] of all) {
    P[name] = await signUpPerson(verify, `${name}@leave.test`, { name, positions: ['hr_employee', ...positions] });
    if (manager) await systemUpdate(verify, 'sys_user', { id: P[name].id, manager_id: P[manager]!.id });
  }
  let number = 0;
  for (const name of [...all.map(([name]) => name), 'sam', 'ana']) {
    E[name] = await create(admin, 'hr_employee', { employee_number: `L${++number}`, name, hire_date: '2025-01-06', ...(P[name] ? { user: P[name].id } : { manager: P.mark!.id }) });
  }
  const worked = '09:00-18:00';
  calendar = await create(admin, 'sys_work_calendar', {
    code: 'std', name: 'Company', timezone: 'UTC', is_default: true, maintained_from: '2026-01-01', maintained_through: '2028-12-31',
    monday_periods: worked, tuesday_periods: worked, wednesday_periods: worked, thursday_periods: worked, friday_periods: worked,
  });
  for (const day of ['08', '09', '10', '11', '12']) await create(admin, 'sys_work_calendar_exception', { calendar, date: `2027-02-${day}`, kind: 'off' });
  await create(admin, 'sys_work_calendar_exception', { calendar, date: '2027-02-06', kind: 'on', periods: worked });
  // Examples that the app comes with.
  T.annual = (await verify.rows('hr_leave_type', { name: 'Annual Leave' }))[0]!.id;
  T.sick = (await verify.rows('hr_leave_type', { name: 'Sick Leave' }))[0]!.id;
  T.parental = await create(P.dana!, 'hr_leave_type', { name: 'Parental Leave', uses_balance: false, count_by: 'calendar' });
};
