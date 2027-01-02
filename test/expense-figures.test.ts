// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import { beforeAll, describe, expect, it } from 'vitest';
import { bootStackOnce, type VerifyStack } from '@objectstack/verify';
import { MCPServerPlugin } from '@objectstack/mcp';
import artifact from '../objectstack.config';
import { BOOT, signUpPerson, systemUpdate, type Person } from './helpers/verify-stack';

type Rec = Record<string, any>;

/**
 * The expense figures (docs/phases/05/design.md), asked through the MCP door as
 * the people of its demo company. ⛔ The numbers are written by hand from the
 * design's "Expected numbers", never read from the app.
 *
 * Each report goes through the app as the people do, and the system moves only
 * its dates of submission and approval back afterwards.
 */
const SPEND = 'hr_expense_spend';
const PAYMENT = 'hr_expense_payment';
const MEASURES: Record<string, string> = {
  expense_amount: SPEND, travel_amount: SPEND, pending_amount: SPEND,
  reimbursement_amount: PAYMENT, unpaid_amount: PAYMENT, paid_amount: PAYMENT, unpaid_report_count: PAYMENT, pending_report_count: PAYMENT,
  my_reimbursement_amount: PAYMENT, my_unpaid_amount: PAYMENT,
};
const DECEMBER = ['2026-12-01', '2026-12-31'];

let stack: VerifyStack;
const people: Record<string, Person> = {};
const reportIds: Record<string, string> = {};

const PEOPLE: [key: string, name: string, department: string | null, position: string | null][] = [
  ['zheng', '郑敏', 'finance', 'hr_finance_manager'],
  ['he', '何静', 'admin', 'hr_expense_accountant'],
  ['xu', '许诺', 'finance', 'hr_employee'],
  ['zhou', '周宁', 'sales', 'hr_employee'],
  ['lin', '林晓', 'sales', 'hr_employee'],
  ['ma', '马力', 'admin', 'hr_employee'],
  ['wu', '吴桐', 'rd', 'hr_employee'],
  ['chen', '陈默', 'testing', 'hr_employee'],
  ['sun', '孙悦', 'admin', 'hr_employee'],
  ['qian', '钱程', null, null],
];

type Line = [category: string, amount: number, paidBy: 'employee' | 'company', spent: string];
type Report = { owner: string; status: string; approver?: string; submitted?: string; approved?: string; paid?: string; lines: Line[] };
const REPORTS: Record<string, Report> = {
  R1: { owner: 'lin', status: 'paid', approver: 'zhou', submitted: '2026-12-01', approved: '2026-12-03', paid: '2026-12-10', lines: [['travel', 800, 'employee', '2026-11-18'], ['lodging', 1200, 'company', '2026-11-18'], ['meals', 150.5, 'employee', '2026-11-19']] },
  R2: { owner: 'lin', status: 'approved', approver: 'zhou', submitted: '2026-12-20', approved: '2026-12-21', lines: [['travel', 320, 'employee', '2026-12-12'], ['meals', 86, 'employee', '2026-12-12']] },
  R3: { owner: 'zhou', status: 'paid', submitted: '2026-12-15', approved: '2026-12-18', paid: '2026-12-28', lines: [['lodging', 980, 'employee', '2026-12-05'], ['travel', 460, 'employee', '2026-12-06']] },
  R4: { owner: 'lin', status: 'submitted', approver: 'zhou', submitted: '2026-12-29', lines: [['equipment', 2400, 'employee', '2026-12-26']] },
  R5: { owner: 'chen', status: 'approved', approver: 'wu', submitted: '2026-12-10', approved: '2026-12-14', lines: [['equipment', 1999, 'employee', '2026-12-02'], ['other', 45, 'employee', '2026-12-03']] },
  R6: { owner: 'chen', status: 'rejected', approver: 'wu', submitted: '2026-12-18', lines: [['meals', 610, 'employee', '2026-12-16']] },
  R7: { owner: 'wu', status: 'approved', submitted: '2026-12-22', approved: '2026-12-24', lines: [['travel', 1750, 'company', '2026-12-15']] },
  R8: { owner: 'sun', status: 'paid', submitted: '2026-11-20', approved: '2026-11-25', paid: '2026-12-02', lines: [['other', 260, 'employee', '2026-11-10']] },
  R9: { owner: 'qian', status: 'approved', submitted: '2026-12-27', approved: '2026-12-30', lines: [['travel', 75.5, 'employee', '2026-12-19']] },
  R10: { owner: 'chen', status: 'draft', lines: [['travel', 300, 'employee', '2026-12-21']] },
  R11: { owner: 'ma', status: 'approved', submitted: '2026-12-08', approved: '2026-12-09', lines: [['meals', 200, 'employee', '2026-12-07']] },
  R12: { owner: 'sun', status: 'paid', submitted: '2026-10-30', approved: '2026-11-05', paid: '2026-11-12', lines: [['other', 120, 'employee', '2026-10-28']] },
};

