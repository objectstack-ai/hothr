// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { Hook, HookContext } from '@objectstack/spec/data';
import type { HookApi } from '../../base/objects/_hook-api';

/**
 * The expense report's rules (REQ-0011, hotcrm#2559).
 *
 *   - **The approval decides.** A person who sets Approved or Rejected is
 *     refused; the report's approval writes them (an administrator may, to
 *     repair a report whose approval cannot run, and never their own, nor one for the
 *     worker whose account they have).
 *   - **Only a draft is given to another person**, whoever gives it: who owns a sent
 *     report is who its approval kept out.
 *   - **The expense accountant marks it paid**, and only once it is approved: Mark as Paid
 *     (`../actions/expense.actions.ts`) judges the caller and writes as the
 *     system, so a person setting Paid themselves is refused. The date
 *     defaults to today. Nothing is paid out from here; the mark records that
 *     it was.
 *   - **A wrong mark is taken back by an administrator** (#59), with Undo Mark as Paid
 *     (`../actions/expense-payment.actions.ts`), and in no other way: that button also
 *     empties the date and the reference. Approved On stays the day it was approved.
 *   - **Only its owner submits it**, administrators included: who submitted it
 *     is who the approval keeps out. For the same reason the report holds only its owner's expenses.
 *   - **A report for a worker is sent by their filer** (docs/phases/03/design.md):
 *     the user named on the employee record now, with an active record of their own
 *     and without the HR position, and only while the worker has no account. Judged
 *     whoever writes.
 *   - **Pay To is taken once**, when the report is made, or when it next moves for
 *     one that has none: the worker's name, or the name of who submits it. A Draft of
 *     their own that an administrator gives a new owner takes the new one's name.
 *   - **A draft has no approver.** Recalled or reopened, it is the submitter's
 *     alone again; its approval names the next one when it is sent.
 *   - **A report is sent with its expenses.** Submitting one with none is
 *     refused.
 *   - **A decided report stays as decided.** A person changes nothing on an
 *     approved or paid report; Mark as Paid is the one move left.
 *   - **Only a draft report is deleted**, and its expenses go back to being
 *     free, so they can be submitted again. An administrator may delete a
 *     report waiting for approval or rejected, to repair; its expenses go back
 *     to Draft with it (hotcrm#2761): an expense's status follows its report,
 *     and with no report there is nothing left for Submitted to follow.
 *     That report goes back to Draft before it is deleted (hotcrm#2797), so
 *     one restored from the recycle bin is a Draft, with the expenses nobody
 *     has put on another report linked back.
 *   - **An approved or paid report is never deleted by a person,
 *     administrators included** (maintainer ruling on hotcrm#2761): the
 *     administrator's repair is for a report whose approval cannot run, and
 *     an approved or paid report's approval has already run. Deleting one
 *     would leave its expenses Approved on no report, still in the project's
 *     cost and never to be submitted again.
 *   - It stamps when the report was submitted and approved.
 *   - **A report is sent with the company's amount** (#86): from which total finance
 *     decides too, as it is set at that moment in the report's organization. Recalled and
 *     sent again, it takes the one of then.
 *   - **A report is sent with its trip's amount** (#54): Reported for the Trip counts
 *     this report in the write that submits it, before its approval copies it.
 *   - **The stored report is judged, held until the write is saved** (#16).
 *     `ctx.previous` was read before a call of the same moment was saved, so a
 *     second submit, or a new title, still saw a Draft, and its save started a
 *     second approval: the flow reads the same old status. A person's write is
 *     refused when the report has moved on since, and on a Submitted report also
 *     before its approval has opened, which then locks it. Moving that one back to
 *     Draft stays open: nobody else can free it when its approval never opened.
 *   - **An approval under way is left by its own doors** (#38): a decision, or Recall. A
 *     person moves a submitted report back to Draft only when nobody is asked to
 *     approve it: no approval of it is pending, and neither the report nor an
 *     approval of it has changed for five minutes, so none is opening or going from one
 *     step to the next. `../flows/expense-not-asked.flow.ts` makes the same move by itself.
 *   - **Records are held in one order**: the travel request, its reports, their
 *     expenses (`./expense.hook.ts`, and Mark as Paid).
 *
 * Judged on a person's write; the approval, Submit for Reimbursement and an
 * import write as the platform. `runAs: 'system'` so the expense count reads
 * every expense of the report whoever writes, and the return to Draft on
 * delete is the platform's write; every read is keyed to this report's id
 * (rule 10). `expense_line_lock` lets the expenses that follow it through:
 * that lock holds the expenses of a sent report against every person,
 * administrators included (hotcrm#2977), so the administrator's whole-report
 * delete is the one repair, and it still frees its expenses.
 */
