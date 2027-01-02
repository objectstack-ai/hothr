// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { beforeAll, describe, expect, it } from 'vitest';
import type { VerifyStack } from '@objectstack/verify';
import { conditionHolds, hothrStack, signUpPerson, systemUpdate, type Person } from './helpers/verify-stack';
import settingRules from '../src/base/objects/setting.hook';
import { EXPENSE_FINANCE_REVIEW_AMOUNT } from '../src/base/_thresholds';
import { HotHrApp } from '../src/base/apps/hothr.app';
import { ExpenseReportApprovalFlow } from '../src/expense/flows/expense-report-approval.flow';

/**
 * The company sets the total from which a Finance Manager decides too (#86). The
 * numbers are the card's. The tests run in this order: the first ones need a company
 * that has set nothing.
 */
type Rec = Record<string, any>;
const SETTING = 'hr_setting';
const AMOUNT_REFUSED = 'Only an administrator changes the amount from which finance decides. Load the page again if you did not change it.';
const REPORT = 'hr_expense_report';

const rules = settingRules as unknown as { handler: (ctx: never) => Promise<void> };
let verify: VerifyStack;
let admin: string;
const who = {} as Record<'employee' | 'manager' | 'finance' | 'finance2' | 'former' | 'elsewhere' | 'accountant' | 'hr', Person>;
let k = 0;

beforeAll(async () => {
  verify = await hothrStack();
  const person = (name: string, ...positions: string[]) => signUpPerson(verify, `${name}@finance-amount.test`, { name: `Amount ${name}`, positions: ['hr_employee', ...positions] });
  who.employee = await person('employee');
  who.manager = await person('manager');
  who.finance = await person('finance', 'hr_finance_manager');
  who.finance2 = await person('finance2', 'hr_finance_manager');
  who.former = await person('former');
  who.accountant = await person('accountant', 'hr_expense_accountant');
  who.hr = await person('hr', 'hr_specialist');
  admin = await verify.signIn();
  await systemUpdate(verify, 'sys_user', { id: who.employee.id, manager_id: who.manager.id });
  const { tenantId } = await verify.contextFor(admin);
  await verify.seed('sys_user_position', [{ user_id: who.former.id, position: 'hr_finance_manager', organization_id: tenantId, valid_until: '2026-01-01T00:00:00.000Z' }]);
  // Finance Manager in another company on the same server, and of this one a member only.
  who.elsewhere = await person('elsewhere');
  await verify.seed('sys_user_position', [{ user_id: who.elsewhere.id, position: 'hr_finance_manager', organization_id: 'org_of_another_company' }]);
  // Another company on the same server, which sends everything from 1 to finance. It must change nothing here.
  await verify.seed(SETTING, [{ expense_finance_review_amount: 1, organization_id: 'org_of_another_company' }]);
}, 180_000);

const call = async (token: string, method: string, path: string, body?: Rec): Promise<{ status: number; body: Rec }> => {
  const res = await verify.apiAs(token, method, path, body);
  const text = await res.text();
  return { status: res.status, body: (text ? JSON.parse(text) : {}) as Rec };
};
const ours = async (): Promise<Rec[]> => (await verify.rows(SETTING, {})).filter((r) => r.organization_id !== 'org_of_another_company');
const set = async (amount: number): Promise<void> => {
  const [row] = await ours();
  const { status, body } = row ? await call(admin, 'PATCH', `/data/${SETTING}/${row.id}`, { expense_finance_review_amount: amount }) : await call(admin, 'POST', `/data/${SETTING}`, { expense_finance_review_amount: amount });
  expect(status, JSON.stringify(body)).toBeLessThan(300);
};
const report = async (id: string): Promise<Rec> => (await verify.rows(REPORT, { id }))[0]!;
const send = async (amount: number): Promise<string> => {
  const expense = (await verify.hooks.run('hr_expense', 'insert', { name: `Amount ${++k}`, expense_date: '2026-11-02', category: 'travel', amount }, { as: who.employee.token })) as Rec;
  const made = (await verify.actions.run('hr_expense', 'submit_for_reimbursement', { as: who.employee.token, recordId: expense.id })) as Rec;
  return String(made.reports[0]);
};
const decide = async (by: Person, id: string, action: 'approve' | 'recall'): Promise<void> => {
  const [open] = await verify.rows('sys_approval_request', { record_id: id, status: 'pending' });
  const { status, body } = await call(by.token, 'POST', `/approvals/requests/${open!.id}/${action}`, { comment: action });
  expect(status, JSON.stringify(body)).toBeLessThan(300);
};
/** What the manager's approval leads to. */
const afterManager = async (id: string): Promise<'approved' | 'finance'> => {
  await decide(who.manager, id, 'approve');
  const open = await verify.rows('sys_approval_request', { record_id: id, status: 'pending' });
  const { status } = await report(id);
  if (!open.length) { expect(status).toBe('approved'); return 'approved'; }
  expect(status).toBe('submitted');
  expect(JSON.stringify(open[0]!.pending_approvers)).toContain(who.finance.id);
  return 'finance';
};
const notices = async (person: Person): Promise<string[]> => (await verify.rows('sys_inbox_message', { user_id: person.id })).map((m) => `${m.title} ${m.body ?? m.body_md ?? m.message ?? ''}`).filter((t) => t.includes('decide on expense reports from'));

