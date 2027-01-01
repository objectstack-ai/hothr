// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import { describe, it, expect, beforeAll } from 'vitest';
import type { VerifyStack } from '@objectstack/verify';
import { hothrStack, signUpPerson, systemUpdate, type Person } from './helpers/verify-stack';

type Rec = Record<string, any>;

/**
 * ═══ Expense approvals are found in the Inbox, not in two lists (hotcrm#3024) ═══
 *
 * Reports to Approve and Requests to Approve filtered on the record's
 * Approver, which stays blank when a step waits on the Finance Manager
 * position (a submitter with no manager), so a controller found nothing there
 * while a report waited on her. The maintainer ruled option G on 2026-12-28:
 * both entries leave the menus, and the Inbox (Approvals on the home page, and in no
 * menu since hothr#35), which lists every request that waits on the reader, is
 * the one place. The views themselves stay.
 *
 * Driven on the shipped app booted by `@objectstack/verify`, as the two people
 * the ruling names: a Finance Manager and a line manager.
 */
const GONE = ['nav_expense_reports_to_approve', 'nav_travel_requests_to_approve'];

let verify: VerifyStack;
let finance: Person;
let manager: Person;
let spender: Person;
let loner: Person;
let k = 0;

const walk = (nodes: Rec[]): Rec[] => nodes.flatMap((n) => (n.type === 'group' ? walk((n.children ?? []) as Rec[]) : [n]));

/** The app's navigation ids as `who` is served them. */
const navIds = async (app: string, who: Person): Promise<string[]> => {
  const res = await verify.apiAs(who.token, 'GET', `/meta/app/${app}`);
  expect(res.status, `${app} is served`).toBe(200);
  const body = (await res.json()) as Rec;
  return walk(((body.item ?? body.data ?? body).navigation ?? []) as Rec[]).map((i) => String(i.id));
};

/** The record ids in `who`'s approvals Inbox: what waits on them. */
const inbox = async (who: Person): Promise<string[]> => {
  const res = await verify.apiAs(who.token, 'GET', `/approvals/requests?status=pending&approverId=${who.id}`);
  expect(res.status, await res.clone().text()).toBe(200);
  return (((await res.json()) as Rec).data as Rec[] ?? []).map((r) => String(r.record_id));
};

/** Submit for Reimbursement on one new expense, as `who`; the report it made. */
const submittedReport = async (who: Person): Promise<string> => {
  const exp = await verify.hooks.run('hr_expense', 'insert', {
    name: `Taxi ${++k}`, expense_date: '2026-11-02', category: 'travel', amount: 40,
  }, { as: who.token });
  const result = (await verify.actions.run('hr_expense', 'submit_for_reimbursement', { as: who.token, recordId: exp.id })) as Rec;
  return String((result.reports as string[])[0]);
};

/** A travel request filed and submitted by `who`. */
const submittedRequest = async (who: Person): Promise<string> => {
  const req = await verify.hooks.run('hr_expense_request', 'insert', {
    name: `Customer visit ${++k}`, destination: 'Shanghai', start_date: '2026-12-01', end_date: '2026-12-03', estimated_amount: 3000,
  }, { as: who.token });
  await verify.hooks.run('hr_expense_request', 'update', { id: req.id, status: 'submitted' }, { as: who.token });
  return String(req.id);
};

beforeAll(async () => {
  verify = await hothrStack();
  finance = await signUpPerson(verify, 'finance@expense-out-of-menu.test', {
    name: 'Menu Finance', positions: ['hr_finance_manager'],
  });
  manager = await signUpPerson(verify, 'manager@expense-out-of-menu.test', {
    name: 'Menu Manager', positions: ['hr_employee'],
  });
  spender = await signUpPerson(verify, 'spender@expense-out-of-menu.test', {
    name: 'Menu Spender', positions: ['hr_employee'],
  });
  loner = await signUpPerson(verify, 'loner@expense-out-of-menu.test', {
    name: 'Menu Loner', positions: ['hr_employee'],
  });
  await systemUpdate(verify, 'sys_user', { id: spender.id, manager_id: manager.id });
}, 120_000);

describe('the two to-approve lists are in no menu (hotcrm#3024, option G), and neither is the Inbox', () => {
  it.each([['a Finance Manager', () => finance], ['a line manager', () => manager]])(
    '%s is served the HR app without either list, and without the Inbox, which the home page has',
    async (_, who) => {
      const ids = await navIds('hr_hothr', who());
      expect(ids.filter((id) => /approval|inbox/.test(id))).toEqual([]);
      for (const id of GONE) expect(ids, id).not.toContain(id);
      expect(ids, 'the other entries stay').toEqual(expect.arrayContaining(['nav_expenses', 'nav_expense_reports', 'nav_travel_requests']));
    },
  );

  it('the two views stay in the booted app', () => {
    const names = verify.metadata.items<Rec>('view')
      .flatMap((v) => Object.values((v.listViews ?? {}) as Rec) as Rec[])
      .map((v) => v.name);
    expect(names).toEqual(expect.arrayContaining(['expense_reports_to_approve', 'travel_requests_to_approve']));
  });
});

describe('the Inbox lists what waits on the reader, where the lists missed it', () => {
  it('a report by a submitter with no manager is in the Finance Manager\'s Inbox, Approver blank', async () => {
    const id = await submittedReport(loner);
    const [stored] = await verify.rows('hr_expense_report', { id });
    expect(stored!.approver ?? null, 'nothing stamped: the step waits on a position').toBeNull();
    expect(await inbox(finance)).toContain(id);
    expect(await inbox(manager), 'not the manager\'s to decide').not.toContain(id);
  });

  it('a travel request by a traveler with no manager is in the Finance Manager\'s Inbox', async () => {
    const id = await submittedRequest(loner);
    expect(await inbox(finance)).toContain(id);
    expect(await inbox(manager)).not.toContain(id);
  });

  it('a line manager finds their report\'s and their request\'s step in their own Inbox', async () => {
    const report = await submittedReport(spender);
    const request = await submittedRequest(spender);
    const mine = await inbox(manager);
    expect(mine).toContain(report);
    expect(mine).toContain(request);
    expect(await inbox(finance), 'the first step is the manager\'s').not.toContain(report);
  });
});