const expenseReportRules: Hook = {
  name: 'expense_report_rules',
  object: 'hr_expense_report',
  events: ['beforeInsert', 'beforeUpdate', 'beforeDelete'],
  priority: 100,
  runAs: 'system',
  refusals: {
    FORBIDDEN: {
      message: 'An expense report is approved or rejected by its approvers, under Approvals on the home page, once it is submitted.',
      status: 403,
      params: ['worker', 'name'],
      reasons: {
        decide: { message: 'An expense report is approved or rejected by its approvers, under Approvals on the home page, once it is submitted.' },
        pay: { message: 'An expense report is marked as paid by an expense accountant, with Mark as Paid, once it is approved.' },
        undo: { message: 'A paid expense report goes back to Approved when an administrator chooses Undo Mark as Paid, and in no other way.' },
        own: { message: 'Nobody decides their own expense report, administrators included. Another administrator can make this change.' },
        foreign: { message: 'Expense report {{name}} has expenses of somebody else, so it cannot be sent.' },
        submit: { message: 'An expense report is submitted by the person who spent the money, and by nobody for them.' },
        not_filer: { message: 'You do not file expenses for {{worker}} any more, so this report cannot be sent. You can delete it.' },
        hr_position: { message: 'Somebody with the HR position sends no expenses for somebody else.' },
        no_record: { message: 'To file for somebody else, you need an employee record of your own with the status Active. Ask HR.' },
        assistant: { message: 'An assistant does not send an expense report for approval. The person who filed it sends it with Submit, on the page of the report.' },
      },
    },
    VALIDATION_FAILED: {
      message: 'Add an expense to this report before submitting it.',
      status: 400,
      params: ['name'],
      reasons: {
        no_expenses: { message: 'Add an expense to {{name}} before submitting it.' },
      },
    },
    RECORD_LOCKED: {
      message: 'This expense report can no longer be changed.',
      status: 409,
      params: ['name'],
      reasons: {
        approved: { message: 'Expense report {{name}} is approved, so it can no longer be changed. An expense accountant marks it as paid.' },
        paid: { message: 'Expense report {{name}} is paid, so it can no longer be changed.' },
        in_review: { message: 'Expense report {{name}} has already been submitted and is waiting for approval. Recall it to change it.' },
        not_asked: { message: 'Expense report {{name}} has been submitted, but its approval is not under way. Choose Back to Draft to change it, then submit it again.' },
        owner: { message: 'Expense report {{name}} has been submitted, so it stays with its owner. Only a draft is given to another person.' },
        under_way: { message: 'Expense report {{name}} was just submitted or decided, so it was not moved back to Draft. Open it again in five minutes.' },
        moved: { message: 'Expense report {{name}} has changed in the meantime, so nothing was saved. Open it again to see where it stands.' },
        delete: { message: 'Only a draft expense report can be deleted. Expense report {{name}} has been submitted.' },
        delete_approved: { message: 'Expense report {{name}} is approved, so it cannot be deleted: an approved or paid report stays on record.' },
        delete_paid: { message: 'Expense report {{name}} is paid, so it cannot be deleted: an approved or paid report stays on record.' },
      },
    },
  },
  description: 'Leave the decision on an expense report to its approval and its payment mark to the expense accountant, refuse a report sent with no expenses, keep a decided report as decided and on record, and return a report waiting for approval or rejected to Draft before it is deleted, so its expenses follow it and a restore brings back a Draft.',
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
    const api = ctx.api as HookApi | undefined;
    const input = (ctx.input ?? {}) as Record<string, unknown>;
    const previous = (ctx.previous ?? {}) as Record<string, unknown>;
    const person = Boolean(ctx.user?.id) && !ctx.session?.isSystem;
    // EXPENSE_FINANCE_REVIEW_AMOUNT (`../../base/_thresholds.ts`), which a test holds this to.
    const FINANCE_REVIEW_AMOUNT = 2000;
    const ADMIN_IDENTITIES = ['platform_admin', 'org_owner', 'org_admin'];
    const admin = ((ctx.session?.positions ?? []) as string[]).some((p) => ADMIN_IDENTITIES.includes(p));
    const id = String(previous.id ?? input.id ?? '');
    const name = String(input.name ?? previous.name ?? 'This report');
    const seen = String(previous.status ?? 'draft');
    const trip = previous.hr_expense_request ?? input.hr_expense_request;
    const tripId = String((trip && typeof trip === 'object' ? (trip as { id?: unknown }).id : trip) ?? '');
    let was = seen;
    let total: unknown = previous.total_amount;
    let changedAt: unknown = previous.updated_at;
    let tripCancelled = false;
    // The travel request first: its reports read each other's amounts when one
    // of them moves or goes.
    const moves = ctx.event === 'beforeDelete' || 'status' in input;
    if (api && id && ctx.event !== 'beforeInsert' && (person || moves)) {
      const request = { where: { id: tripId }, fields: ['id', 'status'], lockRows: true };
      if (moves && tripId) tripCancelled = (await api.object('hr_expense_request').find(request))[0]?.status === 'cancelled';
      const report = { where: { id }, fields: ['id', 'status', 'total_amount', 'updated_at'], lockRows: true };
      const [stored] = await api.object('hr_expense_report').find(report);
      if (stored) {
        was = String(stored.status ?? 'draft');
        total = stored.total_amount;
        changedAt = stored.updated_at;
      }
    }

    if (ctx.event === 'beforeDelete') {
      // An approved or paid report stays on record: no person deletes it,
      // administrators included (maintainer ruling on hotcrm#2761). The
      // administrator's exemption below is for a report whose approval cannot
      // run; this one's has run. A write with no person on it (a system job)
      // is not judged here, as before.
      if (person && was === 'approved') {
        throw Object.assign(refuse(
          `Expense report ${name} is approved, so it cannot be deleted: an approved or paid report stays on record.`,
          'RECORD_LOCKED',
          409,
        ), { reason: 'delete_approved', params: { name } });
      }
      if (person && was === 'paid') {
        throw Object.assign(refuse(
          `Expense report ${name} is paid, so it cannot be deleted: an approved or paid report stays on record.`,
          'RECORD_LOCKED',
          409,
        ), { reason: 'delete_paid', params: { name } });
      }
      // An administrator deletes the sent report they saw, and not one that was
      // sent while they were deleting a draft.
      if (person && (!admin || was !== seen) && was !== 'draft') {
        throw Object.assign(refuse(
          `Only a draft expense report can be deleted. Expense report ${name} has been submitted.`,
          'RECORD_LOCKED',
          409,
        ), { reason: 'delete', params: { name } });
      }
      if (!api || !id) return;
      // A report waiting for approval or rejected goes back to Draft before it
      // is deleted (hotcrm#2797, ruling C). The recycle bin keeps the row as
      // this hook leaves it, and a restore writes that row back with no hook
      // and no approval (ADR-0148 D2): a Draft is true without its approval,
      // where a Submitted report would come back waiting on an approval the
      // delete cancelled. The write is the platform's (`runAs: 'system'`),
      // which the pending-approval lock lets through, and
      // `expense_report_lines_follow` moves its expenses to Draft with it
      // (hotcrm#2761). Only a write with no person on it reaches here for an
      // approved or paid report (a person is refused above); it stays as it
      // is, and so do its expenses.
      //
      // The expenses are not unlinked here: the platform clears the lookup
      // when the report goes and records it in the recycle-bin entry, so a
      // restore links back every expense nobody has put on another report.
      // That clear runs as the deleting person, after this hook, and
      // `expense_line_lock` passes it only for a report already Draft: so
      // the Draft write must come before the delete's clear.
      if (was === 'submitted' || was === 'rejected') {
        await api.object('hr_expense_report').update({ id, status: 'draft' }, { where: { id } });
      }
      return;
    }

    const status = 'status' in input ? String(input.status ?? '') : was;
    const moving = ctx.event === 'beforeInsert' ? status !== 'draft' : status !== was;

    if (person && !admin) {
      // Fields the platform or this hook writes are not a person's change.
      const DERIVED = ['id', 'created_at', 'created_by', 'updated_at', 'updated_by', 'report_number',
        'total_amount', 'reimbursable_amount', 'approver', 'first_approver', 'submitted_date', 'approved_date',
        'request_estimated_amount', 'request_reported_amount', 'request_over_estimate', 'request_cancelled', 'rejection_reason', 'finance_review_amount'];
      const same = (a: unknown, b: unknown): boolean => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
      const changed = Object.keys(input).filter((k) => !DERIVED.includes(k) && !same(input[k], previous[k]));
      if (moving && (status === 'approved' || status === 'rejected')) {
        throw Object.assign(refuse(
          'An expense report is approved or rejected by its approvers, under Approvals on the home page, once it is submitted.',
          'FORBIDDEN',
          403,
        ), { reason: 'decide' });
      }
      if (moving && status === 'paid') {
        throw Object.assign(refuse(
          'An expense report is marked as paid by an expense accountant, with Mark as Paid, once it is approved.',
          'FORBIDDEN',
          403,
        ), { reason: 'pay' });
      }
      if (ctx.event === 'beforeUpdate' && was === 'approved' && changed.length) {
        throw Object.assign(refuse(
          `Expense report ${name} is approved, so it can no longer be changed. An expense accountant marks it as paid.`,
          'RECORD_LOCKED',
          409,
        ), { reason: 'approved', params: { name } });
      }
      if (ctx.event === 'beforeUpdate' && was === 'paid' && changed.length) {
        throw Object.assign(refuse(
          `Expense report ${name} is paid, so it can no longer be changed.`,
          'RECORD_LOCKED',
          409,
        ), { reason: 'paid', params: { name } });
      }
    }

    if (person && moving && was === 'paid' && status === 'approved') {
      throw Object.assign(refuse(
        'A paid expense report goes back to Approved when an administrator chooses Undo Mark as Paid, and in no other way.',
        'FORBIDDEN',
        403,
      ), { reason: 'undo' });
    }

    const idOf = (ref: unknown): string => String((ref && typeof ref === 'object' ? (ref as { id?: unknown }).id : ref) ?? '');
    const me = String(ctx.user?.id ?? '');
    if (ctx.event === 'beforeUpdate' && person && was !== 'draft' && 'owner_id' in input && idOf(input.owner_id) !== idOf(previous.owner_id)) {
      const title = String(previous.name ?? 'This report');
      throw Object.assign(refuse(
        `Expense report ${title} has been submitted, so it stays with its owner. Only a draft is given to another person.`,
        'RECORD_LOCKED',
        409,
      ), { reason: 'owner', params: { name: title } });
    }
    const workerId = idOf(previous.filed_for ?? input.filed_for);
    const worker = api && workerId && (moving || ctx.event === 'beforeInsert')
      ? await api.object('hr_employee').findOne({ where: { id: workerId }, fields: ['name', 'user', 'expense_filer'] })
      : null;
    // Whose money it is: the owner, before and after this write, and the worker by the account they have now.
    const owners = [previous.owner_id, 'owner_id' in input || previous.id ? input.owner_id : me, worker?.user].map(idOf);
    if (person && moving && ['approved', 'rejected', 'paid'].includes(status) && owners.includes(me)) {
      throw Object.assign(refuse(
        'Nobody decides their own expense report, administrators included. Another administrator can make this change.',
        'FORBIDDEN',
        403,
      ), { reason: 'own' });
    }

    // Somebody is asked to approve it, or may be in a moment: an approval is pending, was just decided, or may still be opening.
    const since = new Date(Date.now() - 5 * 60 * 1000);
    const asked = async (changed: unknown): Promise<boolean> => !api || new Date(String(changed)) >= since
      || (await api.object('sys_approval_request').find({
        where: { object_name: 'hr_expense_report', record_id: id, $or: [{ status: 'pending' }, { updated_at: { $gte: since.toISOString() } }] },
        fields: ['id'],
        top: 1,
      })).length > 0;

    const late = was !== seen && (person || status === 'submitted') && !(was === 'draft' && status === 'draft');
    const sent = person && !admin && was === 'submitted' && status === 'submitted';
    if (ctx.event === 'beforeUpdate' && (late || sent)) {
      const title = String(previous.name ?? 'This report');
      if (!late && !(await asked(changedAt))) {
        throw Object.assign(refuse(
          `Expense report ${title} has been submitted, but its approval is not under way. Choose Back to Draft to change it, then submit it again.`,
          'RECORD_LOCKED',
          409,
        ), { reason: 'not_asked', params: { name: title } });
      }
      throw was === 'submitted'
        ? Object.assign(refuse(
          `Expense report ${title} has already been submitted and is waiting for approval. Recall it to change it.`,
          'RECORD_LOCKED',
          409,
        ), { reason: 'in_review', params: { name: title } })
        : Object.assign(refuse(
          `Expense report ${title} has changed in the meantime, so nothing was saved. Open it again to see where it stands.`,
          'RECORD_LOCKED',
          409,
        ), { reason: 'moved', params: { name: title } });
    }

    if (ctx.event === 'beforeUpdate' && person && was === 'submitted' && status === 'draft' && await asked(changedAt)) {
      const title = String(previous.name ?? 'This report');
      throw Object.assign(refuse(
        `Expense report ${title} was just submitted or decided, so it was not moved back to Draft. Open it again in five minutes.`,
        'RECORD_LOCKED',
        409,
      ), { reason: 'under_way', params: { name: title } });
    }

    if (ctx.event === 'beforeUpdate' && moving && (status === 'draft' || status === 'submitted')) {
      input.approver = null;
      input.first_approver = null;
    }

    const ownerId = idOf(previous.owner_id ?? input.owner_id);
    const handedOver = ctx.event === 'beforeUpdate' && was === 'draft' && !workerId && idOf(input.owner_id) !== '' && idOf(input.owner_id) !== ownerId;
    const payeeId = handedOver ? idOf(input.owner_id) : ownerId;
    if (api && (handedOver || ((moving || ctx.event === 'beforeInsert') && !previous.pay_to))) {
      const payee = workerId ? worker : payeeId ? await api.object('sys_user').findOne({ where: { id: payeeId }, fields: ['name', 'email'] }) : null;
      input.pay_to = (String(payee?.name ?? '').trim() || String(payee?.email ?? '')).slice(0, 200) || null;
    }

    if (moving && status === 'submitted') {
      if (person && ownerId && ownerId !== String(ctx.user?.id)) {
        throw Object.assign(refuse(
          'An expense report is submitted by the person who spent the money, and by nobody for them.',
          'FORBIDDEN',
          403,
        ), { reason: 'submit' });
      }
      // As on the travel request: a Submit the person confirmed is expected to run as the person.
      if (person && ctx.session?.principalKind === 'agent') {
        throw Object.assign(refuse(
          'An assistant does not send an expense report for approval. The person who filed it sends it with Submit, on the page of the report.',
          'FORBIDDEN',
          403,
        ), { reason: 'assistant' });
      }
      if (api && workerId) {
        const workerName = String(worker?.name ?? '');
        if (!worker || idOf(worker.user) || idOf(worker.expense_filer) !== ownerId) {
          throw Object.assign(refuse(
            `You do not file expenses for ${workerName} any more, so this report cannot be sent. You can delete it.`,
            'FORBIDDEN',
            403,
          ), { reason: 'not_filer', params: { worker: workerName } });
        }
        // HR by position, or by its permission set given to the user directly.
        const inForce = { user_id: ownerId, $or: [{ valid_until: null }, { valid_until: { $gt: new Date().toISOString() } }] };
        if ((await api.object('sys_user_position').findOne({ where: { ...inForce, position: 'hr_specialist' }, fields: ['id'] }))
          || (await api.object('sys_user_permission_set').findOne({ where: { ...inForce, permission_set: 'hr_specialist' }, fields: ['id'] }))) {
          throw Object.assign(refuse('Somebody with the HR position sends no expenses for somebody else.', 'FORBIDDEN', 403), { reason: 'hr_position' });
        }
        if (!(await api.object('hr_employee').findOne({ where: { user: ownerId, status: 'active' }, fields: ['id'] }))) {
          throw Object.assign(refuse('To file for somebody else, you need an employee record of your own with the status Active. Ask HR.', 'FORBIDDEN', 403), { reason: 'no_record' });
        }
      }
      const lines = api && id
        ? await api.object('hr_expense').find({ where: { hr_expense_report: id }, fields: ['id'], top: 1 })
        : [];
      if (!lines.length) {
        throw Object.assign(refuse(
          `Add an expense to ${name} before submitting it.`,
          'VALIDATION_FAILED',
          400,
        ), { reason: 'no_expenses', params: { name } });
      }
      if (api && id && ownerId && (await api.object('hr_expense').find({
        where: { hr_expense_report: id, owner_id: { $ne: ownerId } }, fields: ['id'], top: 1,
      })).length) {
        throw Object.assign(refuse(`Expense report ${name} has expenses of somebody else, so it cannot be sent.`, 'FORBIDDEN', 403), { reason: 'foreign', params: { name } });
      }
      input.submitted_date = new Date().toISOString();
      input.rejection_reason = null;
      const setting = api
        ? await api.object('hr_setting').findOne({ where: { organization_id: previous.organization_id ?? input.organization_id ?? ctx.session?.organizationId ?? null }, fields: ['expense_finance_review_amount'] })
        : null;
      input.finance_review_amount = setting?.expense_finance_review_amount ?? FINANCE_REVIEW_AMOUNT;
      // The approval takes its copy of the report from this very write, so the
      // trip's amount, with this report in it, is part of the write. The request is
      // held, so no other report of the trip moves before it is saved. This one is
      // stored as a Draft still, so it is added to what the others come to.
      if (api && tripId) {
        const others = await api.object('hr_expense_report').find({
          where: { hr_expense_request: tripId, status: { $in: ['submitted', 'approved', 'paid'] } },
          fields: ['id', 'total_amount'],
          top: 500,
        });
        const reported = others.reduce((sum, r) => sum + Number(r.total_amount ?? 0), Number(total ?? 0));
        input.request_reported_amount = Math.round(reported * 100) / 100;
        // Sent on a trip that was cancelled after the recall (#119): allowed, and said.
        if (tripCancelled) input.request_cancelled = true;
      }
    }
    if (moving && status === 'approved' && was !== 'paid') input.approved_date = new Date().toISOString();
    if (moving && status === 'paid' && !input.payment_date && !previous.payment_date) {
      input.payment_date = new Date().toISOString().slice(0, 10);
    }
  },
};

