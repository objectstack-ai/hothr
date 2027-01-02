// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { defineView } from '@objectstack/spec/ui';

const R = { provider: 'object' as const, object: 'hr_leave_request' };
const LATEST = [{ field: 'start_date', order: 'desc' as const }];
const COLS = ['employee', 'leave_type', 'start_date', 'end_date', 'days', 'status'];
const AWAY = { field: 'status', operator: 'in' as const, value: ['submitted', 'approved'] };
const calendar = { startDateField: 'start_date', endDateField: 'end_date', titleField: 'employee_name', colorField: 'status' };
export const LeaveRequestViews = defineView({
  list: { type: 'grid', name: 'all_leave', label: 'All Leave', data: R, columns: COLS, sort: LATEST },
  listViews: {
    my_leave: { type: 'grid', name: 'my_leave', label: 'My Leave', data: R, columns: ['leave_type', 'start_date', 'end_date', 'days', 'status', 'approver'], filter: [{ field: 'owner_id', operator: 'equals', value: '{current_user_id}' }], sort: LATEST, emptyState: { title: 'You have asked for no leave', message: 'Choose New Leave Request, fill in the days and save. Then choose Submit.' } },
    team_calendar: { type: 'calendar', name: 'team_calendar', label: 'My Team Calendar', data: R, columns: COLS, filter: [{ field: 'manager', operator: 'equals', value: '{current_user_id}' }, AWAY], calendar } as never,
    team_leave: { type: 'grid', name: 'team_leave', label: 'My Team', data: R, columns: COLS, filter: [{ field: 'manager', operator: 'equals', value: '{current_user_id}' }, AWAY], sort: LATEST },
    everybody_calendar: { type: 'calendar', name: 'everybody_calendar', label: 'Calendar', data: R, columns: COLS, filter: [AWAY], calendar } as never,
  },
});
