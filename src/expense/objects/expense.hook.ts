// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { P } from '@objectstack/spec';
import type { Hook, HookContext } from '@objectstack/spec/data';
import type { HookApi } from '../../base/objects/_hook-api';

/**
 * An expense on a sent report is the report's (hotcrm#2559). Once its report
 * is submitted, approved, paid or rejected, a person cannot change or delete
 * the expense: what the approver decided is what is paid back. A rejected
 * report goes back to Draft to be corrected, and its expenses with it.
 *
 * What this hook no longer does. It used to refuse a person who set an
 * expense Approved or Rejected (hotcrm#2316 phase 1b). Since per-expense approval
 * retired (hotcrm#2559) an expense's status is read-only to people and
 * follows its report (`./expense_report.hook.ts`), so there is nothing left
 * to refuse there. It stopped stamping the approver and judging the project
 * at hotcrm#2556, and stopped holding an expense's project at hotcrm#3214,
 * when Project Delivery and its Project field left the package.
 *
 * **Nobody is exempt, administrators included** (hotcrm#2977). An
 * administrator's repair is the whole report, as ruled on hotcrm#2761: they
 * may delete a report waiting for approval or rejected, which frees its
 * expenses back to Draft. `./expense_report.hook.ts` first moves the report
 * to Draft as the platform, and its expenses follow it (hotcrm#2797); the
 * platform's clear of the report reference then runs as the deleting
 * person, and this hook passes it only because the report is already Draft.
 * An approved or paid report is deleted by nobody. Changing or deleting one expense on a sent report
 * would change what the approver decides or what was paid back, and could
 * leave a report waiting for approval with nothing on it.
 *
 * **An expense on a report is not put on another one** (#2), whoever writes:
 * it leaves its report first. The report field is read-only to people, an
 * import included, so this judges what writes as the platform: Submit for
 * Reimbursement, and any action or flow added later.
 *
 * **The stored records are judged, held until the write is saved** (#2, #37).
 * `ctx.previous` was read before a call of the same moment was saved, so the
 * report and the expense are read again and held: every submit, the delete of
 * the report and its approval are then waited for, and seen.
 *
 * **One order for every write: the travel request, its reports, their
 * expenses.** Whoever holds an expense never waits for its report, so two calls
 * never wait for each other. An expense that was put on another report while
 * this call waited is therefore refused and that report is not held.
 *
 * **The report's status decides, never the expense's own** (that follows the
 * report a moment later), and the report is read as the system, whoever writes.
 *
 * An expense deleted from a draft report leaves the report first, so the recycle
 * bin keeps it on no report: a restore runs no hook, and the report may have
 * been sent or paid since.
 *
 * PLATFORM-GAP objectstack-ai/objectstack#47668: the expense's attachments follow
 * the platform's own rule until an object can hold them with its record.
 *
 * The sent report is judged on a person's write; the report's approval, Submit for
 * Reimbursement and the report's return to Draft on its delete write as the
 * platform, and pass. The reference clear on a report's delete
 * is the deleting person's write, judged here against a report already Draft.
 */
