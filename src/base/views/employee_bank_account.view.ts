// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import { defineView } from '@objectstack/spec/ui';

/** Not in the menu: people open it from the employee's page. */
export const EmployeeBankAccountViews = defineView({
  list: {
    type: 'grid',
    name: 'all_bank_accounts',
    label: 'Bank Accounts',
    data: { provider: 'object', object: 'hr_employee_bank_account' },
    columns: ['employee', 'account_holder', 'bank_name', 'account_number'],
    emptyState: { title: 'Nothing here', message: 'There is nothing, or nothing that you may see.' },
  },
});
