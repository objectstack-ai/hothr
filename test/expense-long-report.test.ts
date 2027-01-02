// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { VerifyStack } from '@objectstack/verify';
import type { AnyRec } from './helpers/composed-stack';
import { hothrStack, signUpPerson, type Person } from './helpers/verify-stack';

/**
 * A long report is submitted in as few writes as a short one (#39). Each write of an
 * expense adds up its report again, and until the submit ends nobody else gets a
 * report number, so 100 writes held up everybody who submitted meanwhile.
 */
let verify: VerifyStack;
let employee: Person;
let finance: Person;
let driver: AnyRec;

beforeAll(async () => {
  verify = await hothrStack();
  await verify.signIn();
  employee = await signUpPerson(verify, 'employee@long-report.test', { name: 'Long Employee', positions: ['hr_employee'] });
  finance = await signUpPerson(verify, 'finance@long-report.test', { name: 'Long Finance', positions: ['hr_finance_manager'] });
  driver = verify.kernel.getService<AnyRec>('objectql').getDriverForObject('hr_expense');
}, 180_000);
afterEach(() => {
  vi.restoreAllMocks();
});

const expenses = async (count: number): Promise<string[]> => {
  const ids: string[] = [];
  for (let i = 0; i < count; i++) {
    ids.push((await verify.hooks.run('hr_expense', 'insert', { name: `Long ${i}`, expense_date: '2026-12-02', category: 'travel', amount: 10.01 }, { as: employee.token })).id);
  }
  return ids;
};
const submit = async (ids: string[]): Promise<string> => {
  const res = await verify.apiAs(employee.token, 'POST', '/actions/hr_expense/submit_for_reimbursement', { params: { _selectedIds: ids } });
  expect(res.status, await res.clone().text()).toBe(200);
  return (await verify.rows('hr_expense', { id: ids[0]! }))[0]!.hr_expense_report;
};
const lines = (report: string): Promise<AnyRec[]> => verify.rows('hr_expense', { hr_expense_report: report });

describe('a long expense report (#39)', () => {
  it('is submitted, and approved, without writing its expenses one by one; each has its own history', async () => {
    const ids = await expenses(12);
    const [one, many] = [vi.spyOn(driver, 'update'), vi.spyOn(driver, 'updateMany')];
    const writes = (): number => [...one.mock.calls, ...many.mock.calls].filter(([object]) => object === 'hr_expense').length;
    const report = await submit(ids);
    expect(writes(), 'linked, and moved to Submitted').toBeGreaterThan(0);
    expect(writes()).toBeLessThan(12);
    expect((await lines(report)).map((line) => line.status)).toEqual(Array(12).fill('submitted'));
    expect((await verify.rows('hr_expense_report', { id: report }))[0]).toMatchObject({ status: 'submitted', total_amount: 120.12 });

    const before = writes();
    const [request] = await verify.rows('sys_approval_request', { record_id: report, status: 'pending' });
    expect((await verify.apiAs(finance.token, 'POST', `/approvals/requests/${request!.id}/approve`, { comment: 'ok' })).status).toBe(200);
    expect(writes() - before).toBeLessThan(12);
    expect((await lines(report)).map((line) => line.status)).toEqual(Array(12).fill('approved'));
    for (const id of ids) {
      const linked = (await verify.rows('sys_audit_log', { object_name: 'hr_expense', record_id: id })).filter((entry) => JSON.stringify(entry).includes(report));
      expect(linked.length, id).toBeGreaterThan(0);
    }
  });

  it('takes expenses that change differently, each with its own values', async () => {
    const ids = await expenses(4);
    await driver.update('hr_expense', ids[1], { paid_by: null });
    await driver.update('hr_expense', ids[2], { paid_by: 'company' });
    await driver.update('hr_expense', ids[3], { status: 'rejected' });
    const report = await submit(ids);
    const byId = new Map((await lines(report)).map((line) => [line.id, [line.status, line.paid_by]]));
    expect(ids.map((id) => byId.get(id))).toEqual([
      ['submitted', 'employee'], ['submitted', 'employee'], ['submitted', 'company'], ['submitted', 'employee'],
    ]);
  });

  it('keeps the receipt number and the signs of each expense (#58)', async () => {
    const ids = await expenses(4);
    const number = async (id: string, receipt_number: string) =>
      expect((await verify.apiAs(employee.token, 'PATCH', `/data/hr_expense/${id}`, { receipt_number })).status).toBe(200);
    await number(ids[0]!, 'Long 1');
    await number(ids[1]!, 'long2');
    await number(ids[2]!, 'LONG 2');
    await driver.update('hr_expense', ids[0], { receipt_count: 1 });
    const report = await submit(ids);
    const signs = new Map((await lines(report)).map((line) => [line.id, [line.receipt_key ?? null, Boolean(line.receipt_number_repeated), Boolean(line.no_receipt)]]));
    expect(ids.map((id) => signs.get(id))).toEqual([
      ['LONG1', false, false], ['LONG2', true, true], ['LONG2', true, true], [null, false, true],
    ]);
  });
});
