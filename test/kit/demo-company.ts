// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

/**
 * The demo company of the expense figures (docs/phases/05/design.md, "The demo company"), written by hand from its tables.
 * `expense-figures.test.ts` sets it up in the test, `test/ask` on a running server.
 */
export const DEPARTMENTS: [key: string, name: string, below?: string][] = [
  ['sales', '销售部'],
  ['rd', '研发部'],
  ['testing', '测试组', 'rd'],
  ['admin', '行政部'],
  ['finance', '财务部'],
];

/** Who works there. 马力 is in 行政部 until R11 is approved, and moves to 销售部 then. */
export const PEOPLE: [key: string, name: string, department: string | null, position: string | null][] = [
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

export type Line = [category: string, amount: number, paidBy: 'employee' | 'company', spent: string];
export type Report = { owner: string; status: string; approver?: string; submitted?: string; approved?: string; paid?: string; lines: Line[] };
export const REPORTS: Record<string, Report> = {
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

/** The dataset of each measure. */
export const SPEND = 'hr_expense_spend';
export const PAYMENT = 'hr_expense_payment';
export const MEASURES: Record<string, string> = {
  expense_amount: SPEND, travel_amount: SPEND, pending_amount: SPEND,
  reimbursement_amount: PAYMENT, unpaid_amount: PAYMENT, paid_amount: PAYMENT, unpaid_report_count: PAYMENT, pending_report_count: PAYMENT,
  my_reimbursement_amount: PAYMENT, my_unpaid_amount: PAYMENT,
};

/** What each measure comes to, asked alone, for each person who asks ("Expected numbers"). */
const COMPANY = {
  expense_amount: 8446, travel_amount: 5585.5, pending_amount: 2400, reimbursement_amount: 5496, unpaid_amount: 2725.5, paid_amount: 2770.5,
  unpaid_report_count: 5, pending_report_count: 1, my_reimbursement_amount: 0, my_unpaid_amount: 0,
};
export const TOTALS: Record<string, Record<string, number>> = {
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
