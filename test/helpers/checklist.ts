// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { expect, vi } from 'vitest';
import type { VerifyStack } from '@objectstack/verify';
import { dateFlows } from '../../src/base/flows';
import { checklistFlows } from '../../src/checklist';
import { hothrStack, signUpPerson, systemUpdate, type Person } from './verify-stack';

/**
 * The people of the worked example of joining and leaving (docs/phases/06/design.md), and their checklists. The clock is the
 * test's and only goes forward: a notice that was sent is remembered by its time.
 */
export type Rec = Record<string, any>;
export const DAY = 86_400_000;
export let verify: VerifyStack;
export const P: Record<string, Person> = {};
/** The employee records, by name. */
export const E: Record<string, string> = {};
/** The two samples. */
export const TEMPLATE: Record<string, string> = {};

const NIGHTLY = [...dateFlows, ...checklistFlows].filter((f) => f.type === 'schedule').map((f) => f.name);
const clock = { today: '2027-01-15' };
export const today = (): string => clock.today;
export const plus = (days: number, from = clock.today): string => new Date(Date.parse(from) + days * DAY).toISOString().slice(0, 10);
export const at = (day: string, time = '09:00'): void => { clock.today = day; vi.setSystemTime(Date.parse(`${day}T${time}:00Z`)); };
export const date = (value: unknown): string | null => (value ? (value instanceof Date ? value.toISOString() : String(value)).slice(0, 10) : null);

export const call = async (as: string, method: string, path: string, body?: unknown): Promise<{ status: number; body: Rec }> => {
  const res = await verify.apiAs(P[as]!.token, method, path, body as never);
  return { status: res.status, body: (await res.json().catch(() => ({}))) as Rec };
};
export const ok = async (...args: Parameters<typeof call>): Promise<Rec> => {
  const { status, body } = await call(...args);
  expect(status, JSON.stringify([args, body])).toBeLessThan(300);
  return body;
};
/** `200`, or a refusal as `status words`. */
export const said = async (...args: Parameters<typeof call>): Promise<string> => {
  const { status, body } = await call(...args);
  return status < 300 ? String(status) : `${status} ${body.userMessage ?? body.error?.message ?? body.error}`;
};
/** What a person reads of an object. Who may not open it at all reads nothing. */
export const all = async (as: string, object: string): Promise<Rec[]> => {
  const { status, body } = await call(as, 'GET', `/data/${object}?top=500`);
  expect([200, 403]).toContain(status);
  return (body.records ?? []) as Rec[];
};

export const person = async (name: string, positions: string[] = ['hr_employee'], permissionSets: string[] = []): Promise<Person> => {
  P[name] = await signUpPerson(verify, `${name}@checklist.test`, { name, positions, permissionSets });
  for (const session of await verify.rows('sys_session', { user_id: P[name]!.id })) await systemUpdate(verify, 'sys_session', { id: session.id, expires_at: '2040-01-01T00:00:00.000Z' });
  return P[name]!;
};
let numbers = 0;
export const employee = async (name: string, more: Rec = {}): Promise<string> =>
  (E[name] = String((await ok('admin', 'POST', '/data/hr_employee', { employee_number: `C${++numbers}`, name, hire_date: '2024-03-01', ...more })).id));
export const change = (name: string, doc: Rec, as = 'dana') => ok(as, 'PATCH', `/data/hr_employee/${E[name]}`, doc);

/** A checklist as HR makes it, still Preparing. */
export const prepare = async (name: string, kind: 'joining' | 'leaving', as = 'dana', template = TEMPLATE[kind]): Promise<string> =>
  String((await ok(as, 'POST', '/data/hr_checklist', { employee: E[name], template })).id);
export const press = (as: string, id: string, status: string) => said(as, 'PATCH', `/data/hr_checklist/${id}`, { status });
export const start = async (id: string, as = 'dana'): Promise<void> => { expect(await press(as, id, 'under_way')).toBe('200'); };
export const mark = (as: string, task: string, status: string) => said(as, 'PATCH', `/data/hr_checklist_task/${task}`, { status });
export const list = async (id: string): Promise<Rec> => (await verify.rows('hr_checklist', { id }))[0]!;
/** The tasks of a list, by day, and those of one day by the alphabet. */
export const tasks = async (id: string): Promise<Rec[]> => (await verify.rows('hr_checklist_task', { checklist: id })).sort((a, b) => `${date(a.due_on)} ${a.what}`.localeCompare(`${date(b.due_on)} ${b.what}`));
const nameOf = (id: unknown): string => Object.entries(P).find(([, p]) => p.id === id)?.[0] ?? String(id);
/** The tasks as `person day status`. */
export const plan = async (id: string): Promise<string[]> => (await tasks(id)).map((t) => `${nameOf(t.assigned_to)} ${date(t.due_on)} ${t.status}`);
export const owners = async (id: string): Promise<string[]> => (await tasks(id)).map((t) => (t.owner_id ? nameOf(t.owner_id) : '–'));

