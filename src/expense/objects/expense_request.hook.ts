// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { Hook, HookContext } from '@objectstack/spec/data';
import type { HookApi } from '../../base/objects/_hook-api';

/**
 * The approval decides a travel request (hotcrm#2578), as it decides an
 * expense report (`./expense_report.hook.ts`): submitting starts an approval, which writes
 * Approved or Rejected when the approver decides. A person who sets either
 * status is refused, so nobody approves a trip by editing the record; an
 * administrator may, to repair a request whose approval cannot run, and never
 * their own. Only a draft is given to another traveler, whoever gives it.
 *
 * Only the traveler submits it, and a draft has no approver, as on the report.
 *
 * **An assistant leaves Submitted, Cancelled and Closed to the traveler**
 * (`principalKind: 'agent'`). The rule expects what the platform does on 19.1.0: a call the person
 * confirmed runs as the person, not as the assistant. Should that change, this rule
 * refuses the confirmed action too; `test/expense-assistant-submit.test.ts` then fails.
 *
 * Cancelled and Closed are the traveler's own, one click each
 * (`../actions/expense-request.actions.ts`); the state machine on the object
 * allows them from Approved only. A trip with a paid report is closed and no
 * longer cancelled (#84), for everybody. A payment holds the request first, so one of
 * the same moment is seen.
 *
 * **Closed goes back to Approved with a late report (#56), or when the payment that
 * closed it was marked by mistake (#59), and in no other way.** Submit for a Trip and
 * Undo Mark as Paid make that move as the system; a person is refused,
 * administrators included, who set the other decisions to repair. Nor does a person
 * who is no administrator file a request that is already Closed: a late report
 * would then make it Approved without an approval.
 *
 * The stored request is judged, held until the write is saved, and not
 * `ctx.previous` (#16): a second submit of the same moment, or a change of the
 * plan, would still see a Draft and start a second approval. Both are refused,
 * and on a Submitted request also before its approval has opened, which then
 * locks it. `runAs: 'system'` for that one read, which is keyed to this
 * request's id.
 */
