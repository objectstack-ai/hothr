// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { defineBook } from '@objectstack/spec';

/** The manual of leave, from `src/leave/docs/`. Its first page is the working calendar, without which no leave in working days is sent. */
export const HrLeaveManual = defineBook({
  name: 'hr_leave_manual',
  label: 'HotHR Leave Manual',
  description: 'The working calendar to begin with, granting the days of a year, asking for leave, who approves it, who reads what, and what each figure counts.',
  icon: 'calendar-off',
  order: 8,
  groups: [
    { key: 'leave', label: 'Leave', order: 1, include: 'hr_leave_*' },
  ],
});
