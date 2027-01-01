// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import type { Hook, HookContext } from '@objectstack/spec/data';
import type { HookApi } from './_hook-api';

/**
 * Who writes a bank account (docs/phases/02/design.md): HR alone, and nobody
 * their own, HR included. That is a rule about a record and a person, which a
 * permission set cannot say, so it stands here for every way in.
 *
 * - An administrator without the HR position deletes and does nothing else.
 * - Restoring counts as creating, and is refused when the person of the record
 *   had entered the number themselves before they were linked.
 * - Who entered the number is kept when the number changes, and not when only
 *   the bank or the holder does.
 */
const employeeBankAccountRules: Hook = {
  name: 'employee_bank_account_rules',
  object: 'hr_employee_bank_account',
  events: ['beforeInsert', 'beforeUpdate', 'beforeDelete', 'beforeRestore'],
  priority: 100,
  runAs: 'system',
  refusals: {
    FORBIDDEN: {
      message: 'Only HR writes bank accounts.',
      status: 403,
      reasons: {
        own: { message: 'Nobody writes their own bank account. Another HR person does it.' },
        hr_only: { message: 'Only HR writes bank accounts.' },
        restore_own: { message: 'The person of this record entered this number. Somebody else in HR enters the bank account again.' },
      },
    },
    CONFLICT: { message: 'The employee of this record cannot be changed.', status: 409, reasons: { moved: { message: 'The employee of this record cannot be changed.' } } },
  },
  description: 'Only HR writes a bank account, and nobody their own; the account belongs to the employee\'s user.',
  handler: async (ctx: HookContext) => {
    // The refusal envelope, repeated in every handler that refuses: a lowered body
    // has no module scope.
    function refuse(message: string, code: string, status: number, reason: string): Error {
      return Object.assign(new Error(message), { code, status, userMessage: message, reason });
    }
    const input = (ctx.input ?? {}) as Record<string, unknown>;
    const api = ctx.api as HookApi | undefined;
    if (!api) return;
    const event = String(ctx.event);
    // A restore hands over the stored row as the input.
    const previous = (event === 'beforeRestore' ? { ...((input.data as object | undefined) ?? {}), ...input } : ctx.previous ?? {}) as Record<string, unknown>;
    const idOf = (ref: unknown): string | null => {
      const id = ref && typeof ref === 'object' ? (ref as { id?: unknown }).id : ref;
      return id ? String(id) : null;
    };
    const employee = idOf(previous.employee) ?? idOf(input.employee);
    const record = employee ? await api.object('hr_employee').findOne({ where: { id: employee }, fields: ['user'] }) : null;
    const user = idOf(record?.user);

    if (ctx.user?.id && !ctx.session?.isSystem) {
      const me = String(ctx.user.id);
      if (user === me) throw refuse('Nobody writes their own bank account. Another HR person does it.', 'FORBIDDEN', 403, 'own');
      if (event !== 'beforeDelete') {
        const hr = await api.object('sys_user_position').findOne({ where: { user_id: me, position: 'hr_specialist' }, fields: ['id'] });
        if (!hr) throw refuse('Only HR writes bank accounts.', 'FORBIDDEN', 403, 'hr_only');
      }
      if (event === 'beforeRestore' && user && idOf(previous.number_entered_by) === user) {
        throw refuse('The person of this record entered this number. Somebody else in HR enters the bank account again.', 'FORBIDDEN', 403, 'restore_own');
      }
      if (event === 'beforeInsert' || (event === 'beforeUpdate' && 'account_number' in input && input.account_number !== previous.account_number)) {
        input.number_entered_by = me;
      }
    }
    if (event === 'beforeDelete' || event === 'beforeRestore') return;
    if (previous.employee && 'employee' in input && idOf(input.employee) !== employee) {
      throw refuse('The employee of this record cannot be changed.', 'CONFLICT', 409, 'moved');
    }
    input.owner_id = user;
  },
};

/** The platform restores a record with the owner it had; Account may name somebody else by now. */
const employeeBankAccountRestored: Hook = {
  name: 'employee_bank_account_restored',
  object: 'hr_employee_bank_account',
  events: ['afterRestore'],
  priority: 100,
  runAs: 'system',
  description: 'Hand a restored record to the user that the employee\'s Account names now.',
  handler: async (ctx: HookContext) => {
    const api = ctx.api as HookApi | undefined;
    const id = (ctx.result as { id?: unknown } | undefined)?.id ?? (ctx.input as { id?: unknown } | undefined)?.id;
    if (!api || !id) return;
    const row = await api.object('hr_employee_bank_account').findOne({ where: { id: String(id) }, fields: ['id', 'employee'] });
    if (row) await api.object('hr_employee_bank_account').update({ id: String(id), employee: row.employee }, { where: { id: String(id) } });
  },
};

export default [employeeBankAccountRules, employeeBankAccountRestored];
