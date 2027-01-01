// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import { defineView } from '@objectstack/spec/ui';

/** Not in the menu: people open it from the employee's page. */
export const EmployeePrivateViews = defineView({
  list: {
    type: 'grid',
    name: 'all_private_details',
    label: 'Private Details',
    data: { provider: 'object', object: 'hr_employee_private' },
    columns: ['employee', 'id_type', 'id_number', 'home_address', 'personal_phone'],
    emptyState: { title: 'Nothing here', message: 'There is nothing, or nothing that you may see.' },
  },
});
