// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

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
const EVERY = { viewAllRecords: true };

/**
 * On their own private details people edit the address, the phone and the emergency
 * contact. What they do not write is named here, and so is what they do not read.
 *
 * Every member holds this set, the administrator too, whose own platform set names no
 * field of HotHR, so a plain lock here would lock them out as well. `when` keeps the
 * lock to the person's own record. It cannot stand beside `readable: false`: who
 * writes the reason for leaving is in `../objects/employee_private.hook.ts`.
 */
const OWN_PRIVATE_FIELDS = {
  ...Object.fromEntries(['employee', 'id_type', 'id_number', 'birth_date'].map((f) => [`hr_employee_private.${f}`, { readable: true, editable: false, when: 'owner_id == current_user.id' }])),
  'hr_employee_private.leave_reason': { readable: false, editable: true },
};

/**
 * For HR and administrators alone (docs/phases/06/design.md): a planned last day may be
 * entered before the person has been told, and a field is given to a person, not to a
 * person on certain records, so nobody else reads it, the manager neither. Updated At and
 * Updated By go with it: they would say that HR has just changed something that cannot be
 * found, and so do the marks of the nightly runs. As above, the administrator holds this set too, so nothing here is locked against
 * writing: who writes the first three is in `../objects/employee_dates.hook.ts`, and the
 * platform and the runs write the others.
 */
const LEAVING_FIELDS = Object.fromEntries(['planned_last_day', 'keep_data_until', 'data_reviewed_on', 'updated_at', 'updated_by', 'dates_key', 'data_key', 'left_by_run', 'contract_entered', 'probation_entered'].map((f) => [`hr_employee.${f}`, { readable: false, editable: true }]));

/**
 * What the rules keep on a bank account for themselves. Nobody is sent it but the administrator, who reads every field.
 *
 * PLATFORM-GAP objectstack-ai/objectstack#48146: for the lock on `owner_id`, one row that is refused
 * while an import is saved makes the others of its batch fail. Nothing wrong is saved; the manual says what to do.
 */
const BOOKKEEPING = Object.fromEntries(['owner_id', 'number_entered_by', 'restored_at'].map((f) => [`hr_employee_bank_account.${f}`, { readable: false, editable: false }]));

/** Only HR names somebody else on a leave request; the hook of the request fills in whoever asks. */
const OWN_LEAVE = { 'hr_leave_request.employee': { readable: true, editable: false } };

/**
 * A task of a checklist (docs/phases/06/design.md): its person changes the status and the note, and the rest is HR's and an
 * administrator's. The list it belongs to, which nobody else opens, and what the system notes for its notices are not
 * shown, and not locked against writing, as with the fields above: their hook writes them for whoever gives a task to another.
 */
const TASK_FIELDS = Object.fromEntries([
  ...['what', 'how', 'assigned_to', 'due_on'].map((f) => [`hr_checklist_task.${f}`, { readable: true, editable: false }]),
  ...['checklist', 'sort', 'given_key', 'given_at', 'given_by'].map((f) => [`hr_checklist_task.${f}`, { readable: false, editable: true }]),
]);

/** Everybody reads the record that the company keeps on them. */
const OWN_RECORD = {
  hr_employee: { ...READ, ...OWN },
  hr_employee_private: { ...READ, allowEdit: true, ...OWN },
  hr_employee_bank_account: { ...READ, ...OWN },
};

/**
 * What they read follows Account, the manager and the filer of the record, and nothing else
 * adds to it: a record shared by hand, by its person or by HR, opens for nobody, so
 * nothing is left behind when Account changes or somebody stops being HR. Who
 * reads every record (`viewAllRecords`) is not narrowed by this.
 */