const expenseLineLock: Hook = {
  name: 'expense_line_lock',
  object: 'hr_expense',
  events: ['beforeUpdate', 'beforeDelete'],
  priority: 100,
  runAs: 'system',
  refusals: {
    RECORD_LOCKED: {
      message: 'This expense is on a report that has been sent, so it can no longer be changed.',
      status: 409,
      params: ['name', 'report'],
      reasons: {
        on_report: { message: 'Expense {{name}} is already on an expense report.' },
        in_review: { message: 'Expense {{name}} is on report {{report}}, which is waiting for approval. Recall the report to change it.' },
        rejected: { message: 'Expense {{name}} is on report {{report}}, which was rejected. Move the report back to Draft to correct it.' },
        decided: { message: 'Expense {{name}} is on report {{report}}, which has been approved, so it can no longer be changed.' },
      },
    },
  },
  description: 'Keep an expense on a sent report as the report sent it: a person cannot change or delete it until the report is back to Draft, and nothing puts it on another report. One deleted from a draft report leaves the report first.',
  handler: async (ctx: HookContext) => {
    // The refusal envelope (hotcrm#1075), repeated in every handler that refuses: a
    // lowered body has no module scope and `extractHookBody` THROWS on an import.
    function refuse(
      message: string,
      code: string,
      status: number,
      userMessage: string = message,
    ): Error {
      const err = new Error(message) as Error & {
        code: string;
        status: number;
        userMessage: string;
      };
      err.code = code;
      err.status = status;
      err.userMessage = userMessage;
      return err;
    }
    function refId(value: unknown): string {
      if (typeof value === 'string') return value;
      if (value && typeof value === 'object' && typeof (value as Record<string, unknown>).id === 'string') {
        return String((value as Record<string, unknown>).id);
      }
      return '';
    }
    const person = Boolean(ctx.user?.id) && !ctx.session?.isSystem;
    const next = ctx.event === 'beforeUpdate' ? refId((ctx.input as Record<string, unknown> | undefined)?.hr_expense_report) : '';
    if (!person && !next) return;
    const api = ctx.api as HookApi | undefined;
    const previous = (ctx.previous ?? {}) as Record<string, unknown>;
    const hold = async (object: string, id: string, fields: string[]): Promise<Record<string, unknown> | undefined> => {
      const query = { where: { id }, fields, lockRows: true };
      return api && id ? (await api.object(object).find(query))[0] : undefined;
    };
    const reportFields = ['name', 'status', 'hr_expense_request'];
    const seenId = person ? refId(previous.hr_expense_report) : '';
    let report: Record<string, unknown> | null | undefined;
    if (api && seenId) {
      // This first read needs no hold: a report's travel request never changes to another one. It is
      // only cleared, when an administrator deletes the request, and then there is none to hold.
      const seen = await api.object('hr_expense_report').findOne({ where: { id: seenId }, fields: reportFields });
      await hold('hr_expense_request', refId(seen?.hr_expense_request), ['id']);
      report = await hold('hr_expense_report', seenId, reportFields);
    }
    const stored = await hold('hr_expense', refId(previous), ['id', 'name', 'hr_expense_report']) ?? previous;
    const reportId = refId(stored.hr_expense_report);
    const name = String(stored.name ?? '');
    if (!reportId) return;
    const elsewhere = person && reportId !== seenId;
    if (elsewhere) report = await api?.object('hr_expense_report').findOne({ where: { id: reportId }, fields: reportFields });
    const reportStatus = String(report?.status ?? 'draft');
    if (next ? next !== reportId : elsewhere && reportStatus === 'draft') {
      throw Object.assign(refuse(
        `Expense ${name} is already on an expense report.`,
        'RECORD_LOCKED',
        409,
      ), { reason: 'on_report', params: { name } });
    }
    if (!person) return;
    const reportName = String(report?.name ?? '');
    if (reportStatus === 'draft') {
      if (ctx.event === 'beforeDelete' && api && previous.id) {
        const id = String(previous.id);
        await api.object('hr_expense').update({ id, hr_expense_report: null }, { where: { id } });
      }
      return;
    }
    if (reportStatus === 'submitted') {
      throw Object.assign(refuse(
        `Expense ${name} is on report ${reportName}, which is waiting for approval. Recall the report to change it.`,
        'RECORD_LOCKED',
        409,
      ), { reason: 'in_review', params: { name, report: reportName } });
    }
    if (reportStatus === 'rejected') {
      throw Object.assign(refuse(
        `Expense ${name} is on report ${reportName}, which was rejected. Move the report back to Draft to correct it.`,
        'RECORD_LOCKED',
        409,
      ), { reason: 'rejected', params: { name, report: reportName } });
    }
    throw Object.assign(refuse(
      `Expense ${name} is on report ${reportName}, which has been approved, so it can no longer be changed.`,
      'RECORD_LOCKED',
      409,
    ), { reason: 'decided', params: { name, report: reportName } });
  },
};