describe('a company that has set nothing', () => {
  it('2,000 goes to finance, and 1,999.99 is approved by the manager alone', async () => {
    expect(await ours()).toEqual([]);
    const [at, below] = [await send(2000), await send(1999.99)];
    expect((await report(at)).finance_review_amount).toBe(2000);
    // The report's hook writes the number out, as it can import nothing.
    expect(EXPENSE_FINANCE_REVIEW_AMOUNT).toBe(2000);
    expect([await afterManager(at), await afterManager(below)]).toEqual(['finance', 'approved']);
  });

  it('a report with no amount on it, sent before this version, is judged by 2,000; one with no total counts as 0', () => {
    const edge = (id: string) => (ExpenseReportApprovalFlow.edges.find((e) => e.id === id) as Rec).condition;
    const goes = (reportRecord: Rec | null) => {
      const answers = ['e_large', 'e_small'].map((id) => conditionHolds(verify, edge(id), { reportRecord }));
      expect(answers[0], 'one of the two, never both').toBe(!answers[1]);
      return answers[0] ? 'finance' : 'approved';
    };
    expect(goes({ total_amount: 2000 })).toBe('finance');
    expect(goes({ total_amount: 1999.99, finance_review_amount: null })).toBe('approved');
    expect(goes({ finance_review_amount: 0 })).toBe('finance');
    expect(goes({ total_amount: null, finance_review_amount: 0 })).toBe('finance');
    expect(goes({ total_amount: null, finance_review_amount: 1 })).toBe('approved');
    expect(goes({ total_amount: 49999.99, finance_review_amount: 50000 })).toBe('approved');
    expect(goes(null)).toBe('approved');
  });
});