const as = async (who: string, method: string, path: string, body?: Rec): Promise<Rec> => {
  const response = await stack.apiAs(people[who].token, method, path, body);
  const answer = (await response.json()) as Rec;
  if (!response.ok) throw new Error(`${method} ${path} as ${who}: ${response.status} ${JSON.stringify(answer)}`);
  return answer;
};

const spend = async (who: string, name: string, [category, amount, paid_by, expense_date]: Line) =>
  String((await as(who, 'POST', '/data/hr_expense', { name, category, amount, paid_by, expense_date })).id);

/** Takes a report through the app as the people of the table do, and only then moves its dates back as the system. */
async function fileReport(name: string, r: Report) {
  const ids: string[] = [];
  for (const line of r.lines) ids.push(await spend(r.owner, `${name} ${line[0]}`, line));
  const submitted = (await stack.actions.run('hr_expense', 'submit_for_reimbursement', { as: people[r.owner].token, params: { _selectedIds: ids } })) as Rec;
  const id = String(submitted.id);
  const decide = async (who: string, what: 'approve' | 'reject' | 'recall') => {
    const open = await stack.rows('sys_approval_request', { record_id: id, status: 'pending' });
    await as(who, 'POST', `/approvals/requests/${open[0]?.id}/${what}`, { comment: name });
  };
  if (r.status === 'draft') await decide(r.owner, 'recall');
  if (r.status === 'rejected') await decide(r.approver!, 'reject');
  if (r.approved) {
    await decide(r.approver ?? 'zheng', 'approve');
    // From 2,000 on finance decides as well.
    if (r.approver && r.lines.reduce((sum, line) => sum + line[1], 0) >= 2000) await decide('zheng', 'approve');
  }
  if (r.paid) {
    await stack.actions.run('hr_expense_report', 'mark_expense_report_paid', { as: people.he.token, recordId: id, params: { payment_date: r.paid } });
  }
  if (r.submitted) {
    await systemUpdate(stack, 'hr_expense_report', {
      id, submitted_date: `${r.submitted}T09:00:00.000Z`, ...(r.approved ? { approved_date: `${r.approved}T09:00:00.000Z` } : {}),
    });
  }
  reportIds[name] = id;
}

async function setUpCompany() {
  for (const [key, name, , position] of PEOPLE) {
    people[key] = await signUpPerson(stack, `${key}@demo.test`, { name, ...(position ? { positions: [position] } : {}) });
  }
  const adminToken = await stack.signIn();
  people.admin = { token: adminToken, id: String((await stack.contextFor(adminToken)).userId) } as Person;
  const organization_id = String((await stack.contextFor(people.zheng.token)).tenantId);

  const units: Record<string, string> = {};
  const unit = async (key: string, name: string, parent?: string) => {
    const [row] = await stack.seed('sys_business_unit', [{ name, kind: 'department', active: true, organization_id, ...(parent ? { parent_business_unit_id: units[parent] } : {}) }]);
    units[key] = String(row.id);
  };
  await unit('sales', '销售部');
  await unit('rd', '研发部');
  await unit('testing', '测试组', 'rd');
  await unit('admin', '行政部');
  await unit('finance', '财务部');
  const memberships: Record<string, string> = {};
  for (const [key, , department] of PEOPLE) {
    if (!department) continue;
    const [row] = await stack.seed('sys_business_unit_member', [{ business_unit_id: units[department], user_id: people[key].id, is_primary: true }]);
    memberships[key] = String(row.id);
  }
  await systemUpdate(stack, 'sys_user', { id: people.lin.id, manager_id: people.zhou.id });
  await systemUpdate(stack, 'sys_user', { id: people.chen.id, manager_id: people.wu.id });

  for (const [name, report] of Object.entries(REPORTS)) await fileReport(name, report);
  await spend('lin', 'On no report', ['meals', 99, 'employee', '2026-12-30']);

  // 马力 moves to Sales after R11 was approved, and only then has 周宁 as the manager.
  await systemUpdate(stack, 'sys_user', { id: people.ma.id, manager_id: people.zhou.id });
  await systemUpdate(stack, 'sys_business_unit_member', { id: memberships.ma, is_primary: false });
  await stack.seed('sys_business_unit_member', [{ business_unit_id: units.sales, user_id: people.ma.id, is_primary: true }]);
}

