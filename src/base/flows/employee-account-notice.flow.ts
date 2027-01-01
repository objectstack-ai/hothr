// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import { P, cel } from '@objectstack/spec';
import type * as Automation from '@objectstack/spec/automation';

/**
 * Whose record it is has changed: the former and the new user are told, because
 * the new one reads the private details from now on. The finance managers are told
 * too when there is a bank account.
 */
export const EmployeeAccountNoticeFlow: Automation.Flow = {
  name: 'employee_account_notice',
  label: 'Notice: Account of an Employee Changed',
  description: 'Tell the former and the new user of an employee record, and finance when it has a bank account.',
  type: 'record_change',
  status: 'active',
  // Who changed it need not be able to read who holds a position.
  runAs: 'system',
  variables: [],
  nodes: [
    {
      id: 'start', type: 'start', label: 'Start (Account changed)',
      config: {
        objectName: 'hr_employee',
        // Not on create: nothing has changed hands yet, and a new record is no news of a change.
        triggerType: 'record-after-update',
        condition: P`record.user != previous.user`,
      },
    },
    { id: 'get_bank', type: 'get_record', label: 'Find the Bank Account', config: { objectName: 'hr_employee_bank_account', filter: { employee: cel`record.id` }, outputVariable: 'bank' } },
    { id: 'get_finance', type: 'get_record', label: 'Find the Finance Managers', config: { objectName: 'sys_user_position', filter: { position: 'hr_finance_manager' }, limit: 200, outputVariable: 'finance' } },
    {
      id: 'tell', type: 'notify', label: 'Tell Them',
      config: {
        recipients: [
          cel`record.user`,
          cel`previous.user`,
          cel`has(vars.bank) && vars.bank != null ? vars.finance.map(h, h.user_id) : []`,
        ],
        template: 'hr_employee_account_changed',
        templateData: { employee: cel`record.name` },
      },
    },
    { id: 'end', type: 'end', label: 'End' },
  ],
  edges: [
    { id: 'e_start', source: 'start', target: 'get_bank', type: 'default' },
    { id: 'e_bank', source: 'get_bank', target: 'get_finance', type: 'default' },
    { id: 'e_finance', source: 'get_finance', target: 'tell', type: 'default' },
    { id: 'e_end', source: 'tell', target: 'end', type: 'default' },
  ],
};
