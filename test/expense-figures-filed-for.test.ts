// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { beforeAll, describe, expect, it } from 'vitest';
import { MCPServerPlugin } from '@objectstack/mcp';
import { bootStackOnce, type VerifyStack } from '@objectstack/verify';
import artifact from '../objectstack.config';
import { ExpenseSpendDataset, ExpensePaymentDataset } from '../src/expense/datasets/index';
import { BOOT, signUpPerson, systemUpdate, type Person } from './helpers/verify-stack';

/**
 * Whose money a figure shows when it was filed for a worker (hothr#102). The numbers are those of
 * the example in the manual, `hr_expense_figures`: Li in the Office files 500.00 for Ana, who works
 * in the Workshop, and 80.00 of their own.
 */
type Rec = Record<string, any>;

let verify: VerifyStack;
const who: Record<string, Person> = {};
const unit: Record<string, string> = {};
let ana: string;

const call = async (as: string, method: string, path: string, body?: Rec): Promise<{ status: number; body: Rec }> => {
  const res = await verify.apiAs(who[as]!.token, method, path, body);
  return { status: res.status, body: (await res.json().catch(() => ({}))) as Rec };
};
const ok = async (...args: Parameters<typeof call>): Promise<Rec> => {
  const { status, body } = await call(...args);
  expect(status, JSON.stringify([args, body])).toBeLessThan(300);
  return body;
};
const figures = async (as: string, dimensions: string[], locale = 'en'): Promise<Rec> => {
  const response = await verify.api('/mcp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', 'Accept-Language': locale, Authorization: `Bearer ${who[as]!.token}` },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'query_dataset', arguments: { datasetName: 'hr_expense_spend', selection: { measures: ['expense_amount'], dimensions } } } }),
  });
  const { result } = (await response.json()) as Rec;
  expect(result.isError, JSON.stringify(result)).toBeFalsy();
  return JSON.parse(result.content[0].text) as Rec;
};
const rowsOf = async (as: string, ...dimensions: string[]): Promise<unknown[]> =>
  ((await figures(as, dimensions)).rows as Rec[]).map((r) => [...dimensions.map((d) => r[d] ?? 'own'), r.expense_amount]).sort();

beforeAll(async () => {
  verify = await bootStackOnce(artifact, { ...BOOT, extraPlugins: [...(BOOT.extraPlugins ?? []), new MCPServerPlugin()] });
  for (const [name, ...positions] of [['Dana', 'hr_specialist'], ['Max'], ['Li'], ['Wes'], ['Ruth', 'hr_expense_accountant']] as string[][]) {
    who[name!] = await signUpPerson(verify, `${name!.toLowerCase()}@filed-for.test`, { name: name!, positions: ['hr_employee', ...positions] });
  }
  const organization_id = (await verify.contextFor(who.Dana!.token)).tenantId;
  for (const name of ['Office', 'Workshop', 'Warehouse']) {
    const [row] = await verify.seed('sys_business_unit', [{ name, kind: 'department', active: true, organization_id }]);
    unit[name] = String(row!.id);
  }
  await verify.seed('sys_business_unit_member', [{ business_unit_id: unit.Office, user_id: who.Li!.id, is_primary: true }]);
  // Max approves what Li files, and is not the manager of Ana.
  await systemUpdate(verify, 'sys_user', { id: who.Li!.id, manager_id: who.Max!.id });
  await ok('Dana', 'POST', '/data/hr_employee', { employee_number: 'F1', name: 'Li', hire_date: '2025-01-06', user: who.Li!.id });
  // Li is Ana's manager too, so the report goes on to Li's own manager.
  ana = String((await ok('Dana', 'POST', '/data/hr_employee', {
    employee_number: 'F2', name: 'Ana', hire_date: '2025-01-06', manager: who.Li!.id, expense_filer: who.Li!.id, department: unit.Workshop,
  })).id);
  const ids: string[] = [];
  for (const [amount, extra] of [[500, { filed_for: ana }], [80, {}]] as [number, Rec][]) {
    ids.push(String((await ok('Li', 'POST', '/data/hr_expense', { name: `Filed ${amount}`, expense_date: '2026-12-02', category: 'other', amount, ...extra })).id));
  }
  await ok('Li', 'POST', '/actions/hr_expense/submit_for_reimbursement', { params: { _selectedIds: ids } });
  await new Promise((r) => setTimeout(r, 300));
  const waiting = await verify.rows('sys_approval_request', { status: 'pending' });
  expect(waiting).toHaveLength(2);
  for (const { id } of waiting) await ok('Max', 'POST', `/approvals/requests/${id}/approve`, { comment: 'Fine.' });
  await new Promise((r) => setTimeout(r, 300));
}, 120_000);

describe('the example of the manual', () => {
  const split = [['Office', 'Ana', 500], ['Office', 'own', 80]];

  it('the Office has 580.00 and the Workshop nothing; Filed For tells 80.00 and 500.00 apart', async () => {
    expect(await rowsOf('Ruth', 'department')).toEqual([['Office', 580]]);
    expect(await rowsOf('Ruth', 'person')).toEqual([['Li', 580]]);
    expect(await rowsOf('Ruth', 'department', 'filed_for')).toEqual(split);
  });

  it('the row without a worker is named, in the reader\'s language', async () => {
    const label = async (locale: string): Promise<string> => ((await figures('Ruth', ['filed_for'], locale)).fields as Rec[]).find((f) => f.name === 'filed_for')!.nullLabel;
    expect([await label('en'), await label('zh-CN'), await label('ja-JP'), await label('es-ES')]).toEqual(['Own expenses', '本人的费用', '本人の経費', 'Gastos propios']);
  });

  it('Ana moves to the Warehouse, and no number by department changes', async () => {
    await ok('Dana', 'PATCH', `/data/hr_employee/${ana}`, { department: unit.Warehouse });
    expect(await rowsOf('Ruth', 'department', 'filed_for')).toEqual(split);
  });
});

// PLATFORM-GAP objectstack-ai/objectstack#48227: the split shows Max the id of Ana's record and not the name, so
// the name is not asserted.
it('an approver who may not open the worker\'s record has both amounts, and reads the name on the expense', async () => {
  expect((await call('Max', 'GET', `/data/hr_employee/${ana}`)).status, 'anti-phantom: the record is closed to them').toBe(404);
  const expenses = (await ok('Max', 'GET', '/data/hr_expense?expand=filed_for')).records as Rec[];
  expect(expenses.map((r) => r.filed_for?.name ?? 'own').sort()).toEqual(['Ana', 'own']);
  const { rows } = await figures('Max', ['filed_for']);
  expect((rows as Rec[]).map((r) => r.expense_amount).sort()).toEqual([500, 80]);
});

it('Person does not claim to be who spent the money: that is Filed For, for a worker', () => {
  for (const dataset of [ExpenseSpendDataset, ExpensePaymentDataset]) {
    const person = dataset.dimensions.find((d) => d.name === 'person');
    expect(person, dataset.name).toBeDefined();
    expect(JSON.stringify(person), dataset.name).not.toMatch(/spent by/i);
  }
});