/**
 * Each expense on a report follows it (hotcrm#2559): Submitted, Approved or
 * Rejected with the report, and back to Draft when the report is recalled,
 * turned back or reopened to be corrected. A paid report leaves its expenses
 * Approved, which is what a project's cost counts. The approver the report's
 * approval names is copied onto each expense, so the approver can open the
 * expenses they decide (`expense_approver_edit`).
 *
 * `runAs: 'system'`: an expense's status and approver are read-only to
 * people, and the approval writes the report as the platform. Every read is
 * keyed to this report's id (rule 10). It writes only what differs.
 */
const expenseReportLinesFollow: Hook = {
  name: 'expense_report_lines_follow',
  object: 'hr_expense_report',
  events: ['afterUpdate'],
  priority: 100,
  runAs: 'system',
  description: 'Move each expense on the report to the report\'s status, and give it the report\'s approver.',
  handler: async (ctx: HookContext) => {
    const api = ctx.api as HookApi | undefined;
    const input = (ctx.input ?? {}) as Record<string, unknown>;
    const previous = (ctx.previous ?? {}) as Record<string, unknown>;
    if (!api) return;
    const id = String(previous.id ?? input.id ?? '');
    if (!id) return;
    const statusMoved = 'status' in input && input.status !== previous.status;
    const approverMoved = 'approver' in input && (input.approver ?? null) !== (previous.approver ?? null);
    if (!statusMoved && !approverMoved) return;
    const FOLLOW: Record<string, string> = { draft: 'draft', submitted: 'submitted', approved: 'approved', rejected: 'rejected' };
    const target = statusMoved ? FOLLOW[String(input.status)] : undefined;
    const approver = approverMoved ? (input.approver ?? null) : undefined;
    // Page by page: every expense follows, however many there are.
    const PAGE = 500;
    let last = '';
    for (;;) {
      const lines = await api.object('hr_expense').find({
        where: last ? { hr_expense_report: id, id: { $gt: last } } : { hr_expense_report: id },
        fields: ['id', 'status', 'approver'],
        orderBy: [{ field: 'id', order: 'asc' }],
        top: PAGE,
      });
      // Those that change alike in one write, so a long report does not hold up everybody else (#39).
      const alike = new Map<string, { patch: Record<string, unknown>; ids: string[] }>();
      for (const line of lines) {
        const patch: Record<string, unknown> = {};
        if (target && line.status !== target) patch.status = target;
        if (approver !== undefined && (line.approver ?? null) !== approver) patch.approver = approver;
        if (!Object.keys(patch).length) continue;
        const key = JSON.stringify(patch);
        const group = alike.get(key) ?? { patch, ids: [] };
        group.ids.push(String(line.id));
        alike.set(key, group);
      }
      for (const { patch, ids } of alike.values()) {
        await api.object('hr_expense').update(patch, { where: { id: { $in: ids } }, multi: true });
      }
      if (lines.length < PAGE) break;
      last = String(lines[lines.length - 1]!.id);
    }
  },
};

