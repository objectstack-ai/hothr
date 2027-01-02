// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { Hook, HookContext } from '@objectstack/spec/data';
import type { HookApi } from '../../base/objects/_hook-api';

/**
 * How a checklist moves, and what its tasks do with it (docs/phases/06/design.md, *How HR works with it*).
 *
 * - **Everybody holds the same rows in the same order**: the employee, the list, its tasks. So what two people do
 *   in one moment is judged one after the other, by what is stored and not by `ctx.previous`, which was read before.
 * - A person starts or cancels a list, and changes nothing else on it. Under Way and Completed
 *   follow from the tasks (`./checklist_task.hook.ts`).
 * - **The day is the employee's.** What follows the employee record (`../../base/objects/employee_checklists.hook.ts`) only writes `follow_by`: this hook
 *   reads the day, the name and the account of this moment. So two changes in a row may be followed in any order, and the
 *   nightly run does the same as the hook that it makes good.
 * - Another day moves the open tasks by as many days, whoever set theirs. What is done keeps its day.
 * - A leaving without a day is called off, and with it a list that is not finished.
 * - **What is told is written here, in the same transaction** as what it tells: `event_key` is new for each event, and for nothing else.
 * - The tasks are written by this hook as the platform, and then the hook of a task leaves them as they are.
 */
