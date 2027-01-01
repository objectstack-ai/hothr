// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

/**
 * Who may do what. Every set lives here, in the base package, whole: a set is
 * written per job, so no module owns one (ADR-0130). Expenses and travel
 * requests are `private`: a person reads their own and what is shared to them
 * as its approver (`src/expense/sharing/`).
 */
const NONE = { allowCreate: false, allowRead: false, allowEdit: false, allowDelete: false, viewAllRecords: false, modifyAllRecords: false };
const READ = { ...NONE, allowRead: true };
const WRITE = { ...READ, allowCreate: true, allowEdit: true };
const FULL = { ...WRITE, allowDelete: true };
const OWN = { readScope: 'own' as const };

/** Nobody creates a report by hand: Submit for Reimbursement does, with its expenses on it. */
const noCreate = <T extends { allowCreate: boolean }>(grant: T): T => ({ ...grant, allowCreate: false });

/**
 * Every member's default (`isDefault`, bound to `everyone`). No delete: the
 * `everyone` anchor refuses it on any object. People who delete their own
 * drafts hold the Employee position.
 */
export const HrUserSet = {
  name: 'hr_user',
  label: 'HR User',
  description: 'Every member: records their own expenses and travel requests, and reads the expense standards.',
  isDefault: true,
  objects: {
    hr_expense: { ...WRITE, ...OWN },
    hr_expense_report: noCreate({ ...WRITE, ...OWN }),
    hr_expense_request: { ...WRITE, ...OWN },
    hr_expense_request_line: WRITE,
    hr_expense_standard: READ,
    sys_attachment: READ,
    sys_comment: WRITE,
    sys_activity: READ,
  },
};

const COLLABORATION = {
  sys_attachment: { ...READ, allowCreate: true, allowDelete: true },
  sys_comment: FULL,
  sys_activity: READ,
};

export const HrEmployeeSet = {
  name: 'hr_employee',
  label: 'Employee',
  description: 'Records, corrects and deletes their own expenses and travel requests, and attaches the receipts.',
  objects: {
    hr_expense: { ...FULL, ...OWN },
    hr_expense_report: noCreate({ ...FULL, ...OWN }),
    hr_expense_request: { ...FULL, ...OWN },
    hr_expense_request_line: FULL,
    hr_expense_standard: READ,
    ...COLLABORATION,
  },
};

/** Finance reads every expense, report and request, edits only its own, and keeps the standards. */
const FINANCE = {
  hr_expense: { ...FULL, viewAllRecords: true },
  hr_expense_report: noCreate({ ...FULL, viewAllRecords: true }),
  hr_expense_request: { ...FULL, viewAllRecords: true },
  hr_expense_request_line: FULL,
  hr_expense_standard: { ...FULL, viewAllRecords: true, modifyAllRecords: true },
  ...COLLABORATION,
};

export const HrFinanceManagerSet = {
  name: 'hr_finance_manager',
  label: 'Finance Manager',
  description: 'Reads every expense report and travel request, and keeps the expense standards.',
  objects: { ...FINANCE },
};

export const HrExpenseAccountantSet = {
  name: 'hr_expense_accountant',
  label: 'Expense Accountant',
  description: 'Reads every expense report and travel request, and keeps the expense standards.',
  objects: { ...FINANCE },
};