async function ask(who: string, tool: string, args: Rec, headers: Record<string, string> = {}): Promise<Rec> {
  const response = await stack.api('/mcp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', Authorization: `Bearer ${people[who].token}`, ...headers },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: tool, arguments: args } }),
  });
  const body = (await response.json()) as Rec;
  const text = body.result?.content?.[0]?.text;
  if (!text || body.result.isError) throw new Error(`${tool} as ${who}: ${JSON.stringify(body)}`);
  return JSON.parse(text);
}

const query = (who: string, measure: string, selection: Rec = {}) =>
  ask(who, 'query_dataset', { datasetName: MEASURES[measure], selection: { measures: [measure], ...selection } });

const total = async (who: string, measure: string, selection: Rec = {}) => (await query(who, measure, selection)).rows[0]?.[measure] ?? 0;

/** One measure by one split, as `{ group: number }`; no department is `none`. */
async function split(who: string, measure: string, dimension: string, selection: Rec = {}) {
  const { rows } = await query(who, measure, { dimensions: [dimension], ...selection });
  return Object.fromEntries((rows as Rec[]).map((row) => [row[dimension] ?? 'none', row[measure]]));
}

beforeAll(async () => {
  stack = await bootStackOnce(artifact, { ...BOOT, extraPlugins: [...(BOOT.extraPlugins ?? []), new MCPServerPlugin()] });
  await setUpCompany();
}, 120_000);

it('the demo company is the one of the design, and only the report that waits has an open approval', async () => {
  const rows = await stack.rows('hr_expense_report', {});
  expect(rows).toHaveLength(Object.keys(REPORTS).length);
  const day = (value: unknown) => (value ? new Date(value as string).toISOString().slice(0, 10) : undefined);
  for (const [name, r] of Object.entries(REPORTS)) {
    const row = rows.find((one) => one.id === reportIds[name])!;
    const stored = { owner: row.owner_id, status: row.status, approver: row.approver ?? undefined, approved: day(row.approved_date), paid: day(row.payment_date) };
    expect(stored, name).toEqual({
      owner: people[r.owner].id, status: r.status, approver: r.approver && people[r.approver].id, approved: r.approved, paid: r.paid,
    });
    if (r.submitted) expect(day(row.submitted_date), name).toBe(r.submitted);
  }
  const open = await stack.rows('sys_approval_request', { status: 'pending' });
  expect(open.map((request) => request.record_id)).toEqual([reportIds.R4]);
});

