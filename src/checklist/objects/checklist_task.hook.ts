// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { Hook, HookContext } from '@objectstack/spec/data';
import type { HookApi } from '../../base/objects/_hook-api';

/**
 * Who changes what on a task, and who reads it (docs/phases/06/design.md, *Who may see and do what*).
 *
 * - **Whoever has the task changes its status and its note.** The day, the person and the words are HR's and an
 *   administrator's. HR counts here by the position, or by its permission set given directly.
 * - Nobody finishes a task before the list is started, and nothing changes once it is cancelled.
 * - **The owner follows *Assigned To*** once the list is started, in the same write: the former person reads the
 *   task no longer. Before, it has none (`./checklist_task.object.ts`).
 * - The employee is held first, then the list, as in `./checklist.hook.ts`: the last two tasks that are done in one
 *   moment, or a task that is added in it, are judged one after the other.
 * - A task that comes back from the recycle bin is judged like one that is opened again. One that comes back with its list is
 *   not: the list was judged (`./checklist.hook.ts`).
 * - What the list does with its tasks is written by the platform, and is right already.
 */
const checklistTaskRules: Hook = {
  name: 'checklist_task_rules',
  object: 'hr_checklist_task',
  events: ['beforeInsert', 'beforeUpdate', 'beforeDelete', 'beforeRestore'],
  priority: 100,
  runAs: 'system',
  refusals: {
    FORBIDDEN: { message: 'You can change the status and the note of a task. Ask HR for anything else.', status: 403 },
    CONFLICT: {
      message: 'This task cannot be saved.',
      status: 409,
      reasons: {
        not_started: { message: 'Start the checklist first.' },
        cancelled: { message: 'This checklist was cancelled. Make a new one.' },
        born_open: { message: 'A new task is open.' },
        fixed: { message: 'A task stays with its checklist.' },
        another: { message: 'This person has another checklist of this kind that is not finished. Finish or cancel it first.' },
        switched_off: { message: 'The account of this person is switched off. Choose somebody else.' },
        deleted: { message: 'This checklist was deleted. Restore it first.' },
      },
    },
  },
  description: 'Who changes what on a task, and who reads it.',
  handler: async (ctx: HookContext) => {
    // The refusal envelope, repeated in every handler that refuses: a lowered body
    // has no module scope.
    function refuse(message: string, reason?: string): Error {
      const code = reason ? 'CONFLICT' : 'FORBIDDEN';
      return Object.assign(new Error(message), { code, status: reason ? 409 : 403, userMessage: message, reason });
    }
    const api = ctx.api as HookApi | undefined;
    const me = String(ctx.user?.id ?? '');
    if (!api || !me || ctx.session?.isSystem) return;
    const event = String(ctx.event);
    const given = (ctx.input ?? {}) as Record<string, unknown>;
    // At a restore the stored row is the input, and it cannot be changed here.
    const input = event === 'beforeRestore' ? { ...((given.data as object | undefined) ?? {}), ...given } as Record<string, unknown> : given;
    const previous = (ctx.previous ?? {}) as Record<string, unknown>;
    const fresh = event === 'beforeInsert';
    const idOf = (ref: unknown): string => String((ref && typeof ref === 'object' ? (ref as { id?: unknown }).id : ref) ?? '');
    const day = (value: unknown): string => (value instanceof Date ? value.toISOString() : String(value ?? '')).trim().slice(0, 10);
    const id = idOf(previous.checklist) || idOf(input.checklist);
    const L = api.object('hr_checklist');
    const known = id ? await L.findOne({ where: { id }, fields: ['id', 'employee'] }) : null;
    // The platform says that the field is empty, or that there is no such list. A list that is restored with its tasks is not there yet.
    if (!known && event === 'beforeRestore' && ctx.dispatch?.mode === 'record') throw refuse('This checklist was deleted. Restore it first.', 'deleted');
    if (!known) return;
    const held = { where: { id: idOf(known.employee) }, fields: ['id', 'name', 'organization_id', 'hire_date', 'planned_last_day', 'last_day', 'status'], top: 1, lockRows: true };
    const [employee] = await api.object('hr_employee').find(held);
    const row = { where: { id }, top: 1, lockRows: true };
    const [list] = await L.find(row);
    // It was there a moment ago: somebody deleted it while this waited. A task never stays behind without its list.
    if ((!list || !employee) && (fresh || event === 'beforeRestore')) throw refuse('This checklist was deleted. Restore it first.', 'deleted');
    if (!list || !employee || event === 'beforeDelete') return;
    // A list that was completed is under way again, and only one of a kind is.
    const alone = async (): Promise<void> => {
      if (list.status !== 'completed') return;
      const other = await L.findOne({ where: { employee: employee.id, kind: list.kind, status: { $in: ['preparing', 'under_way'] }, id: { $ne: id } }, fields: ['id'] });
      if (other) throw refuse('This person has another checklist of this kind that is not finished. Finish or cancel it first.', 'another');
    };
    if (event === 'beforeRestore') {
      if (input.status === 'open') await alone();
      return;
    }
    const stored = fresh ? {} : (await api.object('hr_checklist_task').findOne({ where: { id: String(previous.id) } })) ?? previous;

    const changed = (f: string): boolean => {
      if (!(f in input)) return false;
      if (f === 'due_on') return day(input[f]) !== day(stored[f]);
      return f === 'assigned_to' || f === 'owner_id' || f === 'checklist' ? idOf(input[f]) !== idOf(stored[f]) : String(input[f] ?? '') !== String(stored[f] ?? '');
    };
    const positions = (ctx.session?.positions ?? []) as string[];
    if (!['hr_specialist', 'platform_admin'].some((p) => positions.includes(p)) && (fresh || ['what', 'how', 'assigned_to', 'owner_id', 'checklist', 'due_on'].some(changed))) {
      const at = new Date().toISOString();
      const right = await api.object('sys_user_permission_set').findOne({
        where: {
          user_id: me, permission_set: 'hr_specialist',
          $and: [{ $or: [{ valid_until: null }, { valid_until: { $gt: at } }] }, { $or: [{ valid_from: null }, { valid_from: { $lte: at } }] }, { $or: [{ organization_id: null }, { organization_id: employee.organization_id ?? null }] }],
        },
        fields: ['id'],
      });
      if (!right) throw refuse('You can change the status and the note of a task. Ask HR for anything else.');
    }

    if (!fresh && changed('checklist')) throw refuse('A task stays with its checklist.', 'fixed');
    if (list.status === 'cancelled') throw refuse('This checklist was cancelled. Make a new one.', 'cancelled');
    const started = Boolean(list.started_at);
    const was = String(stored.status ?? 'open');
    const status = String(input.status ?? was);
    if (fresh && status !== 'open') throw refuse('A new task is open.', 'born_open');
    if (!fresh && status !== was) {
      if (!started) throw refuse('Start the checklist first.', 'not_started');
      input.done_by = status === 'open' ? null : me;
      input.done_on = status === 'open' ? null : new Date().toISOString();
    }
    if (status === 'open' && (fresh || was !== 'open')) {
      await alone();
      input.employee_name = employee.name;
      // A completed list did not follow the employee. With a new task it does again (`checklist_task_completes`).
      const now = day(list.kind === 'joining' ? employee.hire_date : employee.status === 'left' ? employee.last_day : employee.planned_last_day);
      input.day = (fresh && list.status === 'completed' && now) || day(list.day);
    }

    if (fresh || 'assigned_to' in input || 'owner_id' in input) {
      const had = idOf(stored.assigned_to);
      const isOff = async (user: string): Promise<boolean> => Boolean((await api.object('sys_user').findOne({ where: { id: user }, fields: ['id', 'banned'] }))?.banned);
      const wanted = idOf(input.assigned_to);
      if (wanted && wanted !== had && await isOff(wanted)) throw refuse('The account of this person is switched off. Choose somebody else.', 'switched_off');
      const preparer = idOf(list.prepared_by);
      const holder = !('assigned_to' in input || fresh) ? had : wanted || (preparer && !await isOff(preparer) ? preparer : me);
      input.assigned_to = holder;
      input.owner_id = started ? holder : null;
      if (started && (fresh || holder !== had)) {
        input.given_key = holder !== me && status === 'open' ? `${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}` : null;
        input.given_at = new Date().toISOString();
        input.given_by = me;
      }
    }
  },
};

