// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { beforeAll, expect, it } from 'vitest';
import { MCPServerPlugin } from '@objectstack/mcp';
import { bootStackOnce, type VerifyStack } from '@objectstack/verify';
import artifact from '../objectstack.config';
import { BOOT, signUpPerson, type Person } from './helpers/verify-stack';

/**
 * ═══ The worked example of phase 3 (docs/phases/03/design.md) ═══
 *
 * Its people, its four expenses and its steps 1 to 7 in their order. The numbers
 * are the design's. Sam and Ana have no account, and Mark is the manager of both.
 * Its dates are a month earlier here, because an expense dated in the future is refused (#147).
 */
type Rec = Record<string, any>;
interface Answer { status: number; body: Rec }

let verify: VerifyStack;
let admin: string;
const who: Record<string, Person> = {};
const record: Record<string, string> = {};
/** The reports by the person they pay. */
const report: Record<string, string> = {};

const call = async (as: string, method: string, path: string, body?: Rec): Promise<Answer> => {
  const res = await verify.apiAs(as === 'Admin' ? admin : who[as]!.token, method, path, body);
  return { status: res.status, body: (await res.json().catch(() => ({}))) as Rec };
};
const ok = async (...args: Parameters<typeof call>): Promise<Rec> => {
  const { status, body } = await call(...args);
  expect(status, JSON.stringify([args, body])).toBeLessThan(300);
  return body;
};
const settle = (): Promise<void> => new Promise((r) => setTimeout(r, 300));
const stored = async (object: string, id: string): Promise<Rec> => (await verify.rows(object, { id }))[0]!;
const enter = (as: string, worker: string | null, name: string, expense_date: string, amount: number): Promise<Answer> =>
  call(as, 'POST', '/data/hr_expense', { name, expense_date, amount, category: 'travel', ...(worker ? { filed_for: record[worker] } : {}) });
const expense = async (...args: Parameters<typeof enter>): Promise<string> => {
  const { status, body } = await enter(...args);
  expect(status, JSON.stringify(body)).toBe(201);
  return String(body.id);
};
const submit = async (as: string, expenses: string[]): Promise<Answer> => {
  const sent = await call(as, 'POST', '/actions/hr_expense/submit_for_reimbursement', { params: { _selectedIds: expenses } });
  await settle();
  return sent;
};
const reportOf = async (expenseId: string): Promise<string> => String((await stored('hr_expense', expenseId)).hr_expense_report ?? '');
const pending = async (id: string): Promise<Rec> => (await verify.rows('sys_approval_request', { record_id: id, status: 'pending' }))[0]!;
const asked = async (id: string): Promise<string[]> => {
  const slots = String((await pending(id)).pending_approvers ?? '');
  return Object.keys(who).filter((name) => slots.includes(who[name]!.id));
};
const approve = async (as: string, id: string): Promise<number> => {
  const { status } = await call(as, 'POST', `/approvals/requests/${(await pending(id)).id}/approve`, { comment: 'Fine.' });
  await settle();
  return status;
};
/** What an assistant answers this person with: what they get back in all, and what is still owed to them. */
const owed = async (as: string): Promise<number[]> => {
  const [row] = await figures(as, 'hr_expense_payment', { measures: ['my_reimbursement_amount', 'my_unpaid_amount'] });
  return [Number(row?.my_reimbursement_amount ?? 0), Number(row?.my_unpaid_amount ?? 0)];
};
const figures = async (as: string, datasetName: string, selection: Rec): Promise<Rec[]> => {
  const response = await verify.api('/mcp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', Authorization: `Bearer ${who[as]!.token}` },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'query_dataset', arguments: { datasetName, selection } } }),
  });
  return JSON.parse(((await response.json()) as Rec).result.content[0].text).rows as Rec[];
};
/** The workers that "Workers I File For" lists for its reader. */
const filesFor = async (as: string): Promise<string[]> =>
  ((await ok(as, 'GET', `/data/hr_employee?filter=${encodeURIComponent(JSON.stringify([['expense_filer', '=', who[as]!.id]]))}`)).records as Rec[]).map((r) => r.name).sort();

