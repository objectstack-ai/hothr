// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { Hook, HookContext } from '@objectstack/spec/data';
import type { HookApi } from './_hook-api';

/**
 * The name, the account, the first or the last day, or the status of an employee changed: their lists that are not finished follow. This hook
 * only says who changed the record; what follows from it is decided by the hook of the list, which reads the employee again
 * (`../../checklist/objects/checklist.hook.ts`).
 *
 * - It runs after the change is saved (`async`), so it neither refuses nor delays what HR does on the record. What it could
 *   not do is made good by `../../checklist/flows/checklist-nightly.flow.ts`.
 * - It is in the base package, because a module has no hooks on an object of another package. With the checklist module switched
 *   off there is nothing to follow.
 * - ⛔ Not a flow: administrators of the organization, and whoever reads everything by a set of the platform, read the platform's log of
 *   runs, which counts the records that each step changed. It would show them that somebody has a list, and of which kind, before *Start*.
 */
const checklistFollowsEmployee: Hook = {
  name: 'checklist_follows_employee',
  object: 'hr_employee',
  events: ['afterUpdate'],
  priority: 100,
  runAs: 'system',
  async: true,
  description: 'Move, hand over or cancel the checklists that are not finished when the record of the employee changes.',
  handler: async (ctx: HookContext) => {
    const api = ctx.api as HookApi | undefined;
    const before = (ctx.previous ?? {}) as Record<string, unknown>;
    if (!api || !before.id) return;
    const input = (ctx.input ?? {}) as Record<string, unknown>;
    const text = (value: unknown): string => String((value instanceof Date ? value.toISOString() : value && typeof value === 'object' ? (value as { id?: unknown }).id : value) ?? '');
    const changed = ['name', 'user', 'status'].some((f) => f in input && text(input[f]) !== text(before[f]))
      || ['hire_date', 'planned_last_day', 'last_day'].some((f) => f in input && text(input[f]).slice(0, 10) !== text(before[f]).slice(0, 10));
    if (!changed) return;
    const L = api.object('hr_checklist');
    for (const list of await L.find({ where: { employee: String(before.id), status: { $in: ['preparing', 'under_way'] } }, fields: ['id'], top: 10 })) {
      await L.update({ id: String(list.id), follow_by: ctx.user?.id ?? null }, { where: { id: String(list.id) } });
    }
  },
};

export default checklistFollowsEmployee;
