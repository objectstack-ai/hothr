// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { Hook, HookContext } from '@objectstack/spec/data';
import type { HookApi } from '../../base/objects/_hook-api';

/**
 * How a type counts stands once a request of it was sent. Otherwise HR could switch
 * a type off its balance, send a request, and switch it back (docs/phases/04/design.md).
 */
const leaveTypeRules: Hook = {
  name: 'leave_type_rules',
  object: 'hr_leave_type',
  events: ['beforeUpdate'],
  priority: 100,
  runAs: 'system',
  refusals: {
    CONFLICT: { message: 'Leave of this type was asked for, so this stays. Switch the type off and make another.', status: 409 },
  },
  description: 'How a type counts stands once a request of it was sent.',
  handler: async (ctx: HookContext) => {
    const input = (ctx.input ?? {}) as Record<string, unknown>;
    const previous = (ctx.previous ?? {}) as Record<string, unknown>;
    const api = ctx.api as HookApi | undefined;
    if (!api) return;
    if (!('uses_balance' in input) && !('count_by' in input)) return;
    // Held, as a request that is sent holds it: one of the two waits and then sees the other.
    const held = { where: { id: String(previous.id) }, top: 1, lockRows: true };
    const stored = (await api.object('hr_leave_type').find(held))[0] ?? previous;
    const balance = 'uses_balance' in input && Boolean(input.uses_balance) !== Boolean(stored.uses_balance);
    const counted = 'count_by' in input && input.count_by !== stored.count_by;
    if (!balance && !counted) return;
    const sent = await api.object('hr_leave_request').findOne({ where: { leave_type: String(previous.id), status: { $ne: 'draft' } }, fields: ['id'] });
    const message = 'Leave of this type was asked for, so this stays. Switch the type off and make another.';
    if (sent) throw Object.assign(new Error(message), { code: 'CONFLICT', status: 409, userMessage: message });
  },
};

export default [leaveTypeRules];