beforeAll(async () => {
  verify = await bootStackOnce(artifact, { ...BOOT, extraPlugins: [...(BOOT.extraPlugins ?? []), new MCPServerPlugin()] });
  admin = await verify.signIn();
  const people: [string, string | null, ...string[]][] = [
    ['Omar', null, 'hr_finance_manager'], ['Dana', 'Omar', 'hr_specialist'], ['Mark', 'Omar'], ['Li', 'Mark'], ['Ruth', 'Omar', 'hr_expense_accountant'], ['Hana', null, 'hr_specialist'],
  ];
  for (const [name, manager, ...positions] of people) {
    who[name] = await signUpPerson(verify, `${name.toLowerCase()}@phase-3.test`, { name, positions: ['hr_employee', ...positions] });
    if (manager) await ok('Admin', 'POST', '/auth/admin/set-user-manager', { userId: who[name].id, managerId: who[manager]!.id });
  }
  for (const [i, name] of ['Omar', 'Dana', 'Mark', 'Li', 'Ruth', 'Sam', 'Ana', 'Tom'].entries()) {
    const person = who[name] ? { user: who[name].id } : { manager: who.Mark!.id };
    record[name] = String((await ok(name === 'Dana' ? 'Hana' : 'Dana', 'POST', '/data/hr_employee', { employee_number: String(1001 + i), name, hire_date: '2024-03-01', ...person })).id);
  }
  await ok('Dana', 'PATCH', `/data/hr_employee/${record.Sam}`, { expense_filer: who.Mark!.id });
  await ok('Dana', 'PATCH', `/data/hr_employee/${record.Ana}`, { expense_filer: who.Li!.id });
}, 120_000);

it('1: Mark submits three expenses once: 64.00 for himself and 60.50 for Sam, both to Omar', async () => {
  const train = await expense('Mark', null, 'Train to the supplier', '2026-12-11', 64);
  const gloves = await expense('Mark', 'Sam', 'Work gloves', '2026-12-12', 18.5);
  const bus = await expense('Mark', 'Sam', 'Bus to the site', '2026-12-13', 42);
  const sent = await submit('Mark', [train, gloves, bus]);
  expect([sent.status, sent.body.data?.count]).toEqual([200, 2]);
  [report.Mark, report.Sam] = [await reportOf(train), await reportOf(gloves)];
  expect(await reportOf(bus)).toBe(report.Sam);
  expect(await stored('hr_expense_report', report.Mark)).toMatchObject({ total_amount: 64, pay_to: 'Mark' });
  expect(await stored('hr_expense_report', report.Sam)).toMatchObject({ total_amount: 60.5, pay_to: 'Sam', filed_for: record.Sam });
  for (const id of [report.Mark, report.Sam]) expect(await asked(id)).toEqual(['Omar']);
});

it('4: Mark does not approve Sam\'s report, nor enter for Ana; Dana files for nobody', async () => {
  expect(await approve('Mark', report.Sam!)).toBe(403);
  expect((await enter('Mark', 'Ana', 'Taxi', '2026-12-12', 5)).status).toBe(403);
  expect((await call('Dana', 'PATCH', `/data/hr_employee/${record.Tom}`, { expense_filer: who.Dana!.id })).status).toBe(403);
});

it('2: Ana\'s hotel of 2,300.00 goes to Mark, then to Omar', async () => {
  const hotel = await expense('Li', 'Ana', 'Hotel, three weeks at the site', '2026-12-08', 2300);
  expect((await submit('Li', [hotel])).status).toBe(200);
  report.Ana = await reportOf(hotel);
  expect(await asked(report.Ana)).toEqual(['Mark']);
  expect(await approve('Mark', report.Ana)).toBe(200);
  expect(await asked(report.Ana)).toEqual(['Omar']);
});

