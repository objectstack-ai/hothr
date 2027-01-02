// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { defineView } from '@objectstack/spec/ui';

export const LeaveTypeViews = defineView({ list: { type: 'grid', name: 'all_leave_types', label: 'All', data: { provider: 'object', object: 'hr_leave_type' }, columns: ['name', 'uses_balance', 'count_by', 'active', 'instructions'] } });