describe('who keeps the amount', () => {
  const others = ['employee', 'manager', 'finance', 'accountant'] as const;

  it('nobody but an administrator creates it', async () => {
    for (const name of others) {
      expect((await call(who[name].token, 'POST', `/data/${SETTING}`, { expense_finance_review_amount: 5 })).status, name).toBe(403);
      const imported = await call(who[name].token, 'POST', `/data/${SETTING}/import`, { format: 'json', rows: [{ expense_finance_review_amount: 5 }] });
      expect(imported.status >= 400 || (imported.body.data ?? imported.body).created === 0, `${name} ${JSON.stringify(imported.body)}`).toBe(true);
    }
    expect(await ours()).toEqual([]);
  });

  // Since #122 HR keeps the other settings of the same record, and so reads the amount.
  it('HR creates the settings with the amount that holds anyway, and with no other', async () => {
    for (const expense_finance_review_amount of [5, 0, 2000.01]) {
      const refused = await call(who.hr.token, 'POST', `/data/${SETTING}`, { expense_finance_review_amount });
      expect([refused.status, refused.body.userMessage ?? refused.body.error]).toEqual([403, AMOUNT_REFUSED]);
    }
    expect(await ours()).toEqual([]);
    const as = (input: Rec) => rules.handler({ event: 'beforeInsert', user: { id: 'u' }, session: { positions: ['hr_specialist'] }, input } as never);
    for (const input of [{}, { expense_finance_review_amount: null }, { expense_finance_review_amount: 2000 }]) await expect(as(input)).resolves.toBeUndefined();
  });

  it('an administrator does, and it is neither empty nor negative', async () => {
    for (const expense_finance_review_amount of [-1, 10.125]) {
      expect((await call(admin, 'POST', `/data/${SETTING}`, { expense_finance_review_amount })).status, String(expense_finance_review_amount)).toBe(400);
    }
    expect(await ours()).toEqual([]);
    // Left empty, it is created with the amount that held before.
    expect((await call(admin, 'POST', `/data/${SETTING}`, { expense_finance_review_amount: null })).status).toBe(201);
    expect((await ours()).map((r) => r.expense_finance_review_amount)).toEqual([2000]);
    await set(50_000);
    expect((await ours()).map((r) => r.expense_finance_review_amount)).toEqual([50_000]);
    const [{ id }] = (await ours()) as [Rec];
    for (const expense_finance_review_amount of [null, -1, '', 10.125]) {
      expect((await call(admin, 'PATCH', `/data/${SETTING}/${id}`, { expense_finance_review_amount })).status, String(expense_finance_review_amount)).toBe(400);
    }
    expect((await ours())[0]!.expense_finance_review_amount).toBe(50_000);
  });

  it('HR reads it, changes the other settings and is refused the amount; an administrator who holds HR too still changes it', async () => {
    const [{ id }] = (await ours()) as [Rec];
    expect((await call(who.hr.token, 'GET', `/data/${SETTING}/${id}`)).body.record.expense_finance_review_amount).toBe(50_000);
    for (const expense_finance_review_amount of [5, 0, 49_999.99, null, '']) {
      const refused = await call(who.hr.token, 'PATCH', `/data/${SETTING}/${id}`, { expense_finance_review_amount, keep_data_months: 12 });
      expect([refused.status, refused.body.userMessage ?? refused.body.error], String(expense_finance_review_amount)).toEqual([403, AMOUNT_REFUSED]);
    }
    expect((await ours())[0]).toMatchObject({ expense_finance_review_amount: 50_000, keep_data_months: null });
    // The form sends every field: with the amount as it is, the rest is saved.
    expect((await call(who.hr.token, 'PATCH', `/data/${SETTING}/${id}`, { expense_finance_review_amount: 50_000, keep_data_months: 24 })).status).toBe(200);
    expect((await call(who.hr.token, 'DELETE', `/data/${SETTING}/${id}`)).status).toBe(403);
    expect((await ours())[0]).toMatchObject({ expense_finance_review_amount: 50_000, keep_data_months: 24 });

    const both = await signUpPerson(verify, 'both@finance-amount.test', { name: 'Administrator and HR', positions: ['hr_employee', 'hr_specialist'], permissionSets: ['admin_full_access'] });
    for (const expense_finance_review_amount of [40_000, 50_000]) expect((await call(both.token, 'PATCH', `/data/${SETTING}/${id}`, { expense_finance_review_amount })).status).toBe(200);
    // HR by the permission set alone, and somebody whose HR position has ended.
    const bySet = await signUpPerson(verify, 'by-set@finance-amount.test', { name: 'HR by set', positions: ['hr_employee'], permissionSets: ['hr_specialist'] });
    expect((await call(bySet.token, 'PATCH', `/data/${SETTING}/${id}`, { keep_data_months: 24 })).status).toBe(200);
    expect((await call(bySet.token, 'PATCH', `/data/${SETTING}/${id}`, { expense_finance_review_amount: 5 })).status).toBe(403);
    const { tenantId } = await verify.contextFor(admin);
    const ended = await signUpPerson(verify, 'ended@finance-amount.test', { name: 'Former HR', positions: ['hr_employee'] });
    await verify.seed('sys_user_position', [{ user_id: ended.id, position: 'hr_specialist', organization_id: tenantId, valid_until: '2026-01-01T00:00:00.000Z' }]);
    await verify.seed('sys_user_permission_set', [{ user_id: ended.id, permission_set: 'hr_specialist', valid_until: '2026-01-01T00:00:00.000Z' }]);
    expect((await call(ended.token, 'GET', `/data/${SETTING}/${id}`)).status).toBeGreaterThanOrEqual(403);
    expect((await call(ended.token, 'PATCH', `/data/${SETTING}/${id}`, { keep_data_months: 1 })).status).toBeGreaterThanOrEqual(403);
    await verify.kernel.getService<Rec>('metadata').register('permission', 'acme_keeps_settings', {
      name: 'acme_keeps_settings', label: 'Keeps Settings', objects: { [SETTING]: { allowRead: true, allowCreate: true, allowEdit: true, viewAllRecords: true, modifyAllRecords: true } },
      rowLevelSecurity: [{ name: 'acme_all', label: 'All', object: SETTING, operation: 'all', using: '1 == 1' }],
    });
    // The rule itself, should another set let them in: HR by its set, in force and in this organization.
    const other = (await verify.rows(SETTING, { organization_id: 'org_of_another_company' }))[0]!.id;
    for (const [name, limit, answer] of [['rule-ended', { valid_until: '2026-01-01T00:00:00.000Z' }, 403], ['rule-later', { valid_from: '2039-01-01T00:00:00.000Z' }, 403], ['rule-abroad', { organization_id: 'org_of_another_company' }, 403], ['rule-here', { organization_id: tenantId }, 200]] as const) {
      const one = await signUpPerson(verify, `${name}@finance-amount.test`, { name, positions: ['hr_employee'] });
      await verify.seed('sys_user_permission_set', [{ user_id: one.id, permission_set: 'acme_keeps_settings' }, { user_id: one.id, permission_set: 'hr_specialist', ...limit }]);
      const changed = await call(one.token, 'PATCH', `/data/${SETTING}/${id}`, { keep_data_months: 24 });
      expect(changed.status, `${name} ${JSON.stringify(changed.body)}`).toBe(answer);
      if (answer === 403) expect(changed.body.userMessage ?? changed.body.error, name).toBe('Only HR or an administrator changes the HR settings.');
    }
    // HR reads and changes those of their own company alone.
    for (const { token } of [who.hr, bySet]) {
      expect((await call(token, 'GET', `/data/${SETTING}`)).body.records.map((r: Rec) => r.id)).toEqual([id]);
      expect((await call(token, 'GET', `/data/${SETTING}/${other}`)).status).toBe(404);
      expect((await call(token, 'PATCH', `/data/${SETTING}/${other}`, { keep_data_months: 1 })).status).toBeGreaterThanOrEqual(403);
    }
  });

  it('nobody else reads or changes it', async () => {
    const [{ id }] = (await ours()) as [Rec];
    for (const name of others) {
      expect((await call(who[name].token, 'GET', `/data/${SETTING}/${id}`)).status, name).toBeGreaterThanOrEqual(403);
      expect((await call(who[name].token, 'PATCH', `/data/${SETTING}/${id}`, { expense_finance_review_amount: 5 })).status, name).toBeGreaterThanOrEqual(403);
      expect((await call(who[name].token, 'DELETE', `/data/${SETTING}/${id}`)).status, name).toBeGreaterThanOrEqual(403);
      const imported = await call(who[name].token, 'POST', `/data/${SETTING}/import`, { format: 'json', writeMode: 'update', matchFields: ['id'], rows: [{ id, expense_finance_review_amount: 5 }] });
      expect(imported.status >= 400 || (imported.body.data ?? imported.body).updated === 0, `${name} ${JSON.stringify(imported.body)}`).toBe(true);
    }
    expect((await ours()).map((r) => r.expense_finance_review_amount)).toEqual([50_000]);
  });

  it('the rule itself refuses them, should a permission set of the customer let them in', async () => {
    const [{ id }] = (await ours()) as [Rec];
    const as = (position: string, event: string) => rules.handler({ event, user: { id: 'u' }, session: { positions: [position] }, input: { expense_finance_review_amount: 5 }, previous: { id } } as never);
    for (const event of ['beforeInsert', 'beforeUpdate', 'beforeDelete']) {
      for (const position of ['hr_employee', 'hr_finance_manager', 'hr_expense_accountant']) {
        await expect(as(position, event), `${position} ${event}`).rejects.toMatchObject({ status: 403, reason: 'keepers_only' });
      }
    }
    for (const position of ['platform_admin', 'org_owner', 'org_admin']) {
      await expect(as(position, 'beforeUpdate'), position).resolves.toBeUndefined();
      await expect(as(position, 'beforeDelete'), position).rejects.toMatchObject({ status: 403, reason: 'kept' });
    }
  });

  it('an administrator of the organization keeps it too, whoever created it, and a read-only Viewer reads nothing of it', async () => {
    const [{ id }] = (await ours()) as [Rec];
    const other = (await verify.rows(SETTING, { organization_id: 'org_of_another_company' }))[0]!.id;
    for (const role of ['admin', 'owner']) {
      const person = await signUpPerson(verify, `${role}@finance-amount.test`, { name: `Organization ${role}` });
      const [member] = await verify.rows('sys_member', { user_id: person.id });
      await systemUpdate(verify, 'sys_member', { id: member!.id, role });
      expect((await call(person.token, 'GET', `/data/${SETTING}`)).body.records.map((r: Rec) => r.id), role).toEqual([id]);
      expect((await call(person.token, 'PATCH', `/data/${SETTING}/${id}`, { expense_finance_review_amount: 50_000 })).status, role).toBe(200);
      expect((await call(person.token, 'POST', `/data/${SETTING}`, { expense_finance_review_amount: 7 })).status, role).toBe(409);
      expect((await call(person.token, 'GET', `/data/${SETTING}/${other}`)).status, role).toBe(404);
      // Nor does one create it for a third company.
      const abroad = await call(person.token, 'POST', `/data/${SETTING}`, { expense_finance_review_amount: 7, organization_id: 'org_third' });
      expect((await verify.rows(SETTING, { organization_id: 'org_third' })), `${role} ${JSON.stringify(abroad)}`).toEqual([]);
      expect((await call(person.token, 'PATCH', `/data/${SETTING}/${other}`, { expense_finance_review_amount: 9 })).status, role).toBeGreaterThanOrEqual(403);
      expect((await call(person.token, 'DELETE', `/data/${SETTING}/${id}`)).status, role).toBe(403);
    }
    // The platform's administrator, who in the organization is a member and nothing else.
    const platform = await signUpPerson(verify, 'platform@finance-amount.test', { name: 'Platform administrator', permissionSets: ['admin_full_access'] });
    expect((await verify.contextFor(platform.token)).positions).toEqual(expect.arrayContaining(['platform_admin', 'org_member']));
    expect((await call(platform.token, 'GET', `/data/${SETTING}`)).body.records.map((r: Rec) => r.id)).toContain(id);
    expect((await call(platform.token, 'PATCH', `/data/${SETTING}/${id}`, { expense_finance_review_amount: 50_000 })).status).toBe(200);
    expect((await call(platform.token, 'POST', `/data/${SETTING}`, { expense_finance_review_amount: 7 })).status).toBe(409);

    // 200 and not 403: the Viewer set reaches the object, and the last rule leaves it no record.
    const viewer = await signUpPerson(verify, 'viewer@finance-amount.test', { name: 'Viewer', permissionSets: ['viewer_readonly'] });
    // In this organization neither a member nor an administrator.
    const delegate = await signUpPerson(verify, 'delegate@finance-amount.test', { name: 'Delegate', permissionSets: ['viewer_readonly'] });
    const [membership] = await verify.rows('sys_member', { user_id: delegate.id });
    await systemUpdate(verify, 'sys_member', { id: membership!.id, role: 'delegated_admin' });
    expect((await verify.contextFor(delegate.token)).positions).not.toContain('org_member');
    for (const [name, { token }] of Object.entries({ viewer, delegate })) {
      const list = await call(token, 'GET', `/data/${SETTING}`);
      expect([list.status, list.body.records], name).toEqual([200, []]);
      expect((await call(token, 'GET', `/data/${SETTING}/${id}`)).status, name).toBeGreaterThanOrEqual(403);
      expect((await call(token, 'PATCH', `/data/${SETTING}/${id}`, { expense_finance_review_amount: 5 })).status, name).toBe(403);
    }
    expect((await ours()).map((r) => r.expense_finance_review_amount)).toEqual([50_000]);
    expect((await verify.rows(SETTING, { id: other }))[0]!.expense_finance_review_amount).toBe(1);
  });

  it('administrators and HR are offered HR Settings in the menu, and nobody else', () => {
    const entry = HotHrApp.navigation!.find((item) => item.id === 'nav_settings') as Rec;
    const offered = (positions: string[]) => conditionHolds(verify, String(entry.visible.source).replaceAll('current_user', 'vars.reader'), { reader: { positions } });
    for (const position of ['platform_admin', 'org_owner', 'org_admin', 'hr_specialist']) expect(offered([position, 'everyone']), position).toBe(true);
    for (const position of ['org_member', 'hr_employee', 'hr_finance_manager', 'hr_expense_accountant']) expect(offered([position, 'everyone']), position).toBe(false);
  });

  it('a second one and a deletion are refused, to an administrator too', async () => {
    const [{ id }] = (await ours()) as [Rec];
    const second = await call(admin, 'POST', `/data/${SETTING}`, { expense_finance_review_amount: 7 });
    expect([second.status, second.body.userMessage ?? second.body.error]).toEqual([409, 'The HR settings exist already. Open them and change them there.']);
    const gone = await call(admin, 'DELETE', `/data/${SETTING}/${id}`);
    expect(gone.status).toBe(403);
    expect(gone.body.userMessage ?? gone.body.error).toBe('The HR settings are not deleted. Open them and change what they say instead.');
    expect((await ours()).map((r) => r.expense_finance_review_amount)).toEqual([50_000]);
  });
});