const checklistRules: Hook = {
  name: 'checklist_rules',
  object: 'hr_checklist',
  events: ['beforeInsert', 'beforeUpdate', 'beforeDelete', 'beforeRestore'],
  priority: 100,
  runAs: 'system',
  refusals: {
    FORBIDDEN: { message: 'An assistant does not start or cancel a checklist. A person does, on the page of the checklist.', status: 403 },
    CONFLICT: {
      message: 'This checklist cannot be saved.',
      status: 409,
      params: ['template'],
      reasons: {
        no_template: { message: 'Choose a template.' },
        inactive: { message: 'The template {{template}} is switched off. Choose another one.' },
        no_day: { message: 'There is no last day yet. Enter Planned Last Day on the employee record first.' },
        another: { message: 'This person has a checklist of this kind that is not finished. Finish or cancel it first.' },
        born_preparing: { message: 'A checklist begins as Preparing. Start it on its page.' },
        fixed: { message: 'Employee and template of a checklist never change. Cancel it and make another.' },
        status: { message: 'This change of the status is not possible.' },
        no_tasks: { message: 'This checklist has no open task. Add one first.' },
      },
    },
  },
  description: 'Who a checklist is for, when it starts, moves and ends, and what its tasks do then.',
  handler: async (ctx: HookContext) => {
    // The refusal envelope, repeated in every handler that refuses: a lowered body
    // has no module scope.
    function refuse(message: string, reason?: string, params: Record<string, string> = {}): Error {
      const code = reason ? 'CONFLICT' : 'FORBIDDEN';
      return Object.assign(new Error(message), { code, status: reason ? 409 : 403, userMessage: message, reason, params });
    }
    const api = ctx.api as HookApi | undefined;
    if (!api) return;
    const event = String(ctx.event);
    const fresh = event === 'beforeInsert';
    const input = (ctx.input ?? {}) as Record<string, unknown>;
    const previous = (ctx.previous ?? {}) as Record<string, unknown>;
    const me = String(ctx.user?.id ?? '');
    const person = Boolean(me) && !ctx.session?.isSystem;
    const idOf = (ref: unknown): string => String((ref && typeof ref === 'object' ? (ref as { id?: unknown }).id : ref) ?? '');
    const day = (value: unknown): string => (value instanceof Date ? value.toISOString() : String(value ?? '')).trim().slice(0, 10);
    const L = api.object('hr_checklist');
    const UNFINISHED = ['preparing', 'under_way'];

    if (event === 'beforeRestore') {
      // The stored row is the input, and it cannot be changed here.
      const back = { ...((input.data as object | undefined) ?? {}), ...input } as Record<string, unknown>;
      if (!UNFINISHED.includes(String(back.status))) return;
      const restoring = { where: { id: idOf(back.employee) }, fields: ['id'], top: 1, lockRows: true };
      await api.object('hr_employee').find(restoring);
      const other = await L.findOne({ where: { employee: idOf(back.employee), kind: back.kind, status: { $in: UNFINISHED }, id: { $ne: idOf(back.id) } }, fields: ['id'] });
      if (other) throw refuse('This person has a checklist of this kind that is not finished. Finish or cancel it first.', 'another');
      return;
    }

    // The counts of the tasks, and Under Way or Completed, which the hook of a task has judged.
    if (event === 'beforeUpdate' && !person && !('follow_by' in input)) return;

    const held = { where: { id: idOf(previous.employee) || idOf(input.employee) }, fields: ['id', 'name', 'user', 'manager', 'hire_date', 'planned_last_day', 'last_day', 'status'], top: 1, lockRows: true };
    const [employee] = await api.object('hr_employee').find(held);
    if (event === 'beforeDelete') {
      // Only held, before the tasks go with it: somebody may finish one in this moment.
      const going = { where: { id: idOf(previous.id) }, fields: ['id'], top: 1, lockRows: true };
      await L.find(going);
      return;
    }
    // The platform says that the field is empty, or that there is no such record.
    if (!employee) return;
    const dayOf = (kind: unknown): string => day(kind === 'joining' ? employee.hire_date : employee.status === 'left' ? employee.last_day : employee.planned_last_day);
    const another = async (kind: unknown, id: string): Promise<boolean> =>
      Boolean(await L.findOne({ where: { employee: employee.id, kind, status: { $in: UNFINISHED }, ...(id ? { id: { $ne: id } } : {}) }, fields: ['id'] }));

    if (fresh) {
      const template = input.template ? await api.object('hr_checklist_template').findOne({ where: { id: idOf(input.template) }, fields: ['id', 'name', 'kind', 'active'] }) : null;
      if (!template) throw refuse('Choose a template.', 'no_template');
      if (!template.active) throw refuse(`The template ${template.name} is switched off. Choose another one.`, 'inactive', { template: String(template.name) });
      if (String(input.status ?? 'preparing') !== 'preparing') throw refuse('A checklist begins as Preparing. Start it on its page.', 'born_preparing');
      const first = dayOf(template.kind);
      if (!first) throw refuse('There is no last day yet. Enter Planned Last Day on the employee record first.', 'no_day');
      if (await another(template.kind, '')) throw refuse('This person has a checklist of this kind that is not finished. Finish or cancel it first.', 'another');
      input.kind = template.kind;
      input.day = first;
      input.name = `${employee.name} · ${template.name}`;
      input.prepared_by = me || idOf(input.prepared_by) || null;
      return;
    }

    const id = String(previous.id);
    const row = { where: { id }, top: 1, lockRows: true };
    const [stored] = await L.find(row);
    if (!stored) return;
    const was = String(stored.status);
    const now = new Date().toISOString();
    if (person) {
      const fixed = (['employee', 'template'] as const).some((f) => f in input && idOf(input[f]) !== idOf(stored[f]));
      if (fixed) throw refuse('Employee and template of a checklist never change. Cancel it and make another.', 'fixed');
      const status = String(input.status ?? was);
      if (status === was) return;
      if (!(was === 'preparing' && status === 'under_way') && !(UNFINISHED.includes(was) && status === 'cancelled')) throw refuse('This change of the status is not possible.', 'status');
      if (ctx.session?.principalKind === 'agent') throw refuse('An assistant does not start or cancel a checklist. A person does, on the page of the checklist.');
    } else if (!UNFINISHED.includes(was)) {
      return;
    }

    const T = api.object('hr_checklist_task');
    const starting = person && input.status === 'under_way';
    const started = Boolean(stored.started_at) || starting;
    const by = person ? me : idOf(input.follow_by) || null;
    const key = (): string => `${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
    const tell = (what: string): void => {
      Object.assign(input, { event: what, event_key: key(), event_at: now, event_by: by });
    };

    const next = dayOf(stored.kind);
    const cancelling = person && input.status === 'cancelled';
    if (starting && !next) throw refuse('There is no last day yet. Enter Planned Last Day on the employee record first.', 'no_day');
    if (cancelling || !next) {
      await T.update({ at_cancel: 'finished' }, { where: { checklist: id, status: { $ne: 'open' } }, multi: true });
      await T.update({ at_cancel: 'open', status: 'not_needed', done_by: by, done_on: now }, { where: { checklist: id, status: 'open' }, multi: true });
      input.status = 'cancelled';
      // ⛔ A list that was never started is told to nobody.
      if (started) tell('cancelled');
      return;
    }

    const open = await T.find({ where: { checklist: id, status: 'open' }, fields: ['id', 'assigned_to', 'who', 'due_on'], top: 10_000 });
    if (starting && !open.length) throw refuse('This checklist has no open task. Add one first.', 'no_tasks');

    const reachable = async (ids: string[]): Promise<Set<string>> => {
      const users = await api.object('sys_user').find({ where: { id: { $in: ['none', ...ids] } }, fields: ['id', 'banned'], top: 10_000 });
      return new Set(users.filter((u) => !u.banned).map((u) => String(u.id)));
    };
    const account = idOf(employee.user);
    const on = await reachable([...new Set([account, idOf(stored.prepared_by), ...open.map((t) => idOf(t.assigned_to))].filter(Boolean))]);
    const preparer = on.has(idOf(stored.prepared_by)) ? idOf(stored.prepared_by) : me || idOf(stored.prepared_by);
    const shift = Math.round((Date.parse(next) - Date.parse(day(stored.day))) / 86_400_000);
    const name = String(employee.name);
    const renamed = !String(stored.name).startsWith(`${name} · `);

    // Where the employee's own task waits for the account: with whoever prepared the list, or, when that account was off, with who started it.
    const waits = [idOf(stored.prepared_by), ...(on.has(idOf(stored.prepared_by)) ? [] : [idOf(stored.started_by)])].filter(Boolean);
    const changes: { where: Record<string, unknown>; data: Record<string, unknown> }[] = [];
    for (const task of open) {
      const data: Record<string, unknown> = {};
      const had = idOf(task.assigned_to);
      // The employee's own task, once there is an account; a task whose person was deleted; and at the start,
      // one whose person was switched off since.
      const passes = task.who === 'employee' && account && account !== had && waits.includes(had) && on.has(account);
      const holder = passes ? account : !had || (starting && !on.has(had)) ? preparer : had;
      if (holder !== had) data.assigned_to = holder || null;
      if (holder !== had || starting) data.owner_id = started ? holder || null : null;
      if (holder !== had && started && !starting) Object.assign(data, { given_key: key(), given_at: now, given_by: by });
      if (shift) data.due_on = new Date(Date.parse(day(task.due_on)) + shift * 86_400_000).toISOString().slice(0, 10);
      if (shift) data.day = next;
      if (renamed) data.employee_name = name;
      if (Object.keys(data).length) changes.push({ where: { id: String(task.id) }, data });
    }
    if (changes.length) await T.updateEach(changes);

    input.day = next;
    if (renamed) input.name = `${name} · ${String(stored.name).split(' · ').slice(1).join(' · ')}`;
    if (starting) Object.assign(input, { started_by: me, started_at: now });
    if (starting) tell('started');
    else if (shift && started && open.length) tell('moved');
  },
};

/** The tasks of the template, with their people and days. */
const checklistFills: Hook = {
  name: 'checklist_fills',
  object: 'hr_checklist',
  events: ['afterInsert'],
  priority: 100,
  runAs: 'system',
  description: 'Copy the tasks of the template into a new checklist.',
  handler: async (ctx: HookContext) => {
    const api = ctx.api as HookApi | undefined;
    if (!api) return;
    const idOf = (ref: unknown): string => String((ref && typeof ref === 'object' ? (ref as { id?: unknown }).id : ref) ?? '');
    const id = idOf((ctx.result as { id?: unknown } | undefined)?.id) || idOf((ctx.input as { id?: unknown } | undefined)?.id);
    const list = id ? await api.object('hr_checklist').findOne({ where: { id } }) : null;
    if (!list) return;
    const employee = await api.object('hr_employee').findOne({ where: { id: idOf(list.employee) }, fields: ['id', 'name', 'user', 'manager'] });
    const rows = await api.object('hr_checklist_template_task').find({ where: { template: idOf(list.template) }, orderBy: [{ field: 'days', order: 'asc' }, { field: 'created_at', order: 'asc' }], top: 1000 });
    if (!employee || !rows.length) return;
    const preparer = idOf(list.prepared_by) || null;
    const named = { manager: idOf(employee.manager), employee: idOf(employee.user) } as Record<string, string>;
    const ids = [...new Set([...Object.values(named), ...rows.map((t) => idOf(t.person))].filter(Boolean))];
    const users = await api.object('sys_user').find({ where: { id: { $in: ['none', ...ids] } }, fields: ['id', 'banned'], top: 10_000 });
    const on = new Set(users.filter((u) => !u.banned).map((u) => String(u.id)));
    const first = Date.parse((list.day instanceof Date ? list.day.toISOString() : String(list.day)).slice(0, 10));
    await api.object('hr_checklist_task').insert(rows.map((task) => {
      const wanted = task.who === 'person' ? idOf(task.person) : named[String(task.who)] ?? '';
      const due = new Date(first + Number(task.days) * 86_400_000).toISOString().slice(0, 10);
      return {
        checklist: id, what: task.what, how: task.how ?? null, who: task.who, employee_name: employee.name, day: new Date(first).toISOString().slice(0, 10),
        assigned_to: on.has(wanted) ? wanted : preparer, owner_id: null, due_on: due, status: 'open',
      };
    }));
  },
};

export default [checklistRules, checklistFills];
