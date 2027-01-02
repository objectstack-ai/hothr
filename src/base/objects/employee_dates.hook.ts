// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { Hook, HookContext } from '@objectstack/spec/data';
import type { HookApi } from './_hook-api';

/**
 * Leaving, and how long data is kept (docs/phases/06/design.md, *The dates*).
 *
 * - **Planned Last Day, Keep Data Until and Data Reviewed On are written by HR and
 *   administrators alone.** Nobody else reads them (`../security/permission-sets.ts`), so
 *   naming one is refused whatever its value: a refusal that depended on it would tell it.
 * - A planned day is for who is Active, and the other two for who is Left.
 * - **The nightly run hands over the planned day it read** (`../flows/employee-leaving-nightly.flow.ts`).
 *   HR may have changed or emptied it since, so it is compared with the stored one,
 *   held until the write is saved.
 * - Keep Data Until is the last day plus the months of the HR Settings, and the last day
 *   of a shorter month. It is filled when somebody becomes Left, and by the nightly run
 *   where it is empty. A date that is there stays, also when the months change; only when
 *   Last Day is corrected does it follow, unless HR had chosen it.
 */
const employeeDates: Hook = {
  name: 'employee_dates',
  object: 'hr_employee',
  events: ['beforeInsert', 'beforeUpdate'],
  // After `./employee.hook.ts`.
  priority: 110,
  runAs: 'system',
  refusals: {
    FORBIDDEN: { message: 'Only HR or an administrator writes the planned last day and how long data is kept.', status: 403 },
    CONFLICT: { message: 'The planned last day was changed meanwhile.', status: 409 },
  },
  description: 'Who writes the dates of leaving, and the dates that the system fills.',
  handler: async (ctx: HookContext) => {
    const input = (ctx.input ?? {}) as Record<string, unknown>;
    const previous = (ctx.previous ?? {}) as Record<string, unknown>;
    const api = ctx.api as HookApi | undefined;
    if (!api) return;
    const day = (value: unknown): string => (value instanceof Date ? value.toISOString() : String(value ?? '')).trim().slice(0, 10);
    const person = Boolean(ctx.user?.id) && !ctx.session?.isSystem;
    if (person && ['planned_last_day', 'keep_data_until', 'data_reviewed_on'].some((f) => f in input)) {
      const positions = (ctx.session?.positions ?? []) as string[];
      const now = new Date().toISOString();
      const allowed = ['hr_specialist', 'platform_admin', 'org_owner', 'org_admin'].some((p) => positions.includes(p))
        // HR by the permission set, given to them directly.
        || await api.object('sys_user_permission_set').findOne({
          where: { user_id: String(ctx.user?.id), permission_set: 'hr_specialist', $and: [{ $or: [{ valid_until: null }, { valid_until: { $gt: now } }] }, { $or: [{ valid_from: null }, { valid_from: { $lte: now } }] }] },
          fields: ['id'],
        });
      if (!allowed) {
        const message = 'Only HR or an administrator writes the planned last day and how long data is kept.';
        throw Object.assign(new Error(message), { code: 'FORBIDDEN', status: 403, userMessage: message });
      }
    }

    // ./employee.hook.ts holds the same row already; this one does not count on it.
    const held = { where: { id: String(previous.id ?? '') }, lockRows: true };
    const [stored] = previous.id ? await api.object('hr_employee').find(held) : [];
    const was = stored ?? previous;
    const wasLeft = was.status === 'left';
    if (String(input.status ?? was.status ?? 'active') === 'active') {
      // Coming back empties them; the change history keeps them.
      input.last_day = null;
      input.keep_data_until = null;
      input.data_reviewed_on = null;
      return;
    }

    // Also when HR has set them to Left meanwhile: with the day that HR entered, and no notice of another.
    if (!person && previous.id && input.planned_last_day) {
      if (day(input.planned_last_day) !== day(was.planned_last_day)) {
        const message = 'The planned last day was changed meanwhile.';
        throw Object.assign(new Error(message), { code: 'CONFLICT', status: 409, userMessage: message });
      }
      input.last_day = day(was.planned_last_day);
    }
    input.planned_last_day = null;

    const last = day('last_day' in input ? input.last_day : was.last_day);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(last)) return;
    const organization = was.organization_id ?? input.organization_id ?? ctx.session?.organizationId ?? null;
    const setting = await api.object('hr_setting').findOne({ where: { organization_id: organization }, fields: ['id', 'keep_data_months'] });
    const months = Number(setting?.keep_data_months ?? 0);
    if (!months) return;
    const until = (from: string): string => {
      const [year, month, date] = from.split('-').map(Number) as [number, number, number];
      const lastOfMonth = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
      return new Date(Date.UTC(year, month - 1 + months, Math.min(date, lastOfMonth))).toISOString().slice(0, 10);
    };
    const keep = day('keep_data_until' in input ? input.keep_data_until : was.keep_data_until);
    // HR who empties it on somebody who is Left gets the number of the next night.
    if (!keep) {
      if (!wasLeft || !person) input.keep_data_until = until(last);
    } else if (wasLeft && !('keep_data_until' in input) && last !== day(was.last_day) && keep === until(day(was.last_day))) {
      input.keep_data_until = until(last);
    }
  },
};

/** Who comes back has private details again, empty, where HR had deleted them. */
const employeeCameBack: Hook = {
  name: 'employee_came_back',
  object: 'hr_employee',
  events: ['afterUpdate'],
  priority: 100,
  runAs: 'system',
  description: 'Create empty private details for somebody who comes back and has none.',
  handler: async (ctx: HookContext) => {
    const input = (ctx.input ?? {}) as Record<string, unknown>;
    const previous = (ctx.previous ?? {}) as Record<string, unknown>;
    const api = ctx.api as HookApi | undefined;
    if (!api || input.status !== 'active' || previous.status !== 'left') return;
    const employee = String(previous.id ?? input.id);
    if (await api.object('hr_employee_private').findOne({ where: { employee }, fields: ['id'] })) return;
    await api.object('hr_employee_private').insert({ employee });
  },
};

export default [employeeDates, employeeCameBack];
