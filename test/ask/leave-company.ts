// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { expectOk, type RunningApp } from '../kit/app';
import { decideOn, enter, type Employee } from './company';

/**
 * The company of the worked example of docs/phases/04/design.md, after step 7, on a running server, over HTTP.
 * ⛔ The numbers are written by hand from the steps of the example. A total of what is approved adds the 7.5 working
 * days of annual leave to the 98 calendar days of parental leave: it shows that the company is complete, and is no answer to anybody.
 */
export const MEASURES: Record<string, string> = { leave_days_approved: 'hr_leave_approved', leave_days_remaining: 'hr_leave_remaining' };
export const TOTALS: Record<string, Record<string, number>> = {
  dana: { leave_days_approved: 105.5, leave_days_remaining: 53.5 },
  mark: { leave_days_approved: 105.5, leave_days_remaining: 5 },
  omar: { leave_days_approved: 5, leave_days_remaining: 10 },
  li: { leave_days_approved: 2.5, leave_days_remaining: 0.5 },
  ruth: { leave_days_approved: 0, leave_days_remaining: 10 },
};

const PEOPLE: [key: string, name: string, manager?: string, position?: string][] = [
  ['omar', 'Omar', undefined, 'hr_finance_manager'], ['dana', 'Dana', 'omar', 'hr_specialist'], ['mark', 'Mark', 'omar'], ['li', 'Li', 'mark'],
  ['ruth', 'Ruth', 'omar', 'hr_expense_accountant'],
];

export const setUp = async (app: RunningApp): Promise<Record<string, Employee>> => {
  const { owner, database } = app;
  const people: Record<string, Employee> = {};
  const records: Record<string, string> = {};
  for (const [key, name, manager, position] of PEOPLE) {
    people[key] = await enter(app, key, name, 'hr_employee');
    if (position) await owner.create('sys_user_position', { user_id: people[key].id, position });
    if (manager) expectOk(await owner.call('POST', '/auth/admin/set-user-manager', { userId: people[key].id, managerId: people[manager]!.id }), `manager of ${key}`);
  }
  const { dana } = people as { dana: Employee };
  const employee = async (key: string, name: string, more: Record<string, unknown>) => {
    records[key] = (await owner.create('hr_employee', { employee_number: `E${Object.keys(records).length + 1}`, name, hire_date: '2025-01-06', ...more })).id;
  };
  for (const [key, name] of PEOPLE) await employee(key, name, { user: people[key]!.id });
  // Workers without an account, whose manager is Mark.
  for (const [key, name] of [['sam', 'Sam'], ['ana', 'Ana']] as const) await employee(key, name, { manager: people.mark!.id });

  // Monday to Friday; 8 to 12 February 2027 are holidays, and Saturday the 6th is worked instead.
  const worked = '09:00-18:00';
  const calendar = (await owner.create('sys_work_calendar', {
    code: 'std', name: 'Company', timezone: 'UTC', is_default: true, maintained_from: '2026-01-01', maintained_through: '2028-12-31',
    monday_periods: worked, tuesday_periods: worked, wednesday_periods: worked, thursday_periods: worked, friday_periods: worked,
  })).id;
  for (const day of ['08', '09', '10', '11', '12']) await owner.create('sys_work_calendar_exception', { calendar, date: `2027-02-${day}`, kind: 'off' });
  await owner.create('sys_work_calendar_exception', { calendar, date: '2027-02-06', kind: 'on', periods: worked });

  const type = async (name: string) => (await database.query<{ id: string }>(`select id from hr_leave_type where name = '${name}'`))[0]!.id;
  const annual = await type('Annual Leave');
  const sick = await type('Sick Leave');
  const parental = (await dana.user.create('hr_leave_type', { name: 'Parental Leave', uses_balance: false, count_by: 'calendar' })).id;

  const year = { leave_type: annual, starts_on: '2027-01-01' };
  expectOk(await dana.user.action('hr_leave_balance', 'grant_leave', { ...year, granted: 10, types: ['full_time', 'part_time', 'temporary', 'intern'] }), 'grant a year');
  await owner.create('hr_leave_balance', { ...year, ends_on: '2027-12-31', employee: records.dana, granted: 10 });
  const [li] = await database.query<{ id: string }>(`select id from hr_leave_balance where employee = '${records.li}'`);
  expectOk(await dana.user.call('PATCH', `/data/hr_leave_balance/${li!.id}`, { granted: 5 }), 'the days of Li');

  const leave = async (by: string, request: Record<string, unknown>, approver?: string) => {
    const { id } = await people[by]!.user.create('hr_leave_request', request);
    expectOk(await people[by]!.user.call('PATCH', `/data/hr_leave_request/${id}`, { status: 'submitted' }), `leave by ${by}`);
    if (approver) await decideOn(app, people[approver]!, id, 'approve');
  };
  await leave('li', { leave_type: annual, start_date: '2027-02-05', starts_midday: true, end_date: '2027-02-15' }, 'mark');
  await leave('li', { leave_type: annual, start_date: '2027-03-01', end_date: '2027-03-02' });
  await leave('mark', { leave_type: annual, start_date: '2027-03-01', end_date: '2027-03-05' }, 'omar');
  await leave('dana', { employee: records.sam, leave_type: sick, start_date: '2027-03-02', end_date: '2027-03-03' });
  await leave('dana', { employee: records.ana, leave_type: parental, start_date: '2027-03-01', end_date: '2027-06-06' }, 'mark');
  await leave('omar', { leave_type: sick, start_date: '2027-04-05', end_date: '2027-04-05' });
  await leave('dana', { leave_type: annual, start_date: '2027-04-12', end_date: '2027-04-13' });
  return people;
};
