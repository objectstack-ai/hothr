// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import type { Hook, HookContext } from '@objectstack/spec/data';
import type { HookApi } from './_hook-api';

/**
 * Who may say which user an employee is, and the copy of that user's manager and
 * department (docs/phases/02/design.md, *The record and the user*).
 *
 * - Account is never replaced in one step: it is emptied first. The platform can
 *   hand all records of a person who left to a successor, and this keeps the
 *   successor from being handed the record, address included.
 * - Nobody fills or empties it with their own user, by deleting the record neither. Otherwise HR could unlink
 *   themselves, change their own bank account, and link again.
 * - It is not filled with the user who entered the bank account's number on the
 *   record, for the same reason.
 * - **The stored Account is judged, held until the write is saved**, because
 *   `ctx.previous` was read before a write of the same moment was saved. Whoever
 *   writes private details or a bank account holds the employee too, and always
 *   first, so nobody is linked to a record beside a bank account of their own, and
 *   no child record stays with the former user.
 * - While it is filled, every write takes manager and department from the user.
 *   `../flows/employee-follows-user.flow.ts` makes such a write when they change.
 * - The filer is for a record without an account, is an active employee with a record
 *   of their own, and does not hold the HR position: HR enters the worker, their
 *   manager and bank account, so one person could invent a worker and be paid. This
 *   is judged when they are named. Filling Account empties the field.
 */
const employeeRules: Hook = {
  name: 'employee_rules',
  object: 'hr_employee',
  events: ['beforeInsert', 'beforeUpdate', 'beforeDelete', 'beforeRestore'],
  priority: 100,
  runAs: 'system',
  refusals: {
    FORBIDDEN: { message: 'Nobody fills or empties Account with their own user. Another HR person or an administrator does it.', status: 403, reasons: { self: { message: 'Nobody fills or empties Account with their own user. Another HR person or an administrator does it.' }, own_record: { message: 'Nobody deletes or restores their own employee record. Another HR person or an administrator does it.' }, filer_hr: { message: 'Somebody with the HR position cannot be the filer. Choose somebody else.' } } },
    CONFLICT: {
      message: 'Empty Account and save first. Then fill it with the other user.',
      status: 409,
      reasons: {
        replace: { message: 'Empty Account and save first. Then fill it with the other user.' },
        entered: { message: 'This user entered the bank account number on this record. Delete the bank account first, and let somebody else enter it afterwards.' },
        filer_account: { message: 'This person has an account and files their own expenses. A filer is only for somebody without an account.' },
        filer_record: { message: 'The filer needs an employee record of their own, with their account on it and the status Active.' },
        on_user: { message: 'This person has an account. An administrator sets the manager and department on the user.' },
      },
    },
  },
  description: 'Guard who links a user to an employee record and who files for somebody without one, and copy that user\'s manager and department.',
  handler: async (ctx: HookContext) => {
    // The refusal envelope, repeated in every handler that refuses: a lowered body
    // has no module scope.
    function refuse(message: string, code: string, status: number, reason: string): Error {
      return Object.assign(new Error(message), { code, status, userMessage: message, reason });
    }
    const input = (ctx.input ?? {}) as Record<string, unknown>;
    const previous = (ctx.previous ?? {}) as Record<string, unknown>;
    const api = ctx.api as HookApi | undefined;
    if (!api) return;
    const person = Boolean(ctx.user?.id) && !ctx.session?.isSystem;
    const me = String(ctx.user?.id ?? '');
    const idOf = (ref: unknown): string | null => {
      const id = ref && typeof ref === 'object' ? (ref as { id?: unknown }).id : ref;
      return id ? String(id) : null;
    };
    if (String(ctx.event) === 'beforeRestore') {
      // The stored row is the input, and it cannot be changed here.
      const back = { ...((input.data as object | undefined) ?? {}), ...input } as Record<string, unknown>;
      if (person && idOf(back.user) === me) throw refuse('Nobody deletes or restores their own employee record. Another HR person or an administrator does it.', 'FORBIDDEN', 403, 'own_record');
      return;
    }
    const held = { where: { id: String(previous.id ?? '') }, fields: ['id', 'user', 'expense_filer'], lockRows: true };
    const [stored] = previous.id ? await api.object('hr_employee').find(held) : [];
    const was = idOf((stored ?? previous).user);
    // Deleting the record empties Account too.
    const gone = String(ctx.event) === 'beforeDelete';
    const user = gone ? null : 'user' in input ? idOf(input.user) : was;

    if (gone && person && was === me) throw refuse('Nobody deletes or restores their own employee record. Another HR person or an administrator does it.', 'FORBIDDEN', 403, 'own_record');
    if (user !== was) {
      if (was && user) throw refuse('Empty Account and save first. Then fill it with the other user.', 'CONFLICT', 409, 'replace');
      if (person && (was === me || user === me)) throw refuse('Nobody fills or empties Account with their own user. Another HR person or an administrator does it.', 'FORBIDDEN', 403, 'self');
      if (user && previous.id) {
        const bank = await api.object('hr_employee_bank_account').findOne({ where: { employee: previous.id }, fields: ['number_entered_by'] });
        if (bank && idOf(bank.number_entered_by) === user) throw refuse('This user entered the bank account number on this record. Delete the bank account first, and let somebody else enter it afterwards.', 'CONFLICT', 409, 'entered');
      }
    }
    if (gone) return;
    if (person && was && user) {
      const touched = ['manager', 'department'].some((f) => f in input && idOf(input[f]) !== idOf(previous[f]));
      if (touched) throw refuse('This person has an account. An administrator sets the manager and department on the user.', 'CONFLICT', 409, 'on_user');
    }

    const filer = 'expense_filer' in input ? idOf(input.expense_filer) : null;
    if (person && filer && filer !== idOf((stored ?? previous).expense_filer)) {
      if (user) throw refuse('This person has an account and files their own expenses. A filer is only for somebody without an account.', 'CONFLICT', 409, 'filer_account');
      // HR by position, or by its permission set given to the user directly.
      const inForce = { user_id: filer, $or: [{ valid_until: null }, { valid_until: { $gt: new Date().toISOString() } }] };
      if ((await api.object('sys_user_position').findOne({ where: { ...inForce, position: 'hr_specialist' }, fields: ['id'] }))
        || (await api.object('sys_user_permission_set').findOne({ where: { ...inForce, permission_set: 'hr_specialist' }, fields: ['id'] }))) {
        throw refuse('Somebody with the HR position cannot be the filer. Choose somebody else.', 'FORBIDDEN', 403, 'filer_hr');
      }
      if (!(await api.object('hr_employee').findOne({ where: { user: filer, status: 'active' }, fields: ['id'] }))) {
        throw refuse('The filer needs an employee record of their own, with their account on it and the status Active.', 'CONFLICT', 409, 'filer_record');
      }
    }

    input.owner_id = user;
    if (user) {
      input.expense_filer = null;
      const account = await api.object('sys_user').findOne({ where: { id: user }, fields: ['manager_id', 'primary_business_unit_id'] });
      input.manager = account?.manager_id ?? null;
      input.department = account?.primary_business_unit_id ?? null;
    }
    // Coming back empties the last day; the change history keeps it.
    if ((input.status ?? previous.status ?? 'active') === 'active') input.last_day = null;
  },
};

