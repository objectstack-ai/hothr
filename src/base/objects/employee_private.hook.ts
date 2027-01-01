// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import type { Hook, HookContext } from '@objectstack/spec/data';
import type { HookApi } from './_hook-api';

/**
 * The private details belong to the user that the employee's Account names, and stay
 * with their employee, who is held until the write is saved (`./employee.hook.ts`).
 * The reason for leaving is written by HR and an administrator: the person neither
 * reads nor writes it, which a permission set cannot say for their own record alone.
 */
const employeePrivateOwner: Hook = {
  name: 'employee_private_owner',
  object: 'hr_employee_private',
  events: ['beforeInsert', 'beforeUpdate'],
  priority: 100,
  runAs: 'system',
  refusals: {
    FORBIDDEN: { message: 'Only HR or an administrator writes the reason for leaving.', status: 403 },
    CONFLICT: { message: 'The employee of this record cannot be changed.', status: 409 },
  },
  description: 'Hand the private details to the employee\'s user, and keep them with their employee.',
  handler: async (ctx: HookContext) => {
    const input = (ctx.input ?? {}) as Record<string, unknown>;
    const previous = (ctx.previous ?? {}) as Record<string, unknown>;
    const api = ctx.api as HookApi | undefined;
    if (!api) return;
    const idOf = (ref: unknown): string | null => {
      const id = ref && typeof ref === 'object' ? (ref as { id?: unknown }).id : ref;
      return id ? String(id) : null;
    };
    if (ctx.user?.id && !ctx.session?.isSystem && 'leave_reason' in input) {
      const positions = (ctx.session?.positions ?? []) as string[];
      if (!['hr_specialist', 'platform_admin', 'org_owner', 'org_admin'].some((p) => positions.includes(p))) {
        const message = 'Only HR or an administrator writes the reason for leaving.';
        throw Object.assign(new Error(message), { code: 'FORBIDDEN', status: 403, userMessage: message });
      }
    }
    const employee = idOf(previous.employee) ?? idOf(input.employee);
    if (previous.employee && 'employee' in input && idOf(input.employee) !== employee) {
      const message = 'The employee of this record cannot be changed.';
      throw Object.assign(new Error(message), { code: 'CONFLICT', status: 409, userMessage: message });
    }
    const held = { where: { id: employee ?? '' }, fields: ['user'], lockRows: true };
    const [person] = employee ? await api.object('hr_employee').find(held) : [];
    input.owner_id = idOf(person?.user);
  },
};

/** The platform restores a record with the owner it had; Account may name somebody else by now. */
const employeePrivateRestored: Hook = {
  name: 'employee_private_restored',
  object: 'hr_employee_private',
  events: ['afterRestore'],
  priority: 100,
  runAs: 'system',
  description: 'Hand a restored record to the user that the employee\'s Account names now.',
  handler: async (ctx: HookContext) => {
    const api = ctx.api as HookApi | undefined;
    const id = (ctx.result as { id?: unknown } | undefined)?.id ?? (ctx.input as { id?: unknown } | undefined)?.id;
    if (!api || !id) return;
    const row = await api.object('hr_employee_private').findOne({ where: { id: String(id) }, fields: ['id', 'employee'] });
    if (row) await api.object('hr_employee_private').update({ id: String(id), employee: row.employee }, { where: { id: String(id) } });
  },
};

export default [employeePrivateOwner, employeePrivateRestored];