/**
 * An expense for a worker without an account (docs/phases/03/design.md) is entered
 * and changed by the worker's filer alone: the user whom HR names on the employee
 * record now. For is set when the expense is entered and never changed.
 *
 * - What HR was held to when they named the filer (`../../base/objects/employee.hook.ts`)
 *   holds now too: an employee record of their own with the status Active, and not
 *   the HR position, which enters the worker, their manager and their bank account.
 * - A former filer may still delete what they have. Deleting a report makes the
 *   platform clear the report on each of its expenses as the deleting person, so
 *   a write of nothing else passes.
 * - Sending is judged again, in Submit for Reimbursement and in
 *   `./expense_report.hook.ts`.
 *
 * `runAs: 'system'`, because a person without the right is to read a refusal, not
 * an employee that does not exist. The reads are keyed to one id.
 */
const expenseFiledFor: Hook = {
  name: 'expense_filed_for',
  object: 'hr_expense',
  events: ['beforeInsert', 'beforeUpdate'],
  priority: 90,
  // Not started for an expense of one's own: a start for each expense of a long report adds up (#39).
  condition: P`record.filed_for != null || (previous != null && previous.filed_for != null)`,
  runAs: 'system',
  refusals: {
    FORBIDDEN: {
      message: 'You do not file expenses for this worker. HR names who does, on the employee record.',
      status: 403,
      reasons: {
        not_filer: { message: 'You do not file expenses for this worker. HR names who does, on the employee record.' },
        hr_position: { message: 'Somebody with the HR position files expenses for nobody else.' },
        no_record: { message: 'To file for somebody else, you need an employee record of your own with the status Active. Ask HR.' },
      },
    },
    CONFLICT: {
      message: 'For is set when the expense is entered and cannot be changed. Delete the expense and enter it again.',
      status: 409,
    },
  },
  description: 'Let only the worker\'s filer enter and change an expense for a worker without an account, and keep whom it is for.',
  handler: async (ctx: HookContext) => {
    // The refusal envelope, repeated in every handler that refuses: a lowered body
    // has no module scope.
    function refuse(message: string, code: string, status: number, reason?: string): Error {
      return Object.assign(new Error(message), { code, status, userMessage: message, ...(reason ? { reason } : {}) });
    }
    const idOf = (ref: unknown): string => String((ref && typeof ref === 'object' ? (ref as { id?: unknown }).id : ref) ?? '');
    if (!ctx.user?.id || ctx.session?.isSystem) return;
    const me = String(ctx.user.id);
    const input = (ctx.input ?? {}) as Record<string, unknown>;
    const previous = (ctx.previous ?? {}) as Record<string, unknown>;
    const inserted = ctx.event === 'beforeInsert';
    const was = idOf(previous.filed_for);
    const worker = 'filed_for' in input ? idOf(input.filed_for) : was;
    if (!inserted && worker !== was) {
      throw refuse('For is set when the expense is entered and cannot be changed. Delete the expense and enter it again.', 'CONFLICT', 409);
    }
    if (!worker) return;
    if (!inserted && 'hr_expense_report' in input && !idOf(input.hr_expense_report)) {
      const STAMPS = ['id', 'hr_expense_report', 'updated_at', 'updated_by'];
      const same = (f: string): boolean => JSON.stringify(input[f] ?? null) === JSON.stringify(previous[f] ?? null);
      if (Object.keys(input).every((f) => STAMPS.includes(f) || same(f))) return;
    }
    const api = ctx.api as HookApi | undefined;
    if (!api) return;
    const employee = await api.object('hr_employee').findOne({ where: { id: worker }, fields: ['user', 'expense_filer'] });
    if (!employee || idOf(employee.user) || idOf(employee.expense_filer) !== me) {
      throw refuse('You do not file expenses for this worker. HR names who does, on the employee record.', 'FORBIDDEN', 403, 'not_filer');
    }
    // HR by position, or by its permission set given to the user directly.
    const inForce = { user_id: me, $or: [{ valid_until: null }, { valid_until: { $gt: new Date().toISOString() } }] };
    if ((await api.object('sys_user_position').findOne({ where: { ...inForce, position: 'hr_specialist' }, fields: ['id'] }))
      || (await api.object('sys_user_permission_set').findOne({ where: { ...inForce, permission_set: 'hr_specialist' }, fields: ['id'] }))) {
      throw refuse('Somebody with the HR position files expenses for nobody else.', 'FORBIDDEN', 403, 'hr_position');
    }
    if (!(await api.object('hr_employee').findOne({ where: { user: me, status: 'active' }, fields: ['id'] }))) {
      throw refuse('To file for somebody else, you need an employee record of your own with the status Active. Ask HR.', 'FORBIDDEN', 403, 'no_record');
    }
  },
};

