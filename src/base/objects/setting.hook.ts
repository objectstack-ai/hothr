// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { Hook, HookContext } from '@objectstack/spec/data';
import type { HookApi } from './_hook-api';

/**
 * Who keeps the HR settings (#86): an administrator, whatever a
 * permission set made by the customer says. There is one record, which nobody deletes,
 * administrators included. Two that are created in the same moment are stopped by the
 * index on the object.
 */
const settingRules: Hook = {
  name: 'setting_rules',
  object: 'hr_setting',
  events: ['beforeInsert', 'beforeUpdate', 'beforeDelete'],
  priority: 100,
  runAs: 'system',
  refusals: {
    FORBIDDEN: {
      message: 'Only an administrator changes the HR settings.',
      status: 403,
      reasons: {
        admin_only: { message: 'Only an administrator changes the HR settings.' },
        kept: { message: 'The HR settings are not deleted. Open them and change what they say instead.' },
      },
    },
    CONFLICT: {
      message: 'The HR settings exist already. Open them and change them there.',
      status: 409,
      reasons: { exists: { message: 'The HR settings exist already. Open them and change them there.' } },
    },
  },
  description: 'Only an administrator changes the HR settings; there is one record, and nobody deletes it.',
  handler: async (ctx: HookContext) => {
    // The refusal envelope, repeated in every handler that refuses: a lowered body
    // has no module scope.
    function refuse(message: string, code: string, status: number, reason: string): Error {
      return Object.assign(new Error(message), { code, status, userMessage: message, reason });
    }
    const person = Boolean(ctx.user?.id) && !ctx.session?.isSystem;
    const admin = ((ctx.session?.positions ?? []) as string[]).some((p) => ['platform_admin', 'org_owner', 'org_admin'].includes(p));
    if (person && !admin) throw refuse('Only an administrator changes the HR settings.', 'FORBIDDEN', 403, 'admin_only');
    if (ctx.event === 'beforeDelete') {
      if (person) throw refuse('The HR settings are not deleted. Open them and change what they say instead.', 'FORBIDDEN', 403, 'kept');
      return;
    }
    const input = (ctx.input ?? {}) as Record<string, unknown>;
    if (ctx.event === 'beforeInsert') {
      const organization = input.organization_id ?? ctx.session?.organizationId ?? null;
      const api = ctx.api as HookApi | undefined;
      if (api && await api.object('hr_setting').count({ where: { organization_id: organization } })) {
        throw refuse('The HR settings exist already. Open them and change them there.', 'CONFLICT', 409, 'exists');
      }
    }
    input.only_one = 'one';
  },
};

export default settingRules;