const expenseRequestDecisionGuard: Hook = {
  name: 'expense_request_decision_guard',
  object: 'hr_expense_request',
  events: ['beforeInsert', 'beforeUpdate'],
  priority: 100,
  runAs: 'system',
  refusals: {
    FORBIDDEN: {
      message: 'A travel request is approved or rejected by its approver, under Approvals on the home page, once it is submitted.', status: 403,
      reasons: {
        submit: { message: 'A travel request is submitted by its traveler, and by nobody for them.' },
        own: { message: 'Nobody decides their own travel request, administrators included. Another administrator can make this change.' },
        assistant: { message: 'An assistant does not send a travel request for approval. Its traveler sends it with Submit, on the page of the request.' },
        assistant_cancel: { message: 'An assistant does not cancel a trip. Its traveler does, with Cancel Trip, on the page of the request.' },
        assistant_close: { message: 'An assistant does not close a trip. Its traveler does, with Close Trip, on the page of the request.' },
        reopen: { message: 'A closed travel request goes back to Approved when its traveler submits a late expense for it with Submit for a Trip, or when an administrator undoes the payment that closed it, and in no other way.' },
      },
    },
    RECORD_LOCKED: {
      message: 'This travel request has changed in the meantime, so nothing was saved. Open it again to see where it stands.', status: 409, params: ['name'],
      reasons: {
        in_review: { message: 'Travel request {{name}} has already been submitted and is waiting for approval. Recall it to change it.' },
        not_asked: { message: 'Travel request {{name}} has been submitted, but its approval is not under way. Choose Back to Draft to change it, then submit it again.' },
        owner: { message: 'Travel request {{name}} has been submitted, so it stays with its traveler. Only a draft is given to another person.' },
        under_way: { message: 'Travel request {{name}} was just submitted or decided, so it was not moved back to Draft. Open it again in five minutes.' },
        moved: { message: 'Travel request {{name}} has changed in the meantime, so nothing was saved. Open it again to see where it stands.' },
        paid: { message: 'Travel request {{name}} has an expense report that is already paid, so it can no longer be cancelled. To end the trip, use Close Trip.' },
      },
    },
  },
  description: 'Leave the decision on a travel request to its approval: a person cannot set Approved or Rejected by hand. Only the traveler submits, an assistant leaves submitting, cancelling and closing to them, a draft has no approver, and only a late report, or a payment taken back, sets a closed request back to Approved. A trip with a paid report is closed, not cancelled.',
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
    const { input } = ctx;
    if (!input) return;
    const previous = (ctx.previous ?? {}) as Record<string, unknown>;
    const person = Boolean(ctx.user?.id) && !ctx.session?.isSystem;
    const ADMIN_IDENTITIES = ['platform_admin', 'org_owner', 'org_admin'];
    const admin = ((ctx.session?.positions ?? []) as string[]).some((p) => ADMIN_IDENTITIES.includes(p));
    const status = input.status;
    const api = ctx.api as HookApi | undefined;
    if (ctx.event === 'beforeUpdate' && api && previous.id && (person || status === 'submitted')) {
      const query = { where: { id: String(previous.id) }, fields: ['id', 'status', 'updated_at'], lockRows: true };
      const [stored] = await api.object('hr_expense_request').find(query);
      const now = String(stored?.status ?? previous.status);
      const next = status ?? now;
      // Somebody is asked to approve it, or may be in a moment: an approval is pending, was just decided, or may still be opening.
      const since = new Date(Date.now() - 5 * 60 * 1000);
      const asked = async (changed: unknown): Promise<boolean> => new Date(String(changed)) >= since
        || (await api.object('sys_approval_request').find({
          where: { object_name: 'hr_expense_request', record_id: String(previous.id), $or: [{ status: 'pending' }, { updated_at: { $gte: since.toISOString() } }] },
          fields: ['id'],
          top: 1,
        })).length > 0;
      const late = now !== previous.status && !(now === 'draft' && next === 'draft');
      const sent = person && !admin && now === 'submitted' && next === 'submitted';
      if (late || sent) {
        const title = String(previous.name ?? '');
        if (!late && !(await asked(stored?.updated_at))) {
          throw Object.assign(refuse(
            `Travel request ${title} has been submitted, but its approval is not under way. Choose Back to Draft to change it, then submit it again.`,
            'RECORD_LOCKED',
            409,
          ), { reason: 'not_asked', params: { name: title } });
        }
        throw now === 'submitted'
          ? Object.assign(refuse(
            `Travel request ${title} has already been submitted and is waiting for approval. Recall it to change it.`,
            'RECORD_LOCKED',
            409,
          ), { reason: 'in_review', params: { name: title } })
          : Object.assign(refuse(
            `Travel request ${title} has changed in the meantime, so nothing was saved. Open it again to see where it stands.`,
            'RECORD_LOCKED',
            409,
          ), { reason: 'moved', params: { name: title } });
      }
      if (person && now === 'submitted' && next === 'draft' && await asked(stored?.updated_at)) {
        const title = String(previous.name ?? '');
        throw Object.assign(refuse(
          `Travel request ${title} was just submitted or decided, so it was not moved back to Draft. Open it again in five minutes.`,
          'RECORD_LOCKED',
          409,
        ), { reason: 'under_way', params: { name: title } });
      }
      if (person && now === 'approved' && next === 'cancelled') {
        const paid = await api.object('hr_expense_report').count({ where: { hr_expense_request: String(previous.id), status: 'paid' } });
        if (paid > 0) {
          const title = String(previous.name ?? '');
          throw Object.assign(refuse(
            `Travel request ${title} has an expense report that is already paid, so it can no longer be cancelled. To end the trip, use Close Trip.`,
            'RECORD_LOCKED',
            409,
          ), { reason: 'paid', params: { name: title } });
        }
      }
    }
    if (ctx.event === 'beforeUpdate' && status !== previous.status && (status === 'draft' || status === 'submitted')) input.approver = null;
    if (ctx.event === 'beforeUpdate' && status !== previous.status && status === 'submitted') input.rejection_reason = null;
    if (person && status === 'submitted' && status !== previous.status) {
      const owner = previous.owner_id ?? input.owner_id;
      const ownerId = String((owner && typeof owner === 'object' ? (owner as { id?: unknown }).id : owner) ?? '');
      if (ownerId && ownerId !== String(ctx.user?.id)) {
        throw Object.assign(refuse('A travel request is submitted by its traveler, and by nobody for them.', 'FORBIDDEN', 403), { reason: 'submit' });
      }
    }
    if (person && ctx.session?.principalKind === 'agent' && status !== previous.status) {
      if (status === 'submitted') {
        throw Object.assign(refuse('An assistant does not send a travel request for approval. Its traveler sends it with Submit, on the page of the request.', 'FORBIDDEN', 403), { reason: 'assistant' });
      }
      if (status === 'cancelled') {
        throw Object.assign(refuse('An assistant does not cancel a trip. Its traveler does, with Cancel Trip, on the page of the request.', 'FORBIDDEN', 403), { reason: 'assistant_cancel' });
      }
      if (status === 'closed') {
        throw Object.assign(refuse('An assistant does not close a trip. Its traveler does, with Close Trip, on the page of the request.', 'FORBIDDEN', 403), { reason: 'assistant_close' });
      }
    }
    if (person && previous.status === 'closed' && status === 'approved') {
      throw Object.assign(refuse(
        'A closed travel request goes back to Approved when its traveler submits a late expense for it with Submit for a Trip, or when an administrator undoes the payment that closed it, and in no other way.',
        'FORBIDDEN',
        403,
      ), { reason: 'reopen' });
    }
    const filedClosed = ctx.event === 'beforeInsert' && status === 'closed';
    const idOf = (ref: unknown): string => String((ref && typeof ref === 'object' ? (ref as { id?: unknown }).id : ref) ?? '');
    const me = String(ctx.user?.id ?? '');
    const owners = [previous.owner_id, 'owner_id' in input || previous.id ? input.owner_id : me].map(idOf);
    const decides = (status === 'approved' || status === 'rejected' || filedClosed) && status !== previous.status;
    if (ctx.event === 'beforeUpdate' && person && previous.status !== 'draft' && 'owner_id' in input && owners[1] !== owners[0]) {
      const title = String(previous.name ?? '');
      throw Object.assign(refuse(
        `Travel request ${title} has been submitted, so it stays with its traveler. Only a draft is given to another person.`,
        'RECORD_LOCKED',
        409,
      ), { reason: 'owner', params: { name: title } });
    }
    if (person && admin && decides && owners.includes(me)) {
      throw Object.assign(refuse(
        'Nobody decides their own travel request, administrators included. Another administrator can make this change.',
        'FORBIDDEN',
        403,
      ), { reason: 'own' });
    }
    if (person && decides) {
      if (!admin) {
        throw refuse(
          'A travel request is approved or rejected by its approver, under Approvals on the home page, once it is submitted.',
          'FORBIDDEN',
          403,
        );
      }
    }
  },
};

