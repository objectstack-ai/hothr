// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { P, cel } from '@objectstack/spec';
import type * as Automation from '@objectstack/spec/automation';

/**
 * Whose record it is has changed: the former and the new user are told, because
 * the new one reads the private details from now on. The finance managers are told
 * too when there is a bank account. Where there was none before, they
 * read that an account was added (#128). To move a record to another user, Account is emptied first: the
 * former user reads that it changed, and the new one that it was added.
 */
const HAD_ACCOUNT = P`has(previous.user) && previous.user != null && previous.user != ""`;
const HAD_NONE = P`!has(previous.user) || previous.user == null || previous.user == ""`;
const FINANCE = cel`has(vars.bank) && vars.bank != null ? vars.finance.map(h, h.user_id) : []`;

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
      config: { recipients: [cel`record.user`, cel`previous.user`, FINANCE], template: 'hr_employee_account_changed', templateData: { employee: cel`record.name` } },
    },
    {
      id: 'tell_added', type: 'notify', label: 'Tell Them It Was Added',
      config: { recipients: [cel`record.user`, FINANCE], template: 'hr_employee_account_added', templateData: { employee: cel`record.name` } },
    },
    { id: 'end', type: 'end', label: 'End' },
  ],
  edges: [
    { id: 'e_start', source: 'start', target: 'get_bank', type: 'default' },
    { id: 'e_bank', source: 'get_bank', target: 'get_finance', type: 'default' },
    { id: 'e_changed', source: 'get_finance', target: 'tell', type: 'conditional', label: 'Had an account', condition: HAD_ACCOUNT },
    { id: 'e_added', source: 'get_finance', target: 'tell_added', type: 'conditional', label: 'Had none', condition: HAD_NONE },
    { id: 'e_end', source: 'tell', target: 'end', type: 'default' },
    { id: 'e_end_added', source: 'tell_added', target: 'end', type: 'default' },
  ],
};
