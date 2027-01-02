// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { cel } from '@objectstack/spec';
import { ADMIN_FULL_ACCESS } from '@objectstack/spec/identity';

/**
 * Steps that several flows share: who reads a notice, and the loop that goes on when
 * one employee fails. They are plain data, so each flow holds its own copy of them.
 */

/** A CEL expression put together from parts. */
export const raw = (source: string) => ({ dialect: 'cel' as const, source });

/** A right that holds at this moment, in the organization of the employee. `employee` is the name of the variable. */
const held = (employee: string) => [
  { $or: [{ valid_until: null }, { valid_until: { $gt: cel`now()` } }] },
  { $or: [{ valid_from: null }, { valid_from: { $lte: cel`now()` } }] },
  { $or: [{ organization_id: null }, { organization_id: raw(`${employee}.organization_id`) }] },
];

/**
 * **HR** is whoever holds the HR position now, or has its permission set directly. Somebody
 * who has the set by a position that the customer made is not found: what a position hands
 * out is not read here. The manual says to give the HR position, or the set itself.
 */
export const findHr = (employee: string, step = 'get_hr') => [
  {
    id: step, type: 'get_record', label: 'Find HR',
    config: { objectName: 'sys_user_position', filter: { position: 'hr_specialist', $and: held(employee) }, limit: 200, outputVariable: 'hr' },
  },
  {
    id: `${step}_sets`, type: 'get_record', label: 'Find HR by Permission Set',
    config: { objectName: 'sys_user_permission_set', filter: { permission_set: 'hr_specialist', $and: held(employee) }, limit: 200, outputVariable: 'hr_sets' },
  },
];
export const HR = 'vars.hr.map(h, h.user_id) + vars.hr_sets.map(h, h.user_id)';

/**
 * **The administrators** are whoever has the rights of the system administrator now. ⛔ Not
 * those of an organization alone: they read no employee record, and so no planned last day.
 */
export const findAdministrators = (employee: string) => [{
  id: 'get_admins', type: 'get_record', label: 'Find the Administrators',
  config: {
    objectName: 'sys_user_permission_set', limit: 200, outputVariable: 'admins',
    filter: { permission_set: ADMIN_FULL_ACCESS, $and: held(employee) },
  },
}];
export const ADMINISTRATORS = 'vars.admins.map(a, a.user_id)';

/** Whether the manager holds a finance position, and so may not read the end of a contract. */
export const findFinance = (employee: string, manager: string) => [
  {
    id: 'get_finance', type: 'get_record', label: 'Is the Manager in Finance?',
    config: {
      objectName: 'sys_user_position', limit: 5, outputVariable: 'finance',
      filter: { user_id: raw(`coalesce(${manager}, "none")`), position: { $in: ['hr_finance_manager', 'hr_expense_accountant'] }, $and: held(employee) },
    },
  },
  {
    id: 'get_finance_sets', type: 'get_record', label: 'Or by Permission Set?',
    config: {
      objectName: 'sys_user_permission_set', limit: 5, outputVariable: 'finance_sets',
      filter: { user_id: raw(`coalesce(${manager}, "none")`), permission_set: { $in: ['hr_finance_manager', 'hr_expense_accountant'] }, $and: held(employee) },
    },
  },
];

/** Of these user ids (a CEL list), those whose account is switched on, as `vars.NAME`. */
export const findReachable = (ids: string, name = 'people', id = 'get_people') => ({
  id, type: 'get_record', label: 'Whose Account Is Switched On',
  config: {
    objectName: 'sys_user', limit: 500, outputVariable: name, fields: ['id'],
    // The list is never empty: an empty one stops the run.
    filter: { id: { $in: raw(`["none"] + ${ids}`) }, $or: [{ banned: null }, { banned: false }] },
  },
});
export const SOMEBODY = 'size(vars.people) > 0';
export const idsOf = (name = 'people') => raw(`vars.${name}.map(p, p.id)`);

/** Steps one after the other. */
export const chain = (...ids: string[]) => ids.slice(1).map((target, i) => ({ id: `e_${ids[i]}_${target}`, source: ids[i]!, target, type: 'default' as const }));
export const when = (source: string, target: string, label: string, condition: string) => ({ id: `e_${source}_${target}`, source, target, type: 'conditional' as const, label, condition: raw(condition) });
export const otherwise = (source: string, target: string, label: string) => ({ id: `e_${source}_${target}`, source, target, type: 'default' as const, isDefault: true, label });

export const NIGHTLY = { id: 'start', type: 'start', label: 'Start (every night)', config: { schedule: { type: 'cron', expression: '0 20 * * *', timezone: 'UTC' } } };

/**
 * For each record that `find` put into `vars.LIST`: these steps, and one that fails is left for the
 * next night. They end at `ID_done`. `failed` are steps for one that failed, and end at `ID_refused`.
 * `each` is what one record is called, in its variable and in the name of its step.
 */
export const eachOne = (
  id: string, list: string, label: string, nodes: unknown[], edges: unknown[],
  failed: { nodes: unknown[]; edges: unknown[] } = { nodes: [], edges: [] }, each = { variable: 'employee', label: 'One Employee' },
) => ({
  id, type: 'loop', label,
  config: {
    collection: raw(`vars.${list}`), iteratorVariable: each.variable,
    body: {
      nodes: [{
        id: `${id}_one`, type: 'try_catch', label: each.label,
        config: {
          try: { nodes: [...nodes, { id: `${id}_done`, type: 'assignment', label: 'Done', config: { assignments: { checked: true } } }], edges },
          catch: { nodes: [...failed.nodes, { id: `${id}_refused`, type: 'assignment', label: 'Left for the Next Night', config: { assignments: { checked: false } } }], edges: failed.edges },
        },
      }],
      edges: [],
    },
  },
});

export const day = (source: string) => raw(`isoDate(date(${source}))`);
export const inDays = (n: number) => (n ? raw(`isoDate(addDays(today(), ${n}))`) : cel`isoDate(today())`);
