// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { P } from '@objectstack/spec';
import type { Action } from '@objectstack/spec/ui';

/**
 * Grant for a Year (docs/phases/04/design.md): a balance of twelve months for every active
 * employee of the chosen employment types who has none in that time. An empty
 * *Granted* is filled, and a number that is there is left alone, so it can be
 * run again for who joined since. Whoever runs it is left out, and it says so.
 *
 * An action writes as the platform, so it says itself who granted, for the notice of
 * `../flows/balance-notice.flow.ts`. Each balance is saved by itself: a run that is cut off is finished by running it again.
 */
export const GrantLeaveAction: Action = {
  name: 'grant_leave',
  label: 'Grant for a Year',
  icon: 'calendar-plus',
  objectName: 'hr_leave_balance',
  type: 'script',
  locations: ['list'],
  visible: P`"hr_specialist" in current_user.positions`,
  refreshAfter: true,
  successMessage: 'Employees who got days: {{ result.made }}. Had some already: {{ result.kept }}. Left out by employment type: {{ result.other }}. Left out because it is your own: {{ result.self }}.',
  refusals: {
    FORBIDDEN: { message: 'Only HR grants leave.', status: 403 },
  },
  params: [
    {
      name: 'leave_type', label: 'Leave Type', type: 'lookup', reference: 'hr_leave_type', required: true,
      lookupFilters: [{ field: 'uses_balance', operator: 'eq', value: true }, { field: 'active', operator: 'eq', value: true }],
    },
    { name: 'starts_on', label: 'From', type: 'date', required: true, helpText: 'The first day of the leave year. It lasts twelve months.' },
    { name: 'granted', label: 'Days', type: 'number', required: true },
    {
      name: 'types', label: 'Employment Types', type: 'select', multiple: true, required: true,
      defaultValue: ['full_time', 'part_time', 'temporary', 'intern'],
      options: [
        { value: 'full_time', label: 'Full-time' }, { value: 'part_time', label: 'Part-time' },
        { value: 'temporary', label: 'Temporary' }, { value: 'intern', label: 'Intern' },
      ],
    },
  ],
  body: {
    language: 'js',
    capabilities: ['api.read', 'api.write'],
    timeoutMs: 30000,
    source: `
      const positions = (ctx.session && Array.isArray(ctx.session.positions)) ? ctx.session.positions : [];
      if (!positions.includes('hr_specialist')) throw Object.assign(new Error('grant_leave: the caller is not HR'), { code: 'FORBIDDEN' });
      const day = (value) => String(value).trim().slice(0, 10);
      const idOf = (ref) => String((ref && typeof ref === 'object' ? ref.id : ref) || '');
      const me = String(ctx.session.userId);
      const from = day(input.starts_on);
      const end = new Date(from + 'T00:00:00Z');
      end.setUTCFullYear(end.getUTCFullYear() + 1);
      end.setUTCDate(end.getUTCDate() - 1);
      const until = end.toISOString().slice(0, 10);
      const leaveType = String(input.leave_type);
      const B = ctx.api.object('hr_leave_balance');
      const people = await ctx.api.object('hr_employee').find({ where: { status: 'active' }, fields: ['id', 'user', 'employment_type'], top: 100000 });
      const rows = await B.find({
        where: { leave_type: leaveType, starts_on: { $lte: until }, ends_on: { $gte: from } }, fields: ['id', 'employee', 'granted'], top: 100000,
      });
      const have = new Map();
      for (const row of rows) have.set(idOf(row.employee), (have.get(idOf(row.employee)) || []).concat(row));
      const chosen = Array.isArray(input.types) ? input.types : [input.types];
      const said = { made: 0, kept: 0, self: 0, other: 0 };
      for (const person of people) {
        if (!chosen.includes(person.employment_type)) { said.other += 1; continue; }
        const mine = have.get(String(person.id)) || [];
        if (mine.some((b) => b.granted !== null && b.granted !== undefined)) { said.kept += 1; continue; }
        if (idOf(person.user) === me) { said.self += 1; continue; }
        try {
          if (mine.length) await B.update({ id: mine[0].id, granted: Number(input.granted), granted_by: me }, { where: { id: mine[0].id } });
          else await B.insert({ employee: String(person.id), leave_type: leaveType, starts_on: from, ends_on: until, granted: Number(input.granted), granted_by: me });
        } catch (error) {
          // Their own account was filled in since the list was read.
          const now = await ctx.api.object('hr_employee').findOne({ where: { id: person.id }, fields: ['id', 'user'] });
          if (!now || idOf(now.user) !== me) throw error;
          said.self += 1;
          continue;
        }
        said.made += 1;
      }
      return said;
    `,
  },
};
