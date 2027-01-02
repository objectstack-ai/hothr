// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { defineDataset } from '@objectstack/spec/ui';

/**
 * The two figures of leave (docs/phases/04/design.md, *Numbers people ask for*): one
 * definition each, for an AI client that asks over MCP and for later reports. They count
 * the records that the person who asks may read. A dataset reads one object, so there are
 * two. A description is what an AI reads to choose a measure and to explain it, and the
 * synonyms hold all languages in one list.
 *
 * PLATFORM-GAP objectstack-ai/objectstack#48389: an assistant that was signed in through the browser finds neither of them,
 * because both objects are private. One with the person's API key does. The manual says which way to choose.
 *
 * *Remaining* on a balance is computed on read, and a dataset adds stored fields only. So it is
 * worked out here from the five sums it is made of, as `remaining` of `../objects/leave_balance.object.ts`.
 */

export const LeaveApprovedDataset = defineDataset({
  name: 'hr_leave_approved',
  label: 'Approved Leave',
  description: 'Days of leave that were approved, by the month of the first day. HR and administrators see everybody. A manager sees their own and the leave of their direct reports. Anybody else, finance included, sees only their own. Do not add up different leave types: some count working days and others calendar days.',
  object: 'hr_leave_request',
  dimensions: [
    {
      name: 'leave_type',
      label: 'Leave Type',
      field: 'leave_type',
      type: 'lookup',
      synonyms: ['假期类型', '假种', '请假类型', '哪种假', 'type of leave', 'kind of leave'],
      description: 'The kind of leave, as the company named it, such as annual leave or sick leave. Some kinds count working days and others calendar days.',
    },
    {
      name: 'first_day',
      label: 'First Day',
      field: 'start_date',
      type: 'date',
      dateGranularity: 'month',
      synonyms: ['休假第一天', '休假日期', '休假月份', 'start of leave', 'leave date', 'leave month'],
      description: 'The first day of the leave. All its days count there, also those of the next month or the next year.',
    },
  ],
  measures: [
    {
      name: 'leave_days_approved',
      label: 'Leave Days Approved',
      aggregate: 'sum',
      field: 'days',
      format: '0,0.[00]',
      filter: { status: 'approved' },
      synonyms: [
        '已批准的休假天数', '批准的休假天数', '休假天数', '请假天数', '请了多少天假', '休了多少天假', '休假', '请假',
        'approved leave', 'approved leave days', 'leave approved', 'leave days', 'days of leave', 'leave taken', 'days taken', 'days off', 'time off',
      ],
      description: 'Days of approved leave, all counted in the month of the first day. Leave that has not begun yet is in it, so it can be more than what was taken by today. What waits, was rejected or was cancelled is not. Ask by leave type, and do not add up different leave types: some count working days and others calendar days. It holds everybody whose leave the reader may see, for a manager also their direct reports.',
    },
  ],
});

export const LeaveRemainingDataset = defineDataset({
  name: 'hr_leave_remaining',
  label: 'Leave Balances',
  description: 'Days of leave that remain, and what they are made of, for the types that take from a balance. HR and administrators see everybody. Anybody else, a manager included, sees only their own.',
  object: 'hr_leave_balance',
  dimensions: [
    {
      name: 'leave_type',
      label: 'Leave Type',
      field: 'leave_type',
      type: 'lookup',
      synonyms: ['假期类型', '假种', '请假类型', '哪种假', 'type of leave', 'kind of leave'],
      description: 'The kind of leave, as the company named it. Only kinds that take from a balance are here; sick leave usually is not.',
    },
    {
      name: 'leave_year',
      label: 'Leave Year Begins',
      field: 'starts_on',
      type: 'date',
      dateGranularity: 'day',
      synonyms: ['假期年度', '假期年度开始', '年度', 'leave year', 'year of the balance'],
      description: 'The first day of the leave year, such as 1 January or 1 April. What remains of a leave year that is over is not days to take.',
    },
  ],
  measures: [
    {
      name: 'leave_days_remaining',
      label: 'Leave Days Remaining',
      derived: { op: 'difference', of: ['days_available', 'days_moved_on', 'days_used', 'days_waiting'] },
      format: '0,0.[00]',
      synonyms: [
        '剩余假期天数', '剩余假期', '剩余天数', '剩下的假', '还剩多少天假', '还有多少天假', '假期余额', '没休的假', '未休天数',
        'remaining leave', 'leave remaining', 'leave left', 'days left', 'days remaining', 'leave balance', 'leave balances', 'unused leave',
      ],
      description: 'What may still be asked for: granted and carried over, less what moved on, is approved or waits. Ask by the day the leave year begins: what remains of a past year is not days to take. It holds everybody whose balance the reader may see, also who has left the company.',
    },
    {
      name: 'days_available',
      label: 'Days Granted and Carried Over',
      derived: { op: 'sum', of: ['days_granted', 'days_carried_over'] },
      format: '0,0.[00]',
      synonyms: ['发放和结转的天数', 'granted and carried over'],
      description: 'All days of the leave year, before anything was taken or moved on.',
    },
    {
      name: 'days_granted',
      label: 'Days Granted',
      aggregate: 'sum',
      field: 'granted',
      format: '0,0.[00]',
      synonyms: ['发放的天数', '发放天数', 'granted days', 'leave granted'],
      description: 'Days that HR granted, without those carried over.',
    },
    {
      name: 'days_carried_over',
      label: 'Days Carried Over',
      aggregate: 'sum',
      field: 'carried',
      format: '0,0.[00]',
      synonyms: ['上年结转的天数', '上年结转', '结转天数', 'carried over', 'carry-over'],
      description: 'Days that came from the leave year before. They are in Leave Days Remaining of this year, and no longer in that of the year before.',
    },
    {
      name: 'days_moved_on',
      label: 'Days Moved On',
      aggregate: 'sum',
      field: 'moved_on',
      format: '0,0.[00]',
      synonyms: ['转入下年的天数', '转入下年', 'moved on'],
      description: 'Days that the next leave year took over.',
    },
    {
      name: 'days_used',
      label: 'Days Taken from Balances',
      aggregate: 'sum',
      field: 'taken',
      format: '0,0.[00]',
      synonyms: ['已扣减的余额天数', 'taken from balances'],
      description: 'Days of approved leave that take from a balance, by leave year. For all approved leave use Leave Days Approved.',
    },
    {
      name: 'days_waiting',
      label: 'Days Held by Waiting Requests',
      aggregate: 'sum',
      field: 'waiting',
      format: '0,0.[00]',
      synonyms: ['待审批申请占用的天数', 'held by waiting requests'],
      description: 'Days of requests that take from a balance and are not decided yet. Waiting leave of other types is not in it.',
    },
  ],
});