describe('the amount that the company set', () => {
  it('50,000: 2,000 is approved by the manager alone, and 50,000 goes to finance', async () => {
    expect([await afterManager(await send(2000)), await afterManager(await send(50_000))]).toEqual(['approved', 'finance']);
  });

  it('a report keeps the amount it was sent with; recalled and sent again, it takes the one of then', async () => {
    await set(2000);
    const [waits, again] = [await send(3000), await send(3000)];
    await set(50_000);
    expect(await afterManager(waits)).toBe('finance');
    await decide(who.employee, again, 'recall');
    expect((await call(who.employee.token, 'PATCH', `/data/${REPORT}/${again}`, { status: 'submitted' })).status).toBe(200);
    expect((await report(again)).finance_review_amount).toBe(50_000);
    expect(await afterManager(again)).toBe('approved');
  });

  it('0: a report of 1 goes to finance', async () => {
    await set(0);
    const id = await send(1);
    expect((await report(id)).finance_review_amount).toBe(0);
    expect(await afterManager(id)).toBe('finance');
  });

  // A read-only field: the platform drops what is sent for it and keeps what is stored.
  it('nobody writes the amount on a report, in a draft or when sending it', async () => {
    await set(2000);
    const id = await send(3000);
    await decide(who.employee, id, 'recall');
    for (const [name, token] of [...Object.entries(who).map(([n, p]) => [n, p.token] as const), ['admin', admin] as const]) {
      await call(token, 'PATCH', `/data/${REPORT}/${id}`, { finance_review_amount: 1_000_000 });
      expect((await report(id)).finance_review_amount, name).toBe(2000);
    }
    await call(who.employee.token, 'PATCH', `/data/${REPORT}/${id}`, { status: 'submitted', finance_review_amount: 1_000_000 });
    expect((await report(id)).finance_review_amount).toBe(2000);
  });
});

it('each Finance Manager is told of every change, with the old and the new amount, and nobody else', async () => {
  // Saved again with the same amount: no change, and no notice.
  await set(2000);
  const told = await notices(who.finance);
  const keep = 'An administrator changed the total from which a Finance Manager decides too.';
  const words = (before: string, after: string) => `You decide on expense reports from ${after} ${keep} Before: ${before}. Now: ${after}. Reports already submitted keep the amount they were sent with.`;
  expect(told).toEqual([
    words('2,000.00', '50,000.00'), words('50,000.00', '40,000.00'), words('40,000.00', '50,000.00'), words('50,000.00', '2,000.00'), words('2,000.00', '50,000.00'), words('50,000.00', '0.00'), words('0.00', '2,000.00'),
  ]);
  expect(await notices(who.finance2)).toEqual(told);
  for (const name of ['employee', 'manager', 'former', 'elsewhere', 'accountant', 'hr'] as const) expect(await notices(who[name]), name).toEqual([]);
  // They may not read the record, so the notice has no link to it.
  const mine = (await verify.rows('sys_inbox_message', { user_id: who.finance.id })).filter((m) => String(m.title).includes('decide on expense reports from'));
  expect(mine.map((m) => m.action_url || null)).toEqual(told.map(() => null));
});