it('3: Ruth has three reports to pay, 2,424.50, and nothing to Li', async () => {
  for (const name of ['Mark', 'Sam', 'Ana']) expect(await approve('Omar', report[name]!), name).toBe(200);
  const filter = encodeURIComponent(JSON.stringify([['status', '=', 'approved']]));
  const toPay = (await ok('Ruth', 'GET', `/data/hr_expense_report?filter=${filter}`)).records as Rec[];
  expect(Object.fromEntries(toPay.map((r) => [r.pay_to, r.reimbursable_amount]))).toEqual({ Mark: 64, Sam: 60.5, Ana: 2300 });
  expect(toPay).toHaveLength(3);
  expect(toPay.reduce((sum, r) => sum + Number(r.reimbursable_amount), 0)).toBe(2424.5);
  expect([await owed('Mark'), await owed('Li')], 'what is owed to a filer is their own alone').toEqual([[64, 64], [0, 0]]);
  await ok('Ruth', 'POST', `/actions/hr_expense_report/mark_expense_report_paid/${report.Sam}`, { params: { payment_date: '2027-01-02' } });
  expect((await stored('hr_expense_report', report.Sam!)).status).toBe('paid');
});

it('the figures by person and Filed For keep apart what Mark spent, Sam\'s under Mark and Ana\'s under Li (#102)', async () => {
  for (const [dataset, measure] of [['hr_expense_spend', 'expense_amount'], ['hr_expense_payment', 'reimbursement_amount']] as const) {
    const rows = await figures('Ruth', dataset, { measures: [measure], dimensions: ['person', 'filed_for'] });
    expect(rows.map((r) => [r.person, r.filed_for ?? 'own', r[measure]]).sort(), dataset).toEqual([['Li', 'Ana', 2300], ['Mark', 'Sam', 60.5], ['Mark', 'own', 64]]);
  }
});

it('5: Sam gets an account: the report of 30.00 goes on, the draft of 12.00 is deleted and entered by Sam', async () => {
  const draft = await expense('Mark', 'Sam', 'Tape', '2026-12-14', 12);
  const waiting = await expense('Mark', 'Sam', 'Helmet', '2026-12-14', 30);
  expect((await submit('Mark', [waiting])).status).toBe(200);
  expect(await filesFor('Mark')).toEqual(['Sam']);
  who.Sam = await signUpPerson(verify, 'sam@phase-3.test', { name: 'Sam', positions: ['hr_employee'] });
  await ok('Dana', 'PATCH', `/data/hr_employee/${record.Sam}`, { user: who.Sam.id });
  await settle();
  expect((await submit('Mark', [draft])).status).toBe(400);
  expect(await approve('Omar', await reportOf(waiting))).toBe(200);
  expect(await stored('hr_expense_report', await reportOf(waiting))).toMatchObject({ status: 'approved', pay_to: 'Sam' });
  await ok('Mark', 'DELETE', `/data/hr_expense/${draft}`);
  expect((await submit('Sam', [await expense('Sam', null, 'Tape', '2026-12-14', 12)])).status).toBe(200);
  expect(await filesFor('Mark')).toEqual([]);
  const seen = (await ok('Sam', 'GET', '/data/hr_expense')).records as Rec[];
  expect(seen.map((r) => r.name), 'and does not see what was filed for them').toEqual(['Tape']);
});

it('6: Dana names Ruth for Ana: Li still reads the report, enters none and does not open the record', async () => {
  await ok('Dana', 'PATCH', `/data/hr_employee/${record.Ana}`, { expense_filer: who.Ruth!.id });
  await settle();
  expect((await ok('Li', 'GET', `/data/hr_expense_report/${report.Ana}`)).record.total_amount).toBe(2300);
  expect((await enter('Li', 'Ana', 'Taxi', '2026-12-15', 5)).status).toBe(403);
  expect((await call('Li', 'GET', `/data/hr_employee/${record.Ana}`)).status).toBe(404);
});

it('7: Mark is switched off: a new report of Ruth for Ana goes to the finance managers at once', async () => {
  await ok('Admin', 'POST', '/auth/admin/ban-user', { userId: who.Mark!.id });
  const taxi = await expense('Ruth', 'Ana', 'Taxi', '2026-12-15', 5);
  expect((await submit('Ruth', [taxi])).status).toBe(200);
  expect(await asked(await reportOf(taxi))).toEqual(['Omar']);
});
