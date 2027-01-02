// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { ObjectSchema, Field } from '@objectstack/spec/data';
import { F, P } from '@objectstack/spec';

/** Offered to who may write one; the hook is what refuses everybody else. Nobody may export, so nobody is offered it. */
const HR_WRITES = { visibleWhen: P`"hr_specialist" in current_user.positions` };

/**
 * Bank Account: one per employee, the account that expenses are paid back to.
 * HR alone writes it, and nobody writes their own, HR included
 * (`./employee_bank_account.hook.ts`). Every change is told to the person and to
 * the finance managers (`../flows/bank-account-notice.flow.ts`).
 *
 * `restrict`: an employee who has one is not deleted in one step, because a
 * cascaded delete would send no notice.
 */
export const EmployeeBankAccount = ObjectSchema.create({
  name: 'hr_employee_bank_account',
  label: 'Bank Account',
  pluralLabel: 'Bank Accounts',
  icon: 'landmark',
  color: 'blue',
  description: 'The account that expenses are paid back to',

  sharingModel: 'private',
  access: { default: 'private' },
  userActions: { create: HR_WRITES, import: HR_WRITES, edit: HR_WRITES, exportCsv: false, transfer: false },
  nameField: 'title',

  fieldGroups: [
    { key: 'account', label: 'Bank Account', icon: 'landmark' },
  ],

  fields: {
    // The user named by the employee's Account, written by the hook.
    // PLATFORM-GAP objectstack-ai/objectstack#48021: the edit form draws it although it is hidden.
    owner_id: Field.lookup('sys_user', { label: 'Owner', system: true, readonly: false, required: false, hidden: true }),
    // Names the record where it is mentioned; a form would repeat Employee in a section of its own.
    title: Field.formula({ label: 'Title', hidden: true, returnType: 'text', expression: F`record.employee.?name.orValue('')` }),
    employee: Field.lookup('hr_employee', { label: 'Employee', group: 'account', required: true, deleteBehavior: 'restrict' }),

    account_holder: Field.text({ label: 'Account Holder', group: 'account', required: true, maxLength: 200 }),
    bank_name: Field.text({
      label: 'Bank and Branch',
      group: 'account',
      required: true,
      maxLength: 200,
      description: 'Where the bank\'s country uses a code for the bank, add it here: a routing number in the US, a sort code in the UK, an IFSC in India. An IBAN goes into Account Number.',
    }),
    account_number: Field.text({
      label: 'Account Number',
      group: 'account',
      required: true,
      maxLength: 50,
      requiredPermissions: ['hr_view_bank_account'],
      maskingRule: 'bank_account',
    }),

    // Who entered the number that is there now; Account is never filled with them.
    number_entered_by: Field.lookup('sys_user', { label: 'Number Entered By', readonly: true, hidden: true }),
    // Written when the record comes back from the recycle bin, which starts no flow by itself: the notice reads it.
    restored_at: Field.datetime({ label: 'Restored At', readonly: true, hidden: true }),
  },

  indexes: [{ fields: ['employee'], unique: 'organization' }],

  // No comments and no files. Export is refused because no permission set grants `allowExport`
  // (`../security/permission-sets.ts`); leaving it out of `apiMethods` refuses nothing.
  enable: {
    trackHistory: true,
    files: false,
    feeds: false,
    apiEnabled: true,
    apiMethods: ['get', 'list', 'create', 'update', 'delete'],
  },
});