const COMPANY = {
  expense_amount: 8446, travel_amount: 5585.5, pending_amount: 2400, reimbursement_amount: 5496, unpaid_amount: 2725.5, paid_amount: 2770.5,
  unpaid_report_count: 5, pending_report_count: 1, my_reimbursement_amount: 0, my_unpaid_amount: 0,
};
const TOTALS: Record<string, Record<string, number>> = {
  zheng: COMPANY,
  he: COMPANY,
  admin: COMPANY,
  zhou: {
    expense_amount: 3996.5, travel_amount: 3760, pending_amount: 2400, reimbursement_amount: 2796.5, unpaid_amount: 406, paid_amount: 2390.5,
    unpaid_report_count: 1, pending_report_count: 1, my_reimbursement_amount: 1440, my_unpaid_amount: 0,
  },
  lin: {
    expense_amount: 2556.5, travel_amount: 2320, pending_amount: 2400, reimbursement_amount: 1356.5, unpaid_amount: 406, paid_amount: 950.5,
    unpaid_report_count: 1, pending_report_count: 1, my_reimbursement_amount: 1356.5, my_unpaid_amount: 406,
  },
  wu: {
    expense_amount: 3794, travel_amount: 1750, pending_amount: 0, reimbursement_amount: 2044, unpaid_amount: 2044, paid_amount: 0,
    unpaid_report_count: 2, pending_report_count: 0, my_reimbursement_amount: 0, my_unpaid_amount: 0,
  },
  qian: {
    expense_amount: 75.5, travel_amount: 75.5, pending_amount: 0, reimbursement_amount: 75.5, unpaid_amount: 75.5, paid_amount: 0,
    unpaid_report_count: 1, pending_report_count: 0, my_reimbursement_amount: 75.5, my_unpaid_amount: 75.5,
  },
  xu: Object.fromEntries(Object.keys(MEASURES).map((measure) => [measure, 0])),
  // The design's table leaves out these three. They see their own only, so the numbers follow from their rows in its table of reports.
  ma: {
    expense_amount: 200, travel_amount: 0, pending_amount: 0, reimbursement_amount: 200, unpaid_amount: 200, paid_amount: 0,
    unpaid_report_count: 1, pending_report_count: 0, my_reimbursement_amount: 200, my_unpaid_amount: 200,
  },
  chen: {
    expense_amount: 2044, travel_amount: 0, pending_amount: 0, reimbursement_amount: 2044, unpaid_amount: 2044, paid_amount: 0,
    unpaid_report_count: 1, pending_report_count: 0, my_reimbursement_amount: 2044, my_unpaid_amount: 2044,
  },
  sun: {
    expense_amount: 380, travel_amount: 0, pending_amount: 0, reimbursement_amount: 380, unpaid_amount: 0, paid_amount: 380,
    unpaid_report_count: 0, pending_report_count: 0, my_reimbursement_amount: 380, my_unpaid_amount: 0,
  },
};

describe('the sum of each measure', () => {
  it.each(Object.keys(TOTALS))('as %s', async (who) => {
    const got = await Promise.all(Object.keys(MEASURES).map(async (measure) => [measure, await total(who, measure)]));
    expect(Object.fromEntries(got)).toEqual(TOTALS[who]);
  });

  it('paid back in December', async () => {
    const paid = (who: string) => total(who, 'paid_amount', { timeDimensions: [{ dimension: 'payment_date', dateRange: DECEMBER }] });
    expect([await paid('zheng'), await paid('zhou'), await paid('lin'), await paid('wu')]).toEqual([2650.5, 2390.5, 950.5, 0]);
  });
});

const MONTH = { dateGranularity: 'month' };
const APPROVED_IN_DECEMBER = { timeDimensions: [{ dimension: 'approved_date', dateRange: DECEMBER }] };
type Split = [measure: string, by: string, selection: Rec, expected: Record<string, Record<string, number>>];
const SPLITS: Split[] = [
  ['expense_amount', 'department', {}, {
    zheng: { 销售部: 4196.5, 测试组: 2044, 研发部: 1750, 行政部: 380, none: 75.5 }, zhou: { 销售部: 3996.5 }, lin: { 销售部: 2556.5 }, wu: { 测试组: 2044, 研发部: 1750 },
  }],
  ['expense_amount', 'expense_date', MONTH, {
    zheng: { '2026-10': 120, '2026-11': 2410.5, '2026-12': 5915.5 }, zhou: { '2026-11': 2150.5, '2026-12': 1846 }, lin: { '2026-11': 2150.5, '2026-12': 406 }, wu: { '2026-12': 3794 },
  }],
  ['expense_amount', 'category', {}, {
    zheng: { Transport: 3405.5, Lodging: 2180, Equipment: 1999, Meals: 436.5, Other: 425 }, zhou: { Transport: 1580, Lodging: 2180, Meals: 236.5 },
    lin: { Transport: 1120, Lodging: 1200, Meals: 236.5 }, wu: { Equipment: 1999, Transport: 1750, Other: 45 },
  }],
  ['expense_amount', 'paid_by', {}, {
    zheng: { Employee: 5496, Company: 2950 }, zhou: { Employee: 2796.5, Company: 1200 }, lin: { Employee: 1356.5, Company: 1200 }, wu: { Employee: 2044, Company: 1750 },
  }],
  ['travel_amount', 'department', {}, { zheng: { 销售部: 3760, 研发部: 1750, none: 75.5 }, zhou: { 销售部: 3760 }, lin: { 销售部: 2320 }, wu: { 研发部: 1750 } }],
  ['reimbursement_amount', 'department', {}, {
    zheng: { 销售部: 2996.5, 测试组: 2044, 行政部: 380, none: 75.5, 研发部: 0 }, zhou: { 销售部: 2796.5 }, lin: { 销售部: 1356.5 }, wu: { 测试组: 2044, 研发部: 0 },
  }],
  ['reimbursement_amount', 'department', APPROVED_IN_DECEMBER, {
    zheng: { 销售部: 2996.5, 测试组: 2044, none: 75.5, 研发部: 0 }, zhou: { 销售部: 2796.5 }, lin: { 销售部: 1356.5 }, wu: { 测试组: 2044, 研发部: 0 },
  }],
  ['reimbursement_amount', 'approved_date', MONTH, { zheng: { '2026-11': 380, '2026-12': 5116 }, zhou: { '2026-12': 2796.5 }, lin: { '2026-12': 1356.5 }, wu: { '2026-12': 2044 } }],
  // By the day of submission R8 (260) is November and R12 (120) October: 郑敏 has 5,496 - 260 - 120 = 5,116 in December.
  ['reimbursement_amount', 'submitted_date', MONTH, {
    zheng: { '2026-10': 120, '2026-11': 260, '2026-12': 5116 }, zhou: { '2026-12': 2796.5 }, lin: { '2026-12': 1356.5 }, wu: { '2026-12': 2044 },
  }],
  ['reimbursement_amount', 'person', {}, {
    zheng: { 陈默: 2044, 周宁: 1440, 林晓: 1356.5, 孙悦: 380, 马力: 200, 钱程: 75.5, 吴桐: 0 }, zhou: { 周宁: 1440, 林晓: 1356.5 }, lin: { 林晓: 1356.5 }, wu: { 陈默: 2044, 吴桐: 0 },
  }],
  ['unpaid_amount', 'department', {}, { zheng: { 测试组: 2044, 销售部: 606, none: 75.5, 研发部: 0 }, zhou: { 销售部: 406 }, lin: { 销售部: 406 }, wu: { 测试组: 2044, 研发部: 0 } }],
];

