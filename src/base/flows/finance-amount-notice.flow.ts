// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { P, cel } from '@objectstack/spec';
import type * as Automation from '@objectstack/spec/automation';
import { EXPENSE_FINANCE_REVIEW_AMOUNT } from '../_thresholds';

/**
 * The Finance Managers of the organization are told when an administrator changes the
 * amount from which they decide (#86), with the old and the new one. The first record
 * changes the amount that HotHR starts with. They do not read the record, so the notice
 * opens none.
 */
const BEFORE = `(previous == null || previous.expense_finance_review_amount == null ? ${EXPENSE_FINANCE_REVIEW_AMOUNT} : previous.expense_finance_review_amount)`;

export const FinanceAmountNoticeFlow: Automation.Flow = {
  name: 'finance_amount_notice',
  label: 'Notice: Finance Decides From Changed',
  description: 'Tell the Finance Managers from which total they decide on an expense report now, and from which they did before.',
  type: 'record_change',
  status: 'active',
  runAs: 'system',
  variables: [],
  nodes: [
    {
      id: 'start', type: 'start', label: 'Start (Finance Decides From changed)',
      config: {
        objectName: 'hr_setting', triggerType: 'record-after-write',
        condition: { dialect: 'cel', source: `record.expense_finance_review_amount != ${BEFORE}` },
      },
    },
    {
      id: 'get_finance', type: 'get_record', label: 'Find the Finance Managers',
      config: {
        objectName: 'sys_user_position',
        filter: {
          position: 'hr_finance_manager', organization_id: cel`record.organization_id`,
          $or: [{ valid_until: null }, { valid_until: { $gt: cel`now()` } }],
        },
        limit: 200, outputVariable: 'finance',
      },
    },
    // A company may set the amount before anybody is a Finance Manager.
    { id: 'check_finance', type: 'decision', label: 'A Finance Manager?' },
    {
      id: 'tell', type: 'notify', label: 'Tell the Finance Managers',
      config: {
        recipients: [cel`vars.finance.map(h, h.user_id)`],
        template: 'hr_finance_amount_changed',
        // Left out, the notice would open the record, which they may not read.
        actionUrl: '',
        templateData: { before: { dialect: 'cel', source: BEFORE }, after: cel`record.expense_finance_review_amount` },
      },
    },
    { id: 'end', type: 'end', label: 'End' },
  ],
  edges: [
    { id: 'e_start', source: 'start', target: 'get_finance', type: 'default' },
    { id: 'e_finance', source: 'get_finance', target: 'check_finance', type: 'default' },
    { id: 'e_somebody', source: 'check_finance', target: 'tell', type: 'conditional', label: 'Somebody', condition: P`size(vars.finance) > 0` },
    { id: 'e_nobody', source: 'check_finance', target: 'end', type: 'conditional', label: 'Nobody', condition: P`size(vars.finance) == 0` },
    { id: 'e_end', source: 'tell', target: 'end', type: 'default' },
  ],
};
