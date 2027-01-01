// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import { describe, it, expect, beforeAll } from 'vitest';
import type { VerifyStack } from '@objectstack/verify';
import stack, { type AnyRec } from './helpers/composed-stack';
import { hothrStack, signUpPerson, systemUpdate, type Person } from './helpers/verify-stack';

/**
 * Who takes a list out of HotHR as a file (hothr#57). Finance checks a month in Excel:
 * the Finance Manager and the Expense Accountant export expenses, expense reports and
 * travel requests; HR exports the employees (`test/employee-record.test.ts` has what that
 * file holds). Nobody else exports anything.
 */

const EXPORTS: Record<string, string[]> = {
  hr_employee: [],
  hr_expense_accountant: ['hr_expense', 'hr_expense_report', 'hr_expense_request'],
  hr_finance_manager: ['hr_expense', 'hr_expense_report', 'hr_expense_request'],
  hr_specialist: ['hr_employee'],
};

let verify: VerifyStack;
const person: Record<string, Person> = {};
const objects = ((stack as AnyRec).objects as AnyRec[]).map((o) => String(o.name)).sort();

const download = (who: Person | string, object: string, format: string): Promise<Response> =>
  verify.apiAs(typeof who === 'string' ? who : who.token, 'GET', `/data/${object}/export?format=${format}`);
const exported = async (who: Person, object: string): Promise<AnyRec[]> => {
  const res = await download(who, object, 'json');
  expect(res.status, object).toBe(200);
  return (await res.json()) as AnyRec[];
};
const listed = async (who: Person, object: string): Promise<AnyRec[]> =>
  ((await (await verify.apiAs(who.token, 'GET', `/data/${object}?limit=200`)).json()) as AnyRec).records;

beforeAll(async () => {
  verify = await hothrStack();
  for (const position of Object.keys(EXPORTS)) {
    person[position] = await signUpPerson(verify, `${position}@expense-export.test`, { name: position, positions: [...new Set(['hr_employee', position])] });
  }
  person.nobody = await signUpPerson(verify, 'nobody@expense-export.test', { name: 'No Position' });
  person.manager = await signUpPerson(verify, 'manager@expense-export.test', { name: 'Export Manager', positions: ['hr_employee'] });
  await systemUpdate(verify, 'sys_user', { id: person.hr_employee!.id, manager_id: person.manager.id });
  // Two people's figures, one report waiting for the manager, one trip.
  const as = { as: person.hr_employee!.token };
  const taxi = (await verify.hooks.run('hr_expense', 'insert', { name: 'Export taxi', expense_date: '2026-11-02', category: 'travel', amount: 41.25 }, as)) as AnyRec;
  await verify.actions.run('hr_expense', 'submit_for_reimbursement', { ...as, recordId: taxi.id });
  await verify.hooks.run('hr_expense', 'insert', { name: 'Export hotel', expense_date: '2026-11-03', category: 'travel', amount: 300 }, { as: person.manager.token });
  await verify.hooks.run('hr_expense_request', 'insert', {
    name: 'Export trip', destination: 'Lisbon', start_date: '2026-12-01', end_date: '2026-12-03', estimated_amount: 1234.5,
  }, as);
}, 180_000);

describe('who exports what (hothr#57)', () => {
  it('every object that a permission set lets somebody export', () => {
    const sets = (stack as AnyRec).permissions as AnyRec[];
    const granted = Object.fromEntries(sets.map((set) => [set.name, Object.entries(set.objects as AnyRec)
      .filter(([, grant]) => (grant as AnyRec).allowExport).map(([object]) => object).sort()]));
    expect(granted).toEqual({ ...EXPORTS, hr_user: [] });
    const given = ((stack as AnyRec).positions as AnyRec[]).map((p) => [p.name, p.permissionSets]);
    expect(Object.fromEntries(given), 'a position hands out its own set').toEqual(Object.fromEntries(Object.keys(EXPORTS).map((p) => [p, [p]])));
  });

  it('the API exports that and refuses the rest, of every object of the app, to an administrator as well', async () => {
    const admin = await verify.signIn();
    const everybody: [string, Person | string, string[]][] = [
      ...Object.entries(EXPORTS).map(([p, may]): [string, Person, string[]] => [p, person[p]!, may]),
      ['manager', person.manager!, []], ['nobody', person.nobody!, []], ['admin', admin, []],
    ];
    for (const [name, who, may] of everybody) {
      for (const format of ['xlsx', 'csv', 'json']) {
        const open: string[] = [];
        for (const object of objects) {
          const { status } = await download(who, object, format);
          if (status === 200) open.push(object);
          else expect(status, `${name}: ${object}.${format}`).toBe(403);
        }
        expect(open, `${name}: ${format}`).toEqual(may);
      }
    }
  });

  it('for finance the file holds the rows and the amounts of the list', async () => {
    for (const position of ['hr_finance_manager', 'hr_expense_accountant']) {
      const who = person[position]!;
      for (const [object, field, expected] of [
        ['hr_expense', 'amount', { 'Export taxi': 41.25, 'Export hotel': 300 }],
        ['hr_expense_report', 'total_amount', undefined],
        ['hr_expense_request', 'estimated_amount', { 'Export trip': 1234.5 }],
      ] as const) {
        const key = (rows: AnyRec[]): unknown => rows.map((row) => [row.name, Number(row[field])]).sort();
        const file = await exported(who, object);
        expect(key(file), `${position}: ${object}`).toEqual(key(await listed(who, object)));
        if (expected) expect(Object.fromEntries(key(file) as [string, number][])).toEqual(expected);
        else expect(file.map((row) => Number(row[field]))).toEqual([41.25]);
      }
    }
  });

  it('the CSV that the menu offers names people and not their ids', async () => {
    const csv = async (object: string, fields: string): Promise<string[]> => {
      const res = await verify.apiAs(person.hr_expense_accountant!.token, 'GET', `/data/${object}/export?format=csv&fields=${fields}`);
      expect(res.status).toBe(200);
      return (await res.text()).replace(/^\uFEFF/, '').trim().split(/\r?\n/).slice(1).sort();
    };
    expect(await csv('hr_expense', 'name,owner_id,amount')).toEqual(['Export hotel,Export Manager,300', 'Export taxi,hr_employee,41.25']);
    expect(await csv('hr_expense_report', 'owner_id,total_amount')).toEqual(['hr_employee,41.25']);
    expect(await csv('hr_expense_request', 'name,owner_id,estimated_amount')).toEqual(['Export trip,hr_employee,1234.5']);
  });
});
