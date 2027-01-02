// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { Hook, HookContext } from '@objectstack/spec/data';
import type { HookApi } from './_hook-api';

/**
 * Who keeps the HR settings: an administrator (#86) and HR (docs/phases/06/design.md),
 * whatever a permission set made by the customer says. There is one record, which nobody
 * deletes, administrators included. Two that are created in the same moment are stopped by
 * the index on the object.
 *
 * The amount from which finance decides is an administrator's alone. It is this rule that
 * keeps it from HR, and not a lock on the field, which would bind an administrator who
 * holds HR as well. It compares with the stored amount, held until the write is saved, so
 * a form of HR that still has the old amount does not take back a change of that moment.
 */
const settingRules: Hook = {
  name: 'setting_rules',
  object: 'hr_setting',
  events: ['beforeInsert', 'beforeUpdate', 'beforeDelete'],
  priority: 100,
  runAs: 'system',
  refusals: {
    FORBIDDEN: {
      message: 'Only HR or an administrator changes the HR settings.',
      status: 403,
      reasons: {
        keepers_only: { message: 'Only HR or an administrator changes the HR settings.' },
        amount: { message: 'Only an administrator changes the amount from which finance decides. Load the page again if you did not change it.' },
        kept: { message: 'The HR settings are not deleted. Open them and change what they say instead.' },
      },
    },
    CONFLICT: {
      message: 'The HR settings exist already. Open them and change them there.',
      status: 409,
      reasons: { exists: { message: 'The HR settings exist already. Open them and change them there.' } },
    },
  },
  description: 'Administrators and HR change the HR settings, and only an administrator the amount; there is one record, and nobody deletes it.',
  handler: async (ctx: HookContext) => {
    // The refusal envelope, repeated in every handler that refuses: a lowered body
    // has no module scope.
    function refuse(message: string, code: string, status: number, reason: string): Error {
      return Object.assign(new Error(message), { code, status, userMessage: message, reason });
    }
    const person = Boolean(ctx.user?.id) && !ctx.session?.isSystem;
    const admin = ((ctx.session?.positions ?? []) as string[]).some((p) => ['platform_admin', 'org_owner', 'org_admin'].includes(p));
    const api = ctx.api as HookApi | undefined;
    if (person && !admin && !((ctx.session?.positions ?? []) as string[]).includes('hr_specialist')) {
      const now = new Date().toISOString();
      const organization = (ctx.previous as { organization_id?: unknown } | undefined)?.organization_id ?? ctx.session?.organizationId ?? null;
      // HR by the permission set, given to them directly, in this organization. One that a position of the
      // customer hands out is not found: what a position hands out is metadata, which no hook can read.
      const given = await api?.object('sys_user_permission_set').findOne({
        where: { user_id: String(ctx.user?.id), permission_set: 'hr_specialist', $and: [{ $or: [{ valid_until: null }, { valid_until: { $gt: now } }] }, { $or: [{ valid_from: null }, { valid_from: { $lte: now } }] }, { $or: [{ organization_id: null }, { organization_id: organization }] }] },
        fields: ['id'],
      });
      if (!given) throw refuse('Only HR or an administrator changes the HR settings.', 'FORBIDDEN', 403, 'keepers_only');
    }
    if (ctx.event === 'beforeDelete') {
      if (person) throw refuse('The HR settings are not deleted. Open them and change what they say instead.', 'FORBIDDEN', 403, 'kept');
      return;
    }
    const input = (ctx.input ?? {}) as Record<string, unknown>;
    if (ctx.event === 'beforeInsert') {
      const organization = input.organization_id ?? ctx.session?.organizationId ?? null;
      if (api && await api.object('hr_setting').count({ where: { organization_id: organization } })) {
        throw refuse('The HR settings exist already. Open them and change them there.', 'CONFLICT', 409, 'exists');
      }
    }
    if (person && !admin && 'expense_finance_review_amount' in input) {
      const held = { where: { id: String((ctx.previous as { id?: unknown } | undefined)?.id ?? '') }, fields: ['id', 'expense_finance_review_amount'], lockRows: true };
      const [stored] = ctx.event === 'beforeUpdate' && api ? await api.object('hr_setting').find(held) : [];
      // 2,000 is EXPENSE_FINANCE_REVIEW_AMOUNT, held to it by test: a hook can import nothing.
      const amount = ctx.event === 'beforeInsert' ? 2000 : stored?.expense_finance_review_amount;
      const same = ctx.event === 'beforeInsert' && input.expense_finance_review_amount == null;
      if (!same && (input.expense_finance_review_amount == null || input.expense_finance_review_amount === '' || Number(input.expense_finance_review_amount) !== Number(amount))) {
        throw refuse('Only an administrator changes the amount from which finance decides. Load the page again if you did not change it.', 'FORBIDDEN', 403, 'amount');
      }
    }
    input.only_one = 'one';
  },
};

export default settingRules;