/**
 * A report read against its travel request (F3c, hotcrm#2580).
 *
 *   - **The amounts on the report.** Every report of a request carries the
 *     request's estimate and the totals of its reports in review, approved or
 *     paid (`request_estimated_amount`, `request_reported_amount`), so a
 *     report's approver sees them whether or not they may open the request.
 *     The report that is sent carries its own already (`expense_report_rules`).
 *     Refreshed on every report of the request whenever one of them is
 *     created, changes status, or changes request: a report's total cannot
 *     change while it counts, because its expenses are held from Submitted on
 *     (`expense_line_lock`), and an approved request's estimate is locked.
 *     The request's own Reported Amount is a platform summary of the same
 *     reports.
 *   - **The last paid report closes the trip, once the trip is over** (#56).
 *     When a report is marked paid and no other report of its request is still
 *     Draft, Submitted or Approved, an Approved request whose end date has passed
 *     becomes Closed. A Rejected report does not hold it open (the card names the
 *     three). One paid up before its end date stays Approved for what comes after.
 *   - **A payment marked by mistake opens it again** (#59). When a paid report goes back to
 *     Approved, a request that a payment closed (`closed_by_payment`) goes back with it,
 *     whichever of its reports that was: with one unpaid it would not have closed. One that
 *     its traveler or an administrator closed stays Closed, and so does one that closed before this was recorded.
 *   - **Passed means over for everyone.** The server has no calendar day of the
 *     traveler, only the UTC clock, as in Mark as Paid. That takes a day as begun
 *     with the first time zone, UTC+14; this takes one as over with the last,
 *     UTC-12, so no trip closes on its last day, wherever it is. The end date has
 *     passed from 12:00 UTC on the day after it.
 *
 * Nothing here refuses: an approver can approve a report over the estimate
 * (AGENTS.md rule 8). That a cancelled request takes no new report, and that a
 * late one opens a closed request again, is decided where reports are made, in
 * Submit for a Trip.
 *
 * `runAs: 'system'`: the report's amounts are read-only to people, a request
 * is private to its traveler, and Paid is written by Mark as Paid as the
 * system. Every read is keyed to one request's id (rule 10). It writes only
 * what differs, so the writes it makes on sibling reports (no status or
 * request change) return here at once.
 */
