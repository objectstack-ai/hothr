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
 * - Neither a planned day nor the end of a probation is before the first day. ⛔ That is judged
 *   here and not on the object, and only for who may read the date.
 * - `dates_key` changes with the day on which somebody leaves, and `data_key` with Keep Data
 *   Until: what a notice was sent for. `left_by_run` is the day on
 *   which the run made somebody Left. `contract_entered` and `probation_entered` are the day on
 *   which that date was entered. The runs read all of them, and ⛔ never write one by itself: that
 *   would be a line in the history that everybody reads.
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
    VALIDATION_FAILED: {
      message: 'Planned Last Day must be on or after Joined On.',
      status: 400,
      reasons: {
        planned: { message: 'Planned Last Day must be on or after Joined On.' },
        probation: { message: 'Probation Ends On must be on or after Joined On.' },
      },
    },
    CONFLICT: { message: 'The planned last day was changed meanwhile.', status: 409 },
  },
  description: 'Who writes the dates of leaving, and the dates that the system fills.',
  handler: async (ctx: HookContext) => {
    const input = (ctx.input ?? {}) as Record<string, unknown>;
    const previous = (ctx.previous ?? {}) as Record<string, unknown>;
    const api = ctx.api as HookApi | undefined;
    if (!api) return;
    const day = (value: unknown): string => (value instanceof Date ? value.toISOString() : String(value ?? '')).trim().slice(0, 10);
    const key = (): string => `${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
    const person = Boolean(ctx.user?.id) && !ctx.session?.isSystem;
    // ./employee.hook.ts holds the same row already; this one does not count on it.
    const held = { where: { id: String(previous.id ?? '') }, lockRows: true };
    const [stored] = previous.id ? await api.object('hr_employee').find(held) : [];
    const was = stored ?? previous;
    const wasLeft = was.status === 'left';
    const organization = was.organization_id ?? ctx.session?.organizationId ?? input.organization_id ?? null;

    const positions = (ctx.session?.positions ?? []) as string[];
    /** One of these permission sets, given to the writer directly, in force now and in this organization. */
    const given = async (sets: string[]): Promise<boolean> => {
      const now = new Date().toISOString();
      return Boolean(await api.object('sys_user_permission_set').findOne({
        where: {
          user_id: String(ctx.user?.id), permission_set: { $in: sets },
          $and: [{ $or: [{ valid_until: null }, { valid_until: { $gt: now } }] }, { $or: [{ valid_from: null }, { valid_from: { $lte: now } }] }, { $or: [{ organization_id: null }, { organization_id: organization }] }],
        },
        fields: ['id'],
      }));
    };
    const named = ['planned_last_day', 'keep_data_until', 'data_reviewed_on'].some((f) => f in input);
    const joining = 'hire_date' in input || 'planned_last_day' in input || 'probation_end_date' in input;
    // The system, HR and who administers the platform. ⛔ Not an administrator of the organization
    // alone, who reads no employee record. HR by a position that the customer made does not count:
    // what a position hands out is not read here.
    const keeper = !person || ['hr_specialist', 'platform_admin'].some((p) => positions.includes(p)) || ((named || joining) && await given(['hr_specialist']));
    if (named && !keeper) {
      const message = 'Only HR or an administrator writes the planned last day and how long data is kept.';
      throw Object.assign(new Error(message), { code: 'FORBIDDEN', status: 403, userMessage: message });
    }
    if (joining) {
      // ⛔ Judged only for who may read the date: to anybody else the answer would tell it.
      const stands = (f: string): string => day(f in input ? input[f] : was[f]);
      const early = (f: string): boolean => Boolean(stands(f) && stands('hire_date') && stands(f) < stands('hire_date'));
      const refuse = (message: string, reason: string): Error => Object.assign(new Error(message), { code: 'VALIDATION_FAILED', status: 400, userMessage: message, reason });
      if (keeper && String(input.status ?? was.status ?? 'active') === 'active' && early('planned_last_day')) throw refuse('Planned Last Day must be on or after Joined On.', 'planned');
      if (early('probation_end_date')) {
        const FINANCE = ['hr_finance_manager', 'hr_expense_accountant'];
        if (keeper || !(FINANCE.some((p) => positions.includes(p)) || await given(FINANCE))) throw refuse('Probation Ends On must be on or after Joined On.', 'probation');
      }
    }

    for (const [f, entered] of [['contract_end_date', 'contract_entered'], ['probation_end_date', 'probation_entered']] as const) {
      if (f in input && day(input[f]) !== day(was[f])) input[entered] = new Date().toISOString().slice(0, 10);
    }

    if (String(input.status ?? was.status ?? 'active') === 'active') {
      // Coming back empties them; the change history keeps them.
      input.last_day = null;
      input.keep_data_until = null;
      input.data_reviewed_on = null;
      input.left_by_run = null;
      if (input.planned_last_day && day(input.planned_last_day) !== day(was.planned_last_day)) input.dates_key = key();
      return;
    }

    // Also when HR has set them to Left meanwhile: with the day that HR entered, and no notice of another.
    if (!person && previous.id && input.planned_last_day) {
      if (day(input.planned_last_day) !== day(was.planned_last_day)) {
        const message = 'The planned last day was changed meanwhile.';
        throw Object.assign(new Error(message), { code: 'CONFLICT', status: 409, userMessage: message });
      }
      input.last_day = day(was.planned_last_day);
      input.left_by_run = new Date().toISOString().slice(0, 10);
    }
    input.planned_last_day = null;

    const last = day('last_day' in input ? input.last_day : was.last_day);
    if (!wasLeft && last !== day(was.planned_last_day)) input.dates_key = key();
    const setting = await api.object('hr_setting').findOne({ where: { organization_id: organization }, fields: ['id', 'keep_data_months'] });
    const months = Number(setting?.keep_data_months ?? 0);
    if (months && /^\d{4}-\d{2}-\d{2}$/.test(last)) {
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
    }
    // ⛔ Not dates_key: by that one the run knows of whom HR has heard that they left.
    if (input.keep_data_until && day(input.keep_data_until) !== day(was.keep_data_until)) input.data_key = key();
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