/**
 * Is the receipt number on another expense (#58)? A sign for the employee, the approver and
 * finance, never a block.
 *
 * **Compared** without spaces and in capitals (`receipt_key`), with everybody's expenses in
 * the organization, whatever their status. An empty number is never a repeat.
 *
 * **Only the expense being written is marked, ⛔ never the other one.** A write to the other
 * person's expense would stand in its history under this person's name, and say whose
 * expense has the same number. So the later expense has the sign, and the earlier one gets it when
 * it is next changed or sent, if the number is still on both.
 *
 * **Judged again on the way to the approver**: on every change by a person, when the expense goes
 * on a report and when its report is sent or comes back. Two people who enter one number in the same moment
 * do not see each other's, and a restore from the recycle bin runs no hook.
 *
 * `runAs: 'system'` reads across people's records; nothing but yes or no is kept of it.
 *
 * **No Receipt is judged here too**, when the expense goes on a report, and at each of these writes
 * for an expense from before #58: nothing has counted its attachments yet (`receipt_count` is
 * empty, which is not zero), so they are counted here.
 *
 * **Several expenses in one write** (#39) have one set of values between them, so what this hook
 * put there for one would be written to all. Each then gets its own in a write of its own, and
 * only if they change.
 */
const expenseReceiptNumber: Hook = {
  name: 'expense_receipt_number',
  object: 'hr_expense',
  events: ['beforeInsert', 'beforeUpdate'],
  priority: 110,
  runAs: 'system',
  description: 'Mark an expense whose receipt number, spaces and case aside, is on another expense too, and count the receipts of one from before they were counted.',
  handler: async (ctx: HookContext) => {
    const api = ctx.api as HookApi | undefined;
    if (!api) return;
    const input = (ctx.input ?? {}) as Record<string, unknown>;
    const previous = (ctx.previous ?? {}) as Record<string, unknown>;
    const reportId = (v: unknown): string => (v && typeof v === 'object' ? String((v as { id?: unknown }).id ?? '') : String(v ?? ''));
    if (ctx.event === 'beforeUpdate') {
      const person = Boolean(ctx.user?.id) && !ctx.session?.isSystem;
      const sent = Boolean(reportId(input.hr_expense_report)) || input.status === 'submitted' || input.status === 'draft';
      if (!person && !sent && !('receipt_number' in input)) return;
    }
    const number = 'receipt_number' in input ? input.receipt_number : previous.receipt_number;
    const key = String(number ?? '').replace(/\s+/g, '').toUpperCase();
    const organization = previous.organization_id ?? input.organization_id ?? ctx.session?.organizationId;
    const where = { receipt_key: key, ...(organization ? { organization_id: organization } : {}) };
    const same = key ? await api.object('hr_expense').find({ where, fields: ['id'], top: 2 }) : [];
    const signs: Record<string, unknown> = {
      receipt_key: key || null,
      receipt_number_repeated: same.some((row) => String(row.id) !== String(previous.id ?? '')),
    };
    const uncounted = previous.receipt_count === null || previous.receipt_count === undefined;
    if (ctx.event === 'beforeUpdate' && (uncounted || reportId(input.hr_expense_report))) {
      const receipts = uncounted
        ? await api.object('sys_attachment').count({ where: { parent_object: 'hr_expense', parent_id: String(previous.id ?? '') } })
        : Number(previous.receipt_count);
      signs.no_receipt = receipts === 0;
    }
    if (ctx.event !== 'beforeUpdate' || ctx.dispatch?.mode !== 'per-row') {
      Object.assign(input, signs);
      return;
    }
    const id = String(previous.id ?? '');
    const changed = Object.entries(signs).filter(([field, now]) => (now || null) !== ((field in input ? input[field] : previous[field]) || null));
    if (id && changed.length) await api.object('hr_expense').update({ id, ...Object.fromEntries(changed) }, { where: { id } });
  },
};