/** Every employee has private details from the start, empty. */
const employeePrivateCreated: Hook = {
  name: 'employee_private_created',
  object: 'hr_employee',
  events: ['afterInsert'],
  priority: 100,
  runAs: 'system',
  description: 'Create the empty private details of a new employee.',
  handler: async (ctx: HookContext) => {
    const api = ctx.api as HookApi | undefined;
    const id = (ctx.result as { id?: unknown } | undefined)?.id ?? (ctx.input as { id?: unknown } | undefined)?.id;
    if (!api || !id) return;
    await api.object('hr_employee_private').insert({ employee: String(id) });
  },
};

/**
 * When Account changes, the private details and the bank account change hands with
 * it: a write of their Employee makes their own hooks set the owner.
 */
const employeeAccountFollows: Hook = {
  name: 'employee_account_follows',
  object: 'hr_employee',
  events: ['afterUpdate'],
  priority: 100,
  runAs: 'system',
  description: 'Hand the private details and the bank account to the user that Account names.',
  handler: async (ctx: HookContext) => {
    const input = (ctx.input ?? {}) as Record<string, unknown>;
    const previous = (ctx.previous ?? {}) as Record<string, unknown>;
    const api = ctx.api as HookApi | undefined;
    if (!api || !('user' in input) || (input.user ?? null) === (previous.user ?? null)) return;
    const employee = String(previous.id ?? input.id);
    for (const name of ['hr_employee_private', 'hr_employee_bank_account']) {
      for (const row of await api.object(name).find({ where: { employee }, fields: ['id'], top: 10 })) {
        await api.object(name).update({ id: String(row.id), employee }, { where: { id: String(row.id) } });
      }
    }
  },
};

/** A record comes back with the manager and department its user had when it was deleted; this takes those of today. */
const employeeRestored: Hook = {
  name: 'employee_restored',
  object: 'hr_employee',
  events: ['afterRestore'],
  priority: 100,
  runAs: 'system',
  description: 'Copy the manager and department of the user into a restored employee record.',
  handler: async (ctx: HookContext) => {
    const api = ctx.api as HookApi | undefined;
    const id = (ctx.result as { id?: unknown } | undefined)?.id ?? (ctx.input as { id?: unknown } | undefined)?.id;
    if (!api || !id) return;
    const row = await api.object('hr_employee').findOne({ where: { id: String(id) }, fields: ['id', 'user'] });
    if (row?.user) await api.object('hr_employee').update({ id: String(id), user: row.user }, { where: { id: String(id) } });
  },
};

export default [employeeRestored, employeeRules, employeePrivateCreated, employeeAccountFollows];