const read = new Set<string>();
/** The notices since this was asked last, as `name: title`; of `about` alone when it is given. */
export const told = async (about = ''): Promise<string[]> => {
  let fresh: Rec[] = [];
  for (let quiet = 0, before = -1, polls = 0; quiet < 3; polls += 1) {
    await new Promise((r) => setTimeout(r, 60));
    fresh = (await verify.rows('sys_inbox_message', {})).filter((m) => !read.has(String(m.id)) && String(m.title).includes(about));
    const waiting = polls < 50 && (await verify.rows('sys_notification_delivery', {})).some((d) => ['pending', 'in_flight'].includes(String(d.status)) && Date.now() - Date.parse(String(d.created_at)) < DAY);
    quiet = fresh.length === before && !waiting ? quiet + 1 : 0;
    before = fresh.length;
  }
  for (const m of fresh) read.add(String(m.id));
  return fresh.map((m) => `${nameOf(m.user_id)}: ${m.title}`).sort();
};
export const run = async (name: string): Promise<void> => {
  const result = await verify.flows.run(name, {}, { system: true });
  expect(result.success, JSON.stringify([name, result])).toBe(true);
};
export const night = async (day = clock.today, flows = NIGHTLY): Promise<void> => {
  at(day, '20:00');
  for (const name of flows) await run(name);
};
export const settle = () => new Promise((r) => setTimeout(r, 300));

export const engine = () => verify.kernel.getService<Rec>('objectql');
/** Until `during` is over, a write of `object` fails when `hits` says so. How often it did. */
export const failing = async (object: string, event: string, hits: (input: Rec, previous: Rec) => boolean, during: () => Promise<unknown>): Promise<number> => {
  let on = true;
  let times = 0;
  engine().registerHook(event, async (ctx: Rec) => { if (on && hits(ctx.input ?? {}, ctx.previous ?? {})) { times += 1; throw new Error('Refused by the test'); } }, { object, priority: 1 });
  try { await during(); } finally { on = false; }
  return times;
};

/** Omar, Dana of HR, Mark the manager, Li, Ruth, and Nora who has no account yet. */
export const company = async (stack: Promise<VerifyStack> = hothrStack(), day = '2027-01-15'): Promise<void> => {
  vi.useFakeTimers({ toFake: ['Date'], now: Date.parse(`${day}T09:00:00Z`) });
  clock.today = day;
  verify = await stack;
  const token = await verify.signIn();
  P.admin = { token, id: String((await verify.contextFor(token)).userId) };
  for (const session of await verify.rows('sys_session', {})) await systemUpdate(verify, 'sys_session', { id: session.id, expires_at: '2040-01-01T00:00:00.000Z' });
  await person('omar', ['hr_employee', 'hr_finance_manager']);
  await person('dana', ['hr_employee', 'hr_specialist']);
  await person('mark');
  await person('li');
  await person('ruth', ['hr_employee', 'hr_expense_accountant']);
  await systemUpdate(verify, 'sys_user', { id: P.li!.id, manager_id: P.mark!.id });
  for (const name of ['omar', 'dana', 'mark', 'li', 'ruth']) await employee(name, { user: P[name]!.id });
  await employee('nora', { manager: P.mark!.id, hire_date: '2027-02-01' });
  for (const [name, kind] of [['Joining', 'joining'], ['Leaving', 'leaving']] as const) TEMPLATE[kind] = String((await verify.rows('hr_checklist_template', { name }))[0]!.id);
};
export const nameTasks = async (kind: 'joining' | 'leaving', names: Record<string, string>): Promise<void> => {
  for (const task of await verify.rows('hr_checklist_template_task', { template: TEMPLATE[kind] })) {
    const who = Object.entries(names).find(([words]) => String(task.what).startsWith(words))?.[1];
    if (who) await ok('dana', 'PATCH', `/data/hr_checklist_template_task/${task.id}`, { person: P[who]!.id });
  }
};
