// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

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

export default [expenseLineLock];