describe('each split', () => {
  it.each(SPLITS)('%s by %s %j', async (measure, by, selection, expected) => {
    for (const [who, groups] of Object.entries({ ...expected, he: expected.zheng, admin: expected.zheng, xu: {} })) {
      expect(await split(who, measure, by, selection), who).toEqual(groups);
    }
  });
});

describe('the words in the rows', () => {
  const inChinese = { 'Accept-Language': 'zh-CN' };

  it.each([['expense_amount', SPEND], ['reimbursement_amount', PAYMENT]])('%s names those with no department', async (measure, datasetName) => {
    const label = async (headers: Record<string, string>) => {
      const { fields } = await ask('zheng', 'query_dataset', { datasetName, selection: { measures: [measure], dimensions: ['department'] } }, headers);
      return (fields as Rec[]).find((field) => field.name === 'department')?.nullLabel;
    };
    expect([await label({}), await label(inChinese)]).toEqual(['No department', '未分配部门']);
  });

  it('the categories are named in Chinese, and the stored travel is 交通', async () => {
    const { rows } = await ask('zheng', 'query_dataset', { datasetName: SPEND, selection: { measures: ['expense_amount'], dimensions: ['category'] } }, inChinese);
    expect(Object.fromEntries((rows as Rec[]).map((row) => [row.category, row.expense_amount]))).toEqual({ 交通: 3405.5, 住宿: 2180, 设备: 1999, 餐饮: 436.5, 其他: 425 });
  });
});

