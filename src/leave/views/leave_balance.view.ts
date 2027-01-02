// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { defineView } from '@objectstack/spec/ui';

const DATA = { provider: 'object' as const, object: 'hr_leave_balance' };
const MINE = { field: 'owner_id', operator: 'equals' as const, value: '{current_user_id}' };
// What remains comes first: a phone shows the first columns only.
const MY_COLUMNS = ['leave_type', 'remaining', 'ends_on', 'starts_on', 'granted', 'carried', 'taken', 'waiting', 'note'];
const LATEST = [{ field: 'starts_on', order: 'desc' as const }];

/** My Balances is the leave year of today: what is left behind in an earlier one is not days to take. */
export const LeaveBalanceViews = defineView({
  list: {
    type: 'grid', name: 'all_balances', label: 'All Balances', data: DATA,
    columns: ['employee', 'leave_type', 'starts_on', 'ends_on', 'granted', 'carried', 'moved_on', 'taken', 'waiting', 'remaining', 'note'],
    sort: [...LATEST, { field: 'name', order: 'asc' }],
  },
  listViews: {
    my_balances: {
      type: 'grid', name: 'my_balances', label: 'My Balances', data: DATA, columns: MY_COLUMNS, sort: LATEST,
      filter: [MINE, { field: 'starts_on', operator: 'less_than_or_equal', value: '{today}' }, { field: 'ends_on', operator: 'greater_than_or_equal', value: '{today}' }],
      emptyState: { title: 'Nothing granted for today\'s leave year', message: 'HR grants the days of each year. Other years are under My Balances, All Years.' },
    },
    my_balances_all_years: {
      type: 'grid', name: 'my_balances_all_years', label: 'My Balances, All Years', data: DATA,
      columns: ['leave_type', 'remaining', 'ends_on', 'starts_on', 'granted', 'carried', 'moved_on', 'taken', 'waiting', 'note'], filter: [MINE], sort: LATEST,
      emptyState: { title: 'Nothing granted yet', message: 'HR grants the days of each year.' },
    },
  },
});