const ONLY_OWN_RECORD = [
  { name: 'hr_employee_own_or_report', label: 'Employees: Own Record, Direct Reports and Those They File For', object: 'hr_employee', operation: 'select' as const, using: 'owner_id == current_user.id || manager == current_user.id || expense_filer == current_user.id' },
  { name: 'hr_employee_private_own', label: 'Private Details: Own', object: 'hr_employee_private', operation: 'select' as const, using: 'owner_id == current_user.id' },
  { name: 'hr_employee_bank_account_own', label: 'Bank Accounts: Own', object: 'hr_employee_bank_account', operation: 'select' as const, using: 'owner_id == current_user.id' },
  { name: 'hr_leave_request_own_or_decides', label: 'Leave Requests: Own, Direct Reports and Those They Decide', object: 'hr_leave_request', operation: 'select' as const, using: 'owner_id == current_user.id || manager == current_user.id || approver == current_user.id' },
  { name: 'hr_leave_balance_own', label: 'Leave Balances: Own', object: 'hr_leave_balance', operation: 'select' as const, using: 'owner_id == current_user.id' },
  { name: 'hr_leave_document_own', label: 'Leave Documents: Own', object: 'hr_leave_document', operation: 'select' as const, using: 'owner_id == current_user.id' },
  // A task has an owner once its checklist is started, and nobody before.
  { name: 'hr_checklist_task_own', label: 'Tasks: Own', object: 'hr_checklist_task', operation: 'select' as const, using: 'owner_id == current_user.id' },
  // Without these, a set that reads every object, such as the platform's Viewer, would open them.
  ...['hr_checklist', 'hr_checklist_template', 'hr_checklist_template_task'].map((object) => ({ name: `${object}_nobody_else`, label: 'Checklists and Templates: HR and Administrators Alone', object, operation: 'select' as const, using: '1 == 0' })),
];

const OWN_ORGANIZATION_SETTINGS = (['select', 'update'] as const).map((operation) => ({
  name: `hr_setting_own_organization_${operation}`, label: `HR Settings: Own Organization (${operation})`, object: 'hr_setting', operation,
  using: 'organization_id == current_user.organization_id',
}));

/**
 * HR Settings (`../objects/setting.object.ts`): an administrator keeps the record of their
 * organization, also on a server where nothing else separates the organizations. HR has the
 * same rules in its own set. The last
 * rule names no positions: without it, whoever is none of these administrators would have
 * no rule at all, and read the record through a set that reads every object, such as the
 * platform's Viewer.
 */
const SETTINGS_OF_ADMINISTRATORS = [
  ...OWN_ORGANIZATION_SETTINGS.map((rule) => ({ ...rule, positions: ['platform_admin', 'org_owner', 'org_admin'] })),
  { name: 'hr_setting_nobody_else', label: 'HR Settings: Nobody Else', object: 'hr_setting', operation: 'select' as const, using: '1 == 0' },
];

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
  fields: { ...OWN_PRIVATE_FIELDS, ...LEAVING_FIELDS, ...BOOKKEEPING, ...OWN_LEAVE, ...TASK_FIELDS },
  rowLevelSecurity: [...ONLY_OWN_RECORD, ...SETTINGS_OF_ADMINISTRATORS],
  objects: {
    ...OWN_RECORD,
    hr_expense: { ...WRITE, ...OWN },
    hr_expense_report: noCreate({ ...WRITE, ...OWN }),
    hr_expense_request: { ...WRITE, ...OWN },
    hr_expense_request_line: WRITE,
    hr_expense_standard: READ,
    hr_leave_type: READ,
    hr_leave_balance: { ...READ, ...OWN },
    hr_leave_request: { ...WRITE, ...OWN },
    hr_leave_document: { ...WRITE, ...OWN },
    hr_checklist_task: { ...READ, allowEdit: true, ...OWN },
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
  fields: { ...OWN_PRIVATE_FIELDS, ...LEAVING_FIELDS, ...BOOKKEEPING, ...OWN_LEAVE, ...TASK_FIELDS },
  rowLevelSecurity: ONLY_OWN_RECORD,
  objects: {
    ...OWN_RECORD,
    hr_expense: { ...FULL, ...OWN },
    hr_expense_report: noCreate({ ...FULL, ...OWN }),
    hr_expense_request: { ...FULL, ...OWN },
    hr_expense_request_line: FULL,
    hr_expense_standard: READ,
    hr_leave_type: READ,
    hr_leave_balance: { ...READ, ...OWN },
    hr_leave_request: { ...FULL, ...OWN },
    hr_leave_document: { ...FULL, ...OWN },
    hr_checklist_task: { ...READ, allowEdit: true, ...OWN },
    ...COLLABORATION,
  },
};