/**
 * Only a draft travel request is deleted (seat order 2026-11-17, no card). A
 * request that has been sent is a record of the trip: its approval, its
 * reports and the amounts they read hang off it. Calling a trip off is
 * Cancel Trip (`../actions/expense-request.actions.ts`), which keeps it; a
 * rejected request goes back to Draft to be corrected, and can be deleted
 * there.
 *
 * Before this a Closed request with a paid report deleted (200) and left the
 * report holding the deleted id (that dangling reference is the platform's,
 * objectstack#34899); an Approved request with a report in approval was
 * refused only by accident, naming the report. This rule stops the shipped
 * path before either.
 *
 * Judged on a person's delete, on the stored request, held: one that is sent
 * in the same moment stays. An administrator may, to repair, as on the
 * expense report (`./expense_report.hook.ts`).
 */
const expenseRequestDeleteGuard: Hook = {
  name: 'expense_request_delete_guard',
  object: 'hr_expense_request',
  events: ['beforeDelete'],
  priority: 100,
  runAs: 'system',
  refusals: {
    RECORD_LOCKED: {
      message: 'Only a draft travel request can be deleted. To call off an approved trip, use Cancel Trip.',
      status: 409,
      params: ['name'],
      reasons: {
        submitted: { message: 'Only a draft travel request can be deleted. Travel request {{name}} is waiting for approval; once it is approved, Cancel Trip calls it off.' },
        approved: { message: 'Only a draft travel request can be deleted. Travel request {{name}} is approved; to call the trip off, use Cancel Trip.' },
        rejected: { message: 'Only a draft travel request can be deleted. Travel request {{name}} was rejected; move it back to Draft to correct or delete it.' },
        cancelled: { message: 'Only a draft travel request can be deleted. Travel request {{name}} is cancelled, and stays on record.' },
        closed: { message: 'Only a draft travel request can be deleted. Travel request {{name}} is closed, and stays on record with its reports.' },
      },
    },
  },
  description: 'Let a person delete a travel request only while it is a draft; a sent request stays on record, and Cancel Trip calls an approved one off.',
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
    const person = Boolean(ctx.user?.id) && !ctx.session?.isSystem;
    if (!person) return;
    const ADMIN_IDENTITIES = ['platform_admin', 'org_owner', 'org_admin'];
    const admin = ((ctx.session?.positions ?? []) as string[]).some((p) => ADMIN_IDENTITIES.includes(p));
    const previous = (ctx.previous ?? {}) as Record<string, unknown>;
    const api = ctx.api as HookApi | undefined;
    const query = { where: { id: String(previous.id ?? '') }, fields: ['id', 'status'], lockRows: true };
    const [stored] = api && previous.id ? await api.object('hr_expense_request').find(query) : [];
    const status = String((stored ?? previous).status ?? 'draft');
    if (status === 'draft' || (admin && status === previous.status)) return;
    const name = String(previous.name ?? '');
    const MESSAGES: Record<string, string> = {
      submitted: `Only a draft travel request can be deleted. Travel request ${name} is waiting for approval; once it is approved, Cancel Trip calls it off.`,
      approved: `Only a draft travel request can be deleted. Travel request ${name} is approved; to call the trip off, use Cancel Trip.`,
      rejected: `Only a draft travel request can be deleted. Travel request ${name} was rejected; move it back to Draft to correct or delete it.`,
      cancelled: `Only a draft travel request can be deleted. Travel request ${name} is cancelled, and stays on record.`,
      closed: `Only a draft travel request can be deleted. Travel request ${name} is closed, and stays on record with its reports.`,
    };
    const known = status in MESSAGES;
    throw Object.assign(refuse(
      known ? MESSAGES[status]! : 'Only a draft travel request can be deleted. To call off an approved trip, use Cancel Trip.',
      'RECORD_LOCKED',
      409,
    ), known ? { reason: status, params: { name } } : { params: { name } });
  },
};