describe('the words of a question', () => {
  const found = (answer: Rec) => (answer.datasets as Rec[]).flatMap((d) => (d.matches ?? []).map((m: Rec) => String(m.member).replace(/^measures\./, '')));
  const catalogue = async (headers: Record<string, string>) =>
    ((await ask('zheng', 'list_datasets', {}, headers)).datasets as Rec[]).filter((d) => d.name === SPEND || d.name === PAYMENT).flatMap((d) => d.measures as Rec[]);

  it('each label and further word finds exactly its own measure', async () => {
    const wrong: unknown[] = [];
    for (const headers of [{}, { 'Accept-Language': 'zh-CN' }] as Record<string, string>[]) {
      const measures = await catalogue(headers);
      expect(measures.map((m) => m.name).sort()).toEqual(Object.keys(MEASURES).sort());
      await Promise.all(measures.flatMap((m) => [m.label, ...m.synonyms].map(async (term: string) => {
        const answer = await ask('zheng', 'list_datasets', { terms: [term] }, headers);
        if (answer.nextStep?.decision !== 'one_measure' || found(answer).join() !== m.name) wrong.push([term, m.name, answer.nextStep?.decision, found(answer)]);
      })));
    }
    expect(wrong).toEqual([]);
  });

  it.each(['ja-JP', 'es-ES'])('each label in %s finds exactly its own measure', async (language) => {
    const headers = { 'Accept-Language': language };
    const measures = await catalogue(headers);
    const answers = await Promise.all(measures.map((m) => ask('zheng', 'list_datasets', { terms: [m.label] }, headers)));
    expect(answers.map((answer, n) => [measures[n].label, found(answer)])).toEqual(measures.map((m) => [m.label, [m.name]]));
    // Each label is a translation, and not the English one that stands in for a missing one.
    const english = new Set((await catalogue({})).map((m) => m.label));
    expect(measures.filter((m) => english.has(m.label))).toEqual([]);
  });

  it.each([
    ['报销款', 'candidates_only'], ['待处理的报销', 'candidates_only'], ['被驳回的报销', 'candidates_only'], ['报销预算', 'candidates_only'],
    ['预算', 'no_measure'], ['工资', 'no_measure'],
  ])('%s is %s', async (term, decision) => {
    for (const headers of [{}, { 'Accept-Language': 'zh-CN' }] as Record<string, string>[]) {
      const answer = await ask('zheng', 'list_datasets', { terms: [term] }, headers);
      expect([answer.nextStep?.decision, found(answer)]).toEqual([decision, []]);
    }
  });
});

it('an answer says whether it holds every record', async () => {
  const scope = async (who: string) => (await query(who, 'reimbursement_amount')).provenance.scope;
  // PLATFORM-GAP objectstack-ai/objectstack#47765: the split by department says visible_to_you for finance too, so it is not asserted.
  expect([await scope('zheng'), await scope('zhou'), await scope('lin')]).toEqual(['all_records', 'visible_to_you', 'visible_to_you']);
});

/**
 * What the demo company does not hold (#53): a report that waits with an expense the company paid, and
 * amounts whose sum is not exact in binary. One more employee, who sees nothing but their own reports.
 *
 * In cents, rounded: 19.1.0 adds amounts in binary, and answers 0.30000000000000004 for 0.10 + 0.20.
 * PLATFORM-GAP objectstack-ai/objectstack#47904: compare the amounts themselves once it is in the version used here.
 */
describe('a small case beside the demo company', () => {
  const cents = (amount: number) => Math.round(amount * 100);
  const mine = async (measure: string) => cents(await total('tang', measure));

  beforeAll(async () => {
    people.tang = await signUpPerson(stack, 'tang@demo.test', { name: '唐果', positions: ['hr_employee'] });
    const travel = (amount: number): Line => ['travel', amount, 'employee', '2026-12-03'];
    await fileReport('Waits', { owner: 'tang', status: 'submitted', submitted: '2026-12-29', lines: [['lodging', 310, 'company', '2026-12-20'], ['meals', 45.5, 'employee', '2026-12-20']] });
    await fileReport('Owed', { owner: 'tang', status: 'approved', submitted: '2026-12-10', approved: '2026-12-11', lines: [travel(0.1)] });
    await fileReport('Owed too', { owner: 'tang', status: 'approved', submitted: '2026-12-10', approved: '2026-12-11', lines: [travel(0.2)] });
    await fileReport('Paid', { owner: 'tang', status: 'paid', submitted: '2026-12-10', approved: '2026-12-11', paid: '2026-12-12', lines: [travel(0.7)] });
    await fileReport('Paid too', { owner: 'tang', status: 'paid', submitted: '2026-12-10', approved: '2026-12-11', paid: '2026-12-12', lines: [travel(33.33)] });
  }, 60_000);

  it('what waits counts whoever paid: 310 of the company and 45.50 of the employee', async () => {
    expect(await mine('pending_amount')).toBe(35550);
  });

  it('odd cents add up to the cent, and the reimbursement is what is owed plus what was paid', async () => {
    const [owed, paid, reimbursement, spent] = [await mine('unpaid_amount'), await mine('paid_amount'), await mine('reimbursement_amount'), await mine('expense_amount')];
    expect({ owed, paid, reimbursement, spent }).toEqual({ owed: 30, paid: 3403, reimbursement: 3433, spent: 3433 });
    expect(reimbursement).toBe(owed + paid);
  });
});