const expenseReportRequestTotals: Hook = {
  name: 'expense_report_request_totals',
  object: 'hr_expense_report',
  events: ['afterInsert', 'afterUpdate'],
  priority: 110,
  runAs: 'system',
  description: 'Give every report of a travel request the request\'s estimate and reported amount, close an approved request when its last open report is paid after its end date, and open it again when that payment is taken back.',
  handler: async (ctx: HookContext) => {
    const api = ctx.api as HookApi | undefined;
    if (!api) return;
    const input = (ctx.input ?? {}) as Record<string, unknown>;
    const previous = (ctx.previous ?? {}) as Record<string, unknown>;
    const result = (ctx.result ?? {}) as Record<string, unknown>;
    const refOf = (v: unknown): string => (v && typeof v === 'object' ? String((v as { id?: unknown }).id ?? '') : String(v ?? ''));
    const inserted = ctx.event === 'afterInsert';
    const id = String(previous.id ?? input.id ?? result.id ?? '');
    const requestWas = inserted ? '' : refOf(previous.hr_expense_request);
    const requestNow = 'hr_expense_request' in input ? refOf(input.hr_expense_request) : requestWas;
    const statusWas = inserted ? '' : String(previous.status ?? '');
    const statusNow = 'status' in input ? String(input.status ?? '') : statusWas;
    const statusMoved = inserted || statusNow !== statusWas;
    if (!statusMoved && requestNow === requestWas) return;

    const COUNTED = ['submitted', 'approved', 'paid'];
    const OPEN = ['draft', 'submitted', 'approved'];
    for (const requestId of [...new Set([requestNow, requestWas])].filter(Boolean)) {
      const request = await api.object('hr_expense_request').findOne({
        where: { id: requestId },
        fields: ['id', 'status', 'estimated_amount', 'end_date', 'closed_by_payment'],
      });
      if (!request) continue;
      const reports = await api.object('hr_expense_report').find({
        where: { hr_expense_request: requestId },
        fields: ['id', 'status', 'total_amount', 'request_estimated_amount', 'request_reported_amount'],
        top: 500,
      });
      const money = (v: unknown): number => Math.round(Number(v ?? 0) * 100) / 100;
      const estimate = request.estimated_amount == null ? null : money(request.estimated_amount);
      const reported = money(reports
        .filter((r) => COUNTED.includes(String(r.status)))
        .reduce((sum, r) => sum + Number(r.total_amount ?? 0), 0));
      for (const r of reports) {
        const patch: Record<string, unknown> = {};
        if ((r.request_estimated_amount == null ? null : money(r.request_estimated_amount)) !== estimate) patch.request_estimated_amount = estimate;
        if ((r.request_reported_amount == null ? null : money(r.request_reported_amount)) !== reported) patch.request_reported_amount = reported;
        if (!Object.keys(patch).length) continue;
        await api.object('hr_expense_report').update({ id: String(r.id), ...patch }, { where: { id: String(r.id) } });
      }
      // A report that leaves a request no longer reads it.
      if (requestId === requestWas && requestId !== requestNow && id) {
        await api.object('hr_expense_report').update(
          { id, request_estimated_amount: null, request_reported_amount: null },
          { where: { id } },
        );
      }
      const over = new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString().slice(0, 10);
      const ended = String(request.end_date ?? '').slice(0, 10) < over;
      if (requestId === requestNow && statusMoved && statusNow === 'paid' && request.status === 'approved' && ended
        && !reports.some((r) => String(r.id) !== id && OPEN.includes(String(r.status)))) {
        await api.object('hr_expense_request').update({ id: requestId, status: 'closed', closed_by_payment: true }, { where: { id: requestId } });
      }
      if (requestId === requestNow && statusWas === 'paid' && statusNow === 'approved' && request.status === 'closed' && request.closed_by_payment) {
        await api.object('hr_expense_request').update({ id: requestId, status: 'approved', closed_by_payment: false }, { where: { id: requestId } });
      }
    }
  },
};

export default [expenseReportRules, expenseReportLinesFollow, expenseReportRequestTotals];