/**
 * A trip that is cancelled says so on each of its reports (#119), so whoever decides or pays
 * one reads it, whether or not they may open the request. Nothing is refused: a ticket that is
 * not refunded is still paid back. A Draft is told too, so its traveler reads it before sending
 * it again.
 *
 * `expense_report_rules` says it on a report that is sent after the trip was cancelled. Both hold
 * the request first, so of a sending and a cancelling of the same moment the second one sees the first.
 *
 * `runAs: 'system'`: the field is read-only to people, and the lock of a pending approval lets
 * the system through. Keyed to this request's id.
 */
const expenseRequestCancelledSign: Hook = {
  name: 'expense_request_cancelled_sign',
  object: 'hr_expense_request',
  events: ['afterUpdate'],
  priority: 110,
  runAs: 'system',
  description: 'Say on every expense report of a travel request that the trip was cancelled.',
  handler: async (ctx: HookContext) => {
    const api = ctx.api as HookApi | undefined;
    const previous = (ctx.previous ?? {}) as Record<string, unknown>;
    if (!api || !previous.id || ctx.input?.status !== 'cancelled' || previous.status === 'cancelled') return;
    const reports = await api.object('hr_expense_report').find({ where: { hr_expense_request: String(previous.id) }, fields: ['id'], top: 500 });
    for (const { id } of reports) {
      await api.object('hr_expense_report').update({ id: String(id), request_cancelled: true }, { where: { id: String(id) } });
    }
  },
};

export default [expenseRequestDecisionGuard, expenseRequestDeleteGuard, expenseRequestCancelledSign];