/**
 * When no task is open, the list is Completed, and Under Way again once one is. Counted after the write, in
 * its transaction, while the list is held.
 *
 * **A restored task fits the list of today**: its days, the name, and whoever has it. One that comes back alone to a list
 * that is started is told to its person, like one that is given.
 *
 * A completed list does not follow the employee's day. A task that is added or restored takes it to the day of now, or the
 * night would move that task once more, and tell its person again. (One that is opened again moves at night, and is told then.)
 */
const checklistTaskCompletes: Hook = {
  name: 'checklist_task_completes',
  object: 'hr_checklist_task',
  events: ['afterInsert', 'afterUpdate', 'afterDelete', 'afterRestore'],
  priority: 100,
  runAs: 'system',
  description: 'Complete a checklist whose tasks are all finished, and open it again with a task.',
  handler: async (ctx: HookContext) => {
    const api = ctx.api as HookApi | undefined;
    if (!api) return;
    const event = String(ctx.event);
    const input = (ctx.input ?? {}) as Record<string, unknown>;
    const person = Boolean(ctx.user?.id) && !ctx.session?.isSystem;
    // The list counts what it writes itself.
    if (!person && event !== 'afterRestore') return;
    if (event === 'afterUpdate' && !('status' in input)) return;
    const idOf = (ref: unknown): string => String((ref && typeof ref === 'object' ? (ref as { id?: unknown }).id : ref) ?? '');
    const previous = (ctx.previous ?? {}) as Record<string, unknown>;
    const result = (ctx.result ?? {}) as Record<string, unknown>;
    const T = api.object('hr_checklist_task');
    const task = event === 'afterDelete' ? previous : await T.findOne({ where: { id: idOf(previous.id) || idOf(result.id) || idOf(input.id) } });
    const row = { where: { id: idOf(task?.checklist) }, top: 1, lockRows: true };
    const [list] = task?.checklist ? await api.object('hr_checklist').find(row) : [];
    if (!task || !list) return;
    const day = (value: unknown): string => (value instanceof Date ? value.toISOString() : String(value ?? '')).trim().slice(0, 10);
    const employee = event === 'afterInsert' || event === 'afterRestore' ? await api.object('hr_employee').findOne({ where: { id: idOf(list.employee) }, fields: ['id', 'name', 'hire_date', 'planned_last_day', 'last_day', 'status'] }) : null;
    const now = employee && list.status === 'completed' ? day(list.kind === 'joining' ? employee.hire_date : employee.status === 'left' ? employee.last_day : employee.planned_last_day) : '';
    const today = now || day(list.day);
    if (event === 'afterRestore') {
      const me = idOf(ctx.user?.id);
      const data: Record<string, unknown> = {};
      let holder = idOf(task.assigned_to);
      if (task.status === 'open' && list.status === 'cancelled') Object.assign(data, { status: 'not_needed', at_cancel: 'finished' });
      else if (task.status === 'open') {
        const shift = Date.parse(today) - Date.parse(day(task.day));
        if (shift) Object.assign(data, { day: today, due_on: new Date(Date.parse(day(task.due_on)) + shift).toISOString().slice(0, 10) });
        if (employee) data.employee_name = employee.name;
        // With its list it comes back as it was, and nobody is told.
        if (list.started_at && ctx.dispatch?.mode === 'record') {
          const preparer = idOf(list.prepared_by);
          const users = await api.object('sys_user').find({ where: { id: { $in: ['none', holder, preparer].filter(Boolean) } }, fields: ['id', 'banned'], top: 2 });
          const on = users.filter((u) => !u.banned).map((u) => String(u.id));
          holder = [holder, preparer].find((u) => on.includes(u)) ?? me;
          const key = `${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
          Object.assign(data, { assigned_to: holder || null, given_key: holder && holder !== me ? key : null, given_at: new Date().toISOString(), given_by: me || null });
        }
      }
      // ⛔ Nobody reads a task of a list that was never started.
      await T.update({ id: String(task.id), ...data, owner_id: list.started_at ? holder || null : null }, { where: { id: String(task.id) } });
    }
    if (!['under_way', 'completed'].includes(String(list.status))) return;
    const open = await T.count({ where: { checklist: list.id, status: 'open' } });
    const status = open ? 'under_way' : 'completed';
    if (status !== list.status) await api.object('hr_checklist').update({ id: String(list.id), status, ...(open && now ? { day: now } : {}) }, { where: { id: String(list.id) } });
  },
};

export default [checklistTaskRules, checklistTaskCompletes];