/**
 * No Receipt follows the number of attachments (#58).
 *
 * **After the attachment is saved, in a write of its own.** Whoever attaches a file holds the
 * expense, and the sign moves the report's count. In one write that would hold the expense before its
 * report, against the order of every other write (`expense_line_lock`): a recall of the same
 * moment then waited for the attachment and the attachment for the recall, the database ended
 * the recall, and the report stayed Submitted with no approval. So the report is held here first.
 *
 * An expense that goes on a report takes the sign with it, for an attachment added just before;
 * Submit for Reimbursement holds the expense, so the count it has then is the last one.
 */
const expenseReceiptMissing: Hook = {
  name: 'expense_receipt_missing',
  object: 'hr_expense',
  events: ['afterUpdate'],
  priority: 120,
  condition: P`record.receipt_count != previous.receipt_count`,
  async: true,
  runAs: 'system',
  description: 'Mark an expense that has no attachment, and take the mark away when one is added.',
  handler: async (ctx: HookContext) => {
    const api = ctx.api as HookApi | undefined;
    const input = (ctx.input ?? {}) as Record<string, unknown>;
    const id = String((ctx.previous as Record<string, unknown> | undefined)?.id ?? input.id ?? '');
    if (!api || !id || !('receipt_count' in input)) return;
    await api.transaction(async () => {
      const E = api.object('hr_expense');
      const seen = await E.findOne({ where: { id }, fields: ['hr_expense_report'] });
      const on = seen?.hr_expense_report;
      const report = { where: { id: String((on && typeof on === 'object' ? (on as { id?: unknown }).id : on) ?? '') }, fields: ['id'], lockRows: true };
      if (report.where.id) await api.object('hr_expense_report').find(report);
      const expense = { where: { id }, fields: ['id', 'receipt_count', 'no_receipt'], lockRows: true };
      const [stored] = await E.find(expense);
      if (!stored) return;
      const missing = Number(stored.receipt_count ?? 0) === 0;
      if (Boolean(stored.no_receipt) !== missing) await E.update({ id, no_receipt: missing }, { where: { id } });
    });
  },
};

/**
 * An original amount has its currency (#87), and a currency alone is emptied: the form puts the
 * organization's currency in the field of every new expense, where nobody typed anything.
 *
 * A hook and not a validation rule, because the platform judges the missing currency itself before
 * any rule, in a sentence that names fields and not what to do.
 *
 * Only a write that names one of the two is judged, so the platform's own writes pass.
 */
const expenseOriginalCurrency: Hook = {
  name: 'expense_original_currency',
  object: 'hr_expense',
  events: ['beforeInsert', 'beforeUpdate'],
  priority: 105,
  refusals: {
    VALIDATION_FAILED: {
      message: 'Original Amount needs its currency. Choose the Original Currency on the receipt, such as EUR.',
      status: 400,
    },
  },
  description: 'Refuse an original amount without its currency, and empty a currency that has no original amount.',
  condition: P`record.original_amount != null || record.original_currency != null`,
  handler: async (ctx: HookContext) => {
    const input = (ctx.input ?? {}) as Record<string, unknown>;
    if (!('original_amount' in input) && !('original_currency' in input)) return;
    const row = { ...((ctx.previous ?? {}) as Record<string, unknown>), ...input };
    const empty = (v: unknown): boolean => v === undefined || v === null || String(v).trim() === '';
    if (empty(row.original_amount)) {
      input.original_currency = null;
    } else if (empty(row.original_currency)) {
      const message = 'Original Amount needs its currency. Choose the Original Currency on the receipt, such as EUR.';
      throw Object.assign(new Error(message), { code: 'VALIDATION_FAILED', status: 400, userMessage: message });
    }
  },
};

export default [expenseLineLock, expenseFiledFor, expenseOriginalCurrency, expenseReceiptNumber, expenseReceiptMissing];
