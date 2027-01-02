// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { ObjectSchema, Field } from '@objectstack/spec/data';
import { F, P } from '@objectstack/spec';

/** The days of the requests in one status, added up by the platform. */
const sumOf = (status: string, label: string) => Field.summary({
  label,
  readonly: true,
  scale: 1,
  summaryOperations: { object: 'hr_leave_request', field: 'days', function: 'sum', relationshipField: 'balance', filter: { status: { $in: [status] } } },
});

/**
 * How many days of one leave type somebody has in one leave year
 * (docs/phases/04/design.md). Two balances of one person and type never overlap, and
 * nobody writes their own (`./leave_balance.hook.ts`).
 *
 * *Moved On* is what the next balance took over as *Carried Over*; the system writes it.
 * `granted_by` and `carried_by` keep who last wrote each number: when that user
 * becomes the employee of the balance, `../flows/balance-notice.flow.ts` tells HR.
 */
export const LeaveBalance = ObjectSchema.create({
  name: 'hr_leave_balance',
  label: 'Leave Balance',
  pluralLabel: 'Leave Balances',
  icon: 'scale',
  color: 'teal',
  description: 'How many days of one leave type somebody has in one year',
  sharingModel: 'private',
  access: { default: 'private' },
  userActions: { transfer: false },
  nameField: 'name',
  highlightFields: ['employee', 'leave_type', 'starts_on', 'granted', 'taken', 'waiting', 'remaining'],
  fields: {
    // The user named by the employee's Account, written by the hook.
    // On no form and no record page, but not `hidden`: the chip above *My ...* lists would then read `owner_id` and the id of the person (#172).
    owner_id: Field.lookup('sys_user', { label: 'Owner', system: true, readonly: false, required: false, visibleWhen: P`false` }),
    name: Field.text({ label: 'Title', readonly: true, maxLength: 320 }),
    employee: Field.lookup('hr_employee', { label: 'Employee', required: true, deleteBehavior: 'restrict', referenceNameVisible: true }),
    leave_type: Field.lookup('hr_leave_type', {
      label: 'Leave Type', required: true, deleteBehavior: 'restrict', lookupFilters: [{ field: 'uses_balance', operator: 'eq', value: true }],
    }),
    starts_on: Field.date({ label: 'From', required: true, description: 'The first day of the leave year. It cannot be changed afterwards.' }),
    ends_on: Field.date({ label: 'Until', required: true, description: 'The last day of the leave year. It cannot be changed afterwards.' }),
    granted: Field.number({ label: 'Granted', min: 0, max: 366, scale: 2 }),
    carried: Field.number({ label: 'Carried Over', min: 0, max: 366, scale: 2, description: 'Days that came from the leave year before. They are taken off what remains there.' }),
    moved_on: Field.number({ label: 'Moved On', readonly: true, scale: 2, defaultValue: 0, description: 'Days that the next leave year took over.' }),
    taken: sumOf('approved', 'Approved'),
    waiting: sumOf('submitted', 'Waiting'),
    remaining: Field.formula({
      label: 'Remaining',
      returnType: 'number',
      scale: 2,
      expression: F`coalesce(record.granted, 0) + coalesce(record.carried, 0) - coalesce(record.moved_on, 0) - coalesce(record.taken, 0) - coalesce(record.waiting, 0)`,
    }),
    note: Field.text({ label: 'Note', maxLength: 255, description: 'Why it differs from the others. The employee reads it.' }),
    granted_by: Field.lookup('sys_user', { label: 'Granted By', readonly: true, hidden: true }),
    carried_by: Field.lookup('sys_user', { label: 'Carried Over By', readonly: true, hidden: true }),
  },
  indexes: [{ fields: ['employee', 'leave_type', 'starts_on'], unique: 'organization' }],
  enable: { trackHistory: true, files: false, feeds: false, apiEnabled: true },
});
