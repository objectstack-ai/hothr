// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { defineView } from '@objectstack/spec/ui';
import { EXPENSE_FINANCE_REVIEW_AMOUNT } from '../_thresholds';

/** One record at most, for HR and administrators. While there is none, the list says what holds. */
export const SettingViews = defineView({
  list: {
    type: 'grid',
    name: 'hr_settings',
    label: 'HR Settings',
    data: { provider: 'object', object: 'hr_setting' },
    columns: [
      { field: 'expense_finance_review_amount', width: 260, link: true },
      { field: 'contract_notice_days', width: 200 },
      { field: 'probation_notice_days', width: 200 },
      { field: 'keep_data_months', width: 200 },
      { field: 'updated_by', width: 200 },
      { field: 'updated_at', width: 200 },
    ],
    emptyState: {
      title: 'Nothing is set yet',
      message: `HotHR starts with these: a Finance Manager decides from ${EXPENSE_FINANCE_REVIEW_AMOUNT.toLocaleString('en-US')}, and the first notice comes 60 days before a contract ends and 30 before a probation does. Choose New HR Setting to set those of your company.`,
    },
  },
});
