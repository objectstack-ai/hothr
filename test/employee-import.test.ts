// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import { beforeAll, expect, it } from 'vitest';
import type { VerifyStack } from '@objectstack/verify';
import { hothrStack, signUpPerson, type Person } from './helpers/verify-stack';

/**
 * The first list of employees comes from Excel (hothr#42): a row that is wrong is
 * reported by its number with a reason, and the others are saved.
 */
type Rec = Record<string, any>;
let verify: VerifyStack;
let workshop: string;
const who: Record<string, Person> = {};

const send = async (as: Person, rows: Rec[], more: Rec = {}): Promise<{ status: number; body: Rec }> => {
  const res = await verify.apiAs(as.token, 'POST', '/data/hr_employee/import', { format: 'json', rows, ...more });
  return { status: res.status, body: (await res.json()) as Rec };
};
const employees = async (prefix: string): Promise<Rec[]> => ((await verify.rows('hr_employee', {})) as Rec[]).filter((r) => String(r.employee_number).startsWith(prefix));
const list = (prefix: string): Rec[] => Array.from({ length: 20 }, (_, i) => ({
  employee_number: `${prefix}${String(i + 1).padStart(2, '0')}`, name: `Worker ${prefix}${i + 1}`, hire_date: '2025-05-01', department: 'Workshop', manager: 'boss@employee-import.test',
}));

beforeAll(async () => {
  verify = await hothrStack();
  const organization_id = String((await verify.contextFor(await verify.signIn())).tenantId);
  workshop = String((await verify.seed('sys_business_unit', [{ name: 'Workshop', kind: 'department', active: true, organization_id }]))[0]!.id);
  who.hr = await signUpPerson(verify, 'hr@employee-import.test', { name: 'Import Hr', positions: ['hr_employee', 'hr_specialist'] });
  who.boss = await signUpPerson(verify, 'boss@employee-import.test', { name: 'Import Boss', positions: ['hr_employee'] });
  who.finance = await signUpPerson(verify, 'finance@employee-import.test', { name: 'Import Finance', positions: ['hr_employee', 'hr_finance_manager'] });
  who.accountant = await signUpPerson(verify, 'accountant@employee-import.test', { name: 'Import Accountant', positions: ['hr_employee', 'hr_expense_accountant'] });
  who.nobody = await signUpPerson(verify, 'nobody@employee-import.test', { name: 'Import Nobody' });
}, 120_000);

const failed = (body: Rec): unknown[] => (body.results as Rec[]).filter((r) => !r.ok).map((r) => [r.row, r.field, r.code]);

it('20 rows with one wrong number: that row is reported, in the preview and on saving, and 19 are saved', async () => {
  const rows = list('A');
  rows[12]!.employee_number = 'A05';
  for (const dryRun of [true, false]) {
    const { status, body } = await send(who.hr!, rows, { dryRun });
    expect(status, JSON.stringify(body)).toBe(200);
    expect([body.total, body.ok, body.errors]).toEqual([20, 19, 1]);
    expect(failed(body)).toEqual([[13, 'employee_number', 'UNIQUE_VIOLATION']]);
    expect(await employees('A'), dryRun ? 'the preview saves nothing' : 'saved').toHaveLength(dryRun ? 0 : 19);
  }
  const saved = await employees('A');
  expect(saved.every((r) => r.manager === who.boss!.id && r.department === workshop && r.status === 'active' && r.employment_type === 'full_time' && !r.user && !r.owner_id)).toBe(true);
  const details = (await verify.rows('hr_employee_private', {})) as Rec[];
  expect(saved.every((r) => details.some((d) => d.employee === r.id)), 'each has private details').toBe(true);
});

it('the rules of Account hold for every row, and a wrong value names its column', async () => {
  const row = (employee_number: string, more: Rec): Rec => ({ employee_number, name: employee_number, hire_date: '2025-05-01', ...more });
  const { body } = await send(who.hr!, [
    row('B1', { user: 'boss@employee-import.test', department: 'Workshop' }),
    row('B2', { user: 'hr@employee-import.test' }),
    row('B3', { user: 'boss@employee-import.test' }),
    row('B4', { manager: 'Nobody' }),
    row('B5', { hire_date: '2025-13-45' }),
    row('B6', { employment_type: 'Part-time' }),
    row('', { name: 'No number' }),
    row('B8', { status: 'Left' }),
  ]);
  expect(failed(body)).toEqual([
    [2, undefined, 'FORBIDDEN'], [3, 'user', 'UNIQUE_VIOLATION'], [4, 'manager', 'reference_not_found'], [5, 'hire_date', 'invalid_date'],
    [7, 'employee_number', 'required'], [8, 'last_day', 'required'],
  ]);
  const saved = Object.fromEntries((await employees('B')).map((r) => [r.employee_number, r]));
  expect(Object.keys(saved).sort()).toEqual(['B1', 'B6']);
  expect([saved.B1!.owner_id, saved.B1!.department ?? null], 'theirs, with the department of the user and not of the file').toEqual([who.boss!.id, null]);
  expect(saved.B6!.employment_type).toBe('part_time');
});

it('the rules of Filer hold for every row', async () => {
  const row = (employee_number: string, more: Rec): Rec => ({ employee_number, name: employee_number, hire_date: '2025-05-01', ...more });
  // The boss is on record B1 since the test above.
  const rows = [
    row('D1', { expense_filer: 'boss@employee-import.test' }),
    row('D2', { expense_filer: 'hr@employee-import.test' }),
    row('D3', { expense_filer: 'nobody@employee-import.test' }),
    row('D4', { user: 'nobody@employee-import.test', expense_filer: 'boss@employee-import.test' }),
  ];
  expect(failed((await send(who.hr!, rows, { dryRun: true })).body), 'found on saving only, as the manual says').toEqual([]);
  const { body } = await send(who.hr!, rows);
  expect(failed(body)).toEqual([[2, undefined, 'FORBIDDEN'], [3, undefined, 'CONFLICT'], [4, undefined, 'CONFLICT']]);
  expect((await employees('D')).map((r) => [r.employee_number, r.expense_filer])).toEqual([['D1', who.boss!.id]]);
});

it('nobody else imports employees, new ones or changes', async () => {
  for (const as of ['boss', 'finance', 'accountant', 'nobody']) {
    const created = await send(who[as]!, list('C'));
    expect([created.body.ok, (created.body.results as Rec[]).every((r) => r.code === 'PERMISSION_DENIED')], as).toEqual([0, true]);
    // Finance reads these records, so the row finds its record and only the right to change it is missing.
    const changed = await send(who[as]!, [{ employee_number: 'A01', job_title: 'Changed' }], { writeMode: 'update', matchFields: ['employee_number'] });
    expect([as, changed.body.ok ?? 0, changed.body.updated ?? 0]).toEqual([as, 0, 0]);
    if (as === 'finance' || as === 'accountant') expect(failed(changed.body), as).toEqual([[1, undefined, 'PERMISSION_DENIED']]);
  }
  expect(await employees('C')).toEqual([]);
  expect((await employees('A')).filter((r) => r.job_title)).toEqual([]);
  const { body } = await send(who.hr!, [{ employee_number: 'A01', job_title: 'Changed' }], { writeMode: 'update', matchFields: ['employee_number'] });
  expect(body.updated, 'HR can').toBe(1);
});
