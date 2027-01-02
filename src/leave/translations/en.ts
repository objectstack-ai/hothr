// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { TranslationData } from '@objectstack/spec/system';

/** English: the leave module's names, messages and refusals. */
export const en: TranslationData = {
  packages: {
    'app.objectstack.hothr.leave': { name: 'HotHR Leave', description: 'HotHR leave module — the kinds of leave, the days that HR grants each year, and the requests that take from them.' },
  },
  objects: {
    hr_leave_type: {
      label: 'Leave Type',
      pluralLabel: 'Leave Types',
      description: 'A kind of leave, and whether it takes from a balance',
      fields: {
        name: { label: 'Name' },
        uses_balance: { label: 'Takes from a Balance', help: 'Cannot be changed once leave of this type was asked for.' },
        count_by: { label: 'Counted In', help: 'Cannot be changed once leave of this type was asked for.', options: { working: 'Working Days', calendar: 'Calendar Days' } },
        instructions: { label: 'What to Know', help: 'Shown to whoever asks for this leave, such as when a medical note is needed.' },
        active: { label: 'Active', help: 'Switch off a type that is no longer used.' },
      },
      _views: { all_leave_types: { label: 'All' } },
    },
    hr_leave_balance: {
      label: 'Leave Balance',
      pluralLabel: 'Leave Balances',
      description: 'How many days of one leave type somebody has in one year',
      fields: {
        owner_id: { label: 'Owner' },
        name: { label: 'Title' },
        employee: { label: 'Employee' },
        leave_type: { label: 'Leave Type' },
        starts_on: { label: 'From', help: 'The first day of the leave year. It cannot be changed afterwards.' },
        ends_on: { label: 'Until', help: 'The last day of the leave year. It cannot be changed afterwards.' },
        granted: { label: 'Granted' },
        carried: { label: 'Carried Over', help: 'Days that came from the leave year before. They are taken off what remains there.' },
        moved_on: { label: 'Moved On', help: 'Days that the next leave year took over.' },
        taken: { label: 'Approved' },
        waiting: { label: 'Waiting' },
        remaining: { label: 'Remaining' },
        note: { label: 'Note', help: 'Why it differs from the others. The employee reads it.' },
        granted_by: { label: 'Granted By' },
        carried_by: { label: 'Carried Over By' },
      },
      _views: {
        all_balances: { label: 'All Balances' },
        my_balances: {
          label: 'My Balances',
          emptyState: { title: 'Nothing granted for today\'s leave year', message: 'HR grants the days of each year. Other years are under My Balances, All Years.' },
        },
        my_balances_all_years: { label: 'My Balances, All Years', emptyState: { title: 'Nothing granted yet', message: 'HR grants the days of each year.' } },
      },
      _actions: {
        grant_leave: {
          label: 'Grant for a Year',
          successMessage: 'Employees who got days: {{ result.made }}. Had some already: {{ result.kept }}. Left out by employment type: {{ result.other }}. Left out because it is your own: {{ result.self }}.',
          params: {
            leave_type: { label: 'Leave Type' },
            starts_on: { label: 'From', helpText: 'The first day of the leave year. It lasts twelve months.' },
            granted: { label: 'Days' },
            types: { label: 'Employment Types', options: { full_time: 'Full-time', part_time: 'Part-time', temporary: 'Temporary', intern: 'Intern' } },
          },
        },
      },
    },
    hr_leave_request: {
      label: 'Leave Request',
      pluralLabel: 'Leave Requests',
      description: 'Time off that somebody asks for',
      fields: {
        owner_id: { label: 'Owner' },
        name: { label: 'Title' },
        employee_name: { label: 'Employee Name' },
        employee: { label: 'Employee', help: 'You, unless HR enters it for somebody else.' },
        leave_type: { label: 'Leave Type' },
        start_date: { label: 'First Day' },
        starts_midday: { label: 'Starts at Midday' },
        end_date: { label: 'Last Day' },
        ends_midday: { label: 'Ends at Midday' },
        takes_balance: { label: 'Takes from a Balance' },
        count_by: { label: 'Counted In' },
        counted: { label: 'Counted' },
        days: { label: 'Days', help: 'Without weekends and holidays, by the calendar of the company.' },
        reason: { label: 'Note' },
        balance: { label: 'Balance' },
        status: { label: 'Status', options: { draft: 'Draft', submitted: 'Submitted', approved: 'Approved', rejected: 'Rejected', cancelled: 'Cancelled' } },
        submitted_by: { label: 'Submitted By' },
        approver: { label: 'Approver' },
        manager: { label: 'Manager' },
      },
      _sections: { leave: { label: 'Leave' }, review: { label: 'Approval' } },
      _validations: { leave_dates: { message: 'Last Day must be on or after First Day.' } },
      _relatedLists: { hr_leave_document: { label: 'Documents' } },
      _views: {
        all_leave: { label: 'All Leave' },
        my_leave: { label: 'My Leave', emptyState: { title: 'You have asked for no leave', message: 'Choose New Leave Request, fill in the days and save. Then choose Submit.' } },
        team_calendar: { label: 'My Team Calendar' },
        team_leave: { label: 'My Team' },
        everybody_calendar: { label: 'Calendar' },
      },
      _actions: {
        submit_leave_request: { label: 'Submit', successMessage: 'Sent for approval.' },
        reopen_leave_request: { label: 'Back to Draft' },
        cancel_leave_request: { label: 'Cancel Leave', confirmText: 'Cancel this leave? Its days go back to the balance.' },
        end_leave_early: {
          label: 'End Early',
          params: { end_date: { label: 'Last Day' }, ends_midday: { label: 'Ends at Midday' } },
        },
      },
    },
    hr_leave_document: {
      label: 'Leave Document',
      pluralLabel: 'Leave Documents',
      description: 'A medical note or another paper, for the employee and HR',
      fields: {
        owner_id: { label: 'Owner' },
        name: { label: 'What It Is' },
        leave_request: { label: 'Leave Request' },
        employee: { label: 'Employee' },
        file: { label: 'File' },
        note: { label: 'Note' },
      },
    },
  },
  apps: {
    hr_hothr: {
      label: 'HR',
      navigation: {
        nav_leave: { label: 'Leave Requests' },
        nav_leave_hr: { label: 'Leave Requests' },
        nav_balance: { label: 'Leave Balances' },
        nav_balance_hr: { label: 'Leave Balances' },
        nav_leave_types: { label: 'Leave Types' },
      },
    },
  },
  flows: {
    leave_request_approval: {
      approvals: { approver_review: { label: 'Manager Review' } },
    },
  },
  datasets: {
    hr_leave_approved: {
      label: 'Approved Leave',
      description: 'Days of leave that were approved, by the month of the first day. HR and administrators see everybody. A manager sees their own and the leave of their direct reports. Anybody else, finance included, sees only their own. Do not add up different leave types: some count working days and others calendar days.',
      dimensions: {
        leave_type: { label: 'Leave Type', description: 'The kind of leave, as the company named it, such as annual leave or sick leave. Some kinds count working days and others calendar days.' },
        first_day: { label: 'First Day', description: 'The first day of the leave. All its days count there, also those of the next month or the next year.' },
      },
      measures: {
        leave_days_approved: { label: 'Leave Days Approved', description: 'Days of approved leave, all counted in the month of the first day. Leave that has not begun yet is in it, so it can be more than what was taken by today. What waits, was rejected or was cancelled is not. Ask by leave type, and do not add up different leave types: some count working days and others calendar days. It holds everybody whose leave the reader may see, for a manager also their direct reports.' },
      },
    },
    hr_leave_remaining: {
      label: 'Leave Balances',
      description: 'Days of leave that remain, and what they are made of, for the types that take from a balance. HR and administrators see everybody. Anybody else, a manager included, sees only their own.',
      dimensions: {
        leave_type: { label: 'Leave Type', description: 'The kind of leave, as the company named it. Only kinds that take from a balance are here; sick leave usually is not.' },
        leave_year: { label: 'Leave Year Begins', description: 'The first day of the leave year, such as 1 January or 1 April. What remains of a leave year that is over is not days to take.' },
      },
      measures: {
        leave_days_remaining: { label: 'Leave Days Remaining', description: 'What may still be asked for: granted and carried over, less what moved on, is approved or waits. Ask by the day the leave year begins: what remains of a past year is not days to take. It holds everybody whose balance the reader may see, also who has left the company.' },
        days_available: { label: 'Days Granted and Carried Over', description: 'All days of the leave year, before anything was taken or moved on.' },
        days_granted: { label: 'Days Granted', description: 'Days that HR granted, without those carried over.' },
        days_carried_over: { label: 'Days Carried Over', description: 'Days that came from the leave year before. They are in Leave Days Remaining of this year, and no longer in that of the year before.' },
        days_moved_on: { label: 'Days Moved On', description: 'Days that the next leave year took over.' },
        days_used: { label: 'Days Taken from Balances', description: 'Days of approved leave that take from a balance, by leave year. For all approved leave use Leave Days Approved.' },
        days_waiting: { label: 'Days Held by Waiting Requests', description: 'Days of requests that take from a balance and are not decided yet. Waiting leave of other types is not in it.' },
      },
    },
  },
  books: {
    hr_leave_manual: {
      label: 'HotHR Leave Manual',
      description: 'The working calendar to begin with, granting the days of a year, asking for leave, who approves it, who reads what, and what each figure counts.',
      groups: { leave: { label: 'Leave' } },
    },
  },
};