/**
 * Finance reads every expense, report and request, edits only its own, and keeps the
 * standards. It exports the first three, to check a month in Excel. Nobody exports
 * what is not named with `allowExport` in this file.
 */
const FINANCE = {
  hr_expense: { ...FULL, viewAllRecords: true, allowExport: true },
  hr_expense_report: noCreate({ ...FULL, viewAllRecords: true, allowExport: true }),
  hr_expense_request: { ...FULL, viewAllRecords: true, allowExport: true },
  hr_expense_request_line: FULL,
  hr_expense_standard: { ...FULL, viewAllRecords: true, modifyAllRecords: true },
  ...COLLABORATION,
};

/**
 * When a contract or a probation ends is for the person, their manager, their filer and HR. A field is given
 * to a person, not to a person on certain records: whoever holds a finance
 * position does not read it on their own record or their reports' either.
 */
const NO_CONTRACT_DATE = Object.fromEntries(['contract_end_date', 'probation_end_date'].map((f) => [`hr_employee.${f}`, { readable: false, editable: false }]));

export const HrFinanceManagerSet = {
  name: 'hr_finance_manager',
  label: 'Finance Manager',
  description: 'Reads every expense report and travel request, and keeps the expense standards.',
  fields: NO_CONTRACT_DATE,
  objects: { ...FINANCE, hr_employee: { ...READ, ...EVERY } },
};

export const HrExpenseAccountantSet = {
  name: 'hr_expense_accountant',
  label: 'Expense Accountant',
  description: 'Reads every expense report and travel request, and keeps the expense standards.',
  systemPermissions: ['hr_view_bank_account'],
  fields: NO_CONTRACT_DATE,
  objects: { ...FINANCE, hr_employee: { ...READ, ...EVERY }, hr_employee_bank_account: { ...READ, ...EVERY } },
};

const ALL = { ...FULL, viewAllRecords: true, modifyAllRecords: true };

/**
 * HR exports the employee list; nobody exports private details or bank accounts.
 * Who writes a bank account is narrower than this: `../objects/employee_bank_account.hook.ts`.
 */
export const HrSpecialistSet = {
  name: 'hr_specialist',
  label: 'HR',
  description: 'Keeps the employee records, private details and bank accounts, and reads all of them in full.',
  systemPermissions: ['hr_view_identity', 'hr_view_bank_account', 'hr_list_contracts_ending', 'hr_list_leaving', 'hr_list_checklist_tasks'],
  fields: Object.fromEntries([...Object.keys(OWN_PRIVATE_FIELDS), ...Object.keys(LEAVING_FIELDS), ...Object.keys(NO_CONTRACT_DATE), ...Object.keys(OWN_LEAVE), ...Object.keys(TASK_FIELDS)].map((f) => [f, { readable: true, editable: true }])),
  rowLevelSecurity: OWN_ORGANIZATION_SETTINGS,
  objects: { hr_setting: WRITE, hr_employee: { ...ALL, allowExport: true }, hr_employee_private: ALL, hr_employee_bank_account: ALL, sys_activity: READ, hr_leave_type: ALL, hr_leave_balance: { ...ALL, allowExport: true }, hr_leave_request: ALL, hr_leave_document: ALL, hr_checklist_template: ALL, hr_checklist_template_task: ALL, hr_checklist: ALL, hr_checklist_task: ALL },
};
