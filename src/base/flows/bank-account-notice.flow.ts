// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import { P, cel } from '@objectstack/spec';
import type * as Automation from '@objectstack/spec/automation';

/**
 * Whoever changes where somebody's money goes is seen: the employee, when they
 * have a user, and every finance manager get a notice when a bank account is
 * created, deleted or restored, and when its holder, bank or number changes. It names the
 * employee, ⛔ never the number.
 */
const notice = (name: string, label: string, description: string, start: { triggerType: string; condition?: ReturnType<typeof P> }): Automation.Flow => ({
  name,
  label,
  description,
  type: 'record_change',
  status: 'active',
  // Who changed it need not be able to read who holds a position.
  runAs: 'system',
  variables: [],
  nodes: [
    { id: 'start', type: 'start', label: 'Start (bank account changed)', config: { objectName: 'hr_employee_bank_account', ...start } },
    { id: 'get_employee', type: 'get_record', label: 'Find the Employee', config: { objectName: 'hr_employee', filter: { id: cel`record.employee` }, outputVariable: 'employee' } },
    { id: 'get_finance', type: 'get_record', label: 'Find the Finance Managers', config: { objectName: 'sys_user_position', filter: { position: 'hr_finance_manager' }, limit: 200, outputVariable: 'finance' } },
    {
      id: 'tell', type: 'notify', label: 'Tell the Employee and Finance',
      config: {
        recipients: [cel`vars.employee.user`, cel`vars.finance.map(h, h.user_id)`],
        template: 'hr_bank_account_changed',
        // Not the bank account: a finance manager does not read it.
        sourceObject: 'hr_employee',
        sourceId: cel`record.employee`,
        templateData: { employee: cel`vars.employee.name` },
      },
    },
    { id: 'end', type: 'end', label: 'End' },
  ],
  edges: [
    { id: 'e_start', source: 'start', target: 'get_employee', type: 'default' },
    { id: 'e_employee', source: 'get_employee', target: 'get_finance', type: 'default' },
    { id: 'e_finance', source: 'get_finance', target: 'tell', type: 'default' },
    { id: 'e_end', source: 'tell', target: 'end', type: 'default' },
  ],
});

export const BankAccountNoticeFlow = notice(
  'bank_account_notice',
  'Notice: Bank Account Changed',
  'Tell the employee and the finance managers that a bank account was created or changed.',
  {
    triggerType: 'record-after-write',
    condition: P`previous == null || record.account_number != previous.account_number || record.bank_name != previous.bank_name || record.account_holder != previous.account_holder || record.restored_at != previous.restored_at`,
  },
);

export const BankAccountDeletedNoticeFlow = notice(
  'bank_account_deleted_notice',
  'Notice: Bank Account Deleted',
  'Tell the employee and the finance managers that a bank account was deleted.',
  { triggerType: 'record-after-delete' },
);
