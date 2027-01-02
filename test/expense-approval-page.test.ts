// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { describe, it, expect, beforeAll } from 'vitest';
import type { VerifyStack } from '@objectstack/verify';
import { packageStacks } from '../objectstack.composition';
import { hothrStack, quiet, signUpPerson, systemUpdate, type Person } from './helpers/verify-stack';

type Rec = Record<string, any>;

/**
 * ═══ What an approver is told of the trip, and what comes back to the employee (#54) ═══
 *
 * The approval page shows the values that the approval copied when it started, so the amount
 * reported for the trip has to be in the write that submits the report.
 */
const stack = (packageStacks as Rec[]).find((s) => s.manifest?.id === 'app.objectstack.hothr.expense')!;
const objectNamed = (name: string): Rec => (stack.objects as Rec[]).find((o) => o.name === name)!;
const report = objectNamed('hr_expense_report');
const request = objectNamed('hr_expense_request');
const source = (rule: unknown): unknown => (rule as Rec | undefined)?.source;

describe('the forms and the button of the page', () => {
  it('Status is offered in neither form, and a report with no trip has no heading for one', () => {
    for (const object of [report, request]) expect(object.fields.status.uiReadonly, object.name).toBe(true);
    const trip = (report.fieldGroups as Rec[]).find((g) => g.key === 'trip')!;
    expect(source(trip.visibleWhen)).toContain('record.hr_expense_request');
  });

  // The approval page draws the fields by group and in the order of the object.
  it('Trip Cancelled stands right after the two amounts, and not with the trip at the end (#149)', () => {
    const first = Object.keys(report.fields).filter((f) => report.fields[f].group === 'basic');
    expect((report.fieldGroups as Rec[])[0]!.key).toBe('basic');
    expect(first.slice(first.indexOf('total_amount'), first.indexOf('total_amount') + 3)).toEqual(['total_amount', 'reimbursable_amount', 'request_cancelled']);
  });

  it('the page\'s button is the next step, Back to Draft after a rejection included', () => {
    expect(report.actionLayout.record.pinned).toEqual(['submit_expense_report', 'reopen_expense_report', 'mark_expense_report_paid']);
    expect(request.actionLayout.record.pinned).toEqual(['submit_expense_request', 'reopen_expense_request']);
  });
});

describe('sent, decided and sent again', { timeout: 30_000 }, () => {
  let verify: VerifyStack;
  let traveler: Person;
  let manager: Person;
  let finance: Person;
  let accountant: Person;
  let made = 0;

  beforeAll(async () => {
    verify = await hothrStack();
    traveler = await signUpPerson(verify, 'traveler@approval-page.test', { name: 'Page Traveler', positions: ['hr_employee'] });
    manager = await signUpPerson(verify, 'manager@approval-page.test', { name: 'Page Manager', positions: ['hr_employee'] });
    finance = await signUpPerson(verify, 'finance@approval-page.test', { name: 'Page Finance', positions: ['hr_finance_manager'] });
    accountant = await signUpPerson(verify, 'accountant@approval-page.test', { name: 'Page Accountant', positions: ['hr_expense_accountant'] });
    await systemUpdate(verify, 'sys_user', { id: traveler.id, manager_id: manager.id });
  }, 120_000);

  const call = async (who: Person, method: string, path: string, body?: unknown): Promise<{ status: number; body: Rec }> => {
    const res = await verify.apiAs(who.token, method, path, body as Rec);
    return { status: res.status, body: ((await res.json().catch(() => ({}))) ?? {}) as Rec };
  };
  const row = async (object: string, id: string): Promise<Rec> => (await verify.rows(object, { id }))[0]!;
  /** What the approval page shows `who`: the open approval of the record, as the server answers it. */
  const asked = async (who: Person, record: string): Promise<Rec> => {
    const [open] = await verify.rows('sys_approval_request', { record_id: record, status: 'pending' });
    const { status, body } = await call(who, 'GET', `/approvals/requests/${open!.id}`);
    expect(status).toBe(200);
    return (body.data?.request ?? body.request ?? body.data ?? body) as Rec;
  };
  const decide = async (who: Person, record: string, decision: 'approve' | 'reject' | 'recall', comment?: string): Promise<void> => {
    const [open] = await verify.rows('sys_approval_request', { record_id: record, status: 'pending' });
    const { status, body } = await call(who, 'POST', `/approvals/requests/${open!.id}/${decision}`, { comment });
    expect(status, JSON.stringify(body)).toBe(200);
  };
  const press = (who: Person, object: string, button: string, id: string): Promise<unknown> =>
    verify.actions.run(object, button, { as: who.token, recordId: id });
  const draftTrip = async (estimate: number): Promise<string> => (await verify.hooks.run('hr_expense_request', 'insert', {
    name: `Visit ${++made}`, destination: 'Beijing', start_date: '2026-12-01', end_date: '2026-12-03', estimated_amount: estimate,
  }, { as: traveler.token })).id;
  const approvedTrip = async (estimate: number): Promise<string> => {
    const id = await draftTrip(estimate);
    await press(traveler, 'hr_expense_request', 'submit_expense_request', id);
    await decide(manager, id, 'approve');
    return id;
  };
  const sent = async (amounts: number[], trip?: string): Promise<string> => {
    const ids: string[] = [];
    for (const amount of amounts) {
      ids.push((await verify.hooks.run('hr_expense', 'insert', {
        name: `Hotel ${++made}`, expense_date: '2026-12-02', category: 'lodging', amount, merchant: 'Hotel Blue',
      }, { as: traveler.token })).id);
    }
    const action = trip ? 'submit_trip_for_reimbursement' : 'submit_for_reimbursement';
    const { reports } = (await verify.actions.run('hr_expense', action, {
      as: traveler.token, params: { _selectedIds: ids, ...(trip && { hr_expense_request: trip }) },
    })) as Rec;
    return reports[0];
  };
  const trips = (r: Rec): unknown[] => [r.request_reported_amount ?? null, r.request_over_estimate ?? null];

  it('a report over its estimate says so from the start, to the manager and to the Finance Manager', async () => {
    const id = await sent([1900.1, 800.25], await approvedTrip(2600));
    expect((await row('hr_expense_report', id)).request_reported_amount).toBe(2700.35);
    expect(trips((await asked(manager, id)).payload)).toEqual([2700.35, true]);
    await decide(manager, id, 'approve');
    expect(trips((await asked(finance, id)).payload)).toEqual([2700.35, true]);
  });

  it('counts the trip\'s other reports that are in review, approved or paid, and never this one twice', async () => {
    const trip = await approvedTrip(1000);
    const first = await sent([300], trip);
    expect(trips((await asked(manager, first)).payload)).toEqual([300, false]);
    const second = await sent([800], trip);
    expect(trips((await asked(manager, second)).payload)).toEqual([1100, true]);
    // The copy of the first stays as it was sent; the report itself, which the page shows beside it, is kept.
    expect(trips((await asked(manager, first)).payload)).toEqual([300, false]);
    expect((await row('hr_expense_report', first)).request_reported_amount).toBe(1100);

    await decide(traveler, second, 'recall');
    expect((await row('hr_expense_report', first)).request_reported_amount, 'recalled').toBe(300);
    await press(traveler, 'hr_expense_report', 'submit_expense_report', second);
    expect(trips((await asked(manager, second)).payload), 'sent again').toEqual([1100, true]);

    await decide(manager, first, 'reject', 'Not this one.');
    expect((await row('hr_expense_report', second)).request_reported_amount, 'the other one rejected').toBe(800);
    await press(traveler, 'hr_expense_report', 'reopen_expense_report', first);
    expect((await call(traveler, 'DELETE', `/data/hr_expense_report/${first}`)).status).toBe(200);
    expect((await row('hr_expense_report', second)).request_reported_amount, 'the other one deleted').toBe(800);
    await decide(traveler, second, 'recall');
    await press(traveler, 'hr_expense_report', 'submit_expense_report', second);
    expect(trips((await asked(manager, second)).payload)).toEqual([800, false]);
  });

  it('counts a paid report of the trip, and no rejected one', async () => {
    const trip = await approvedTrip(1000);
    const [paid, rejected, last] = [await sent([300], trip), await sent([50], trip), await sent([800], trip)];
    await decide(traveler, last, 'recall'); // a Draft keeps the trip open when the other one is paid
    await decide(manager, paid, 'approve');
    await verify.actions.run('hr_expense_report', 'mark_expense_report_paid', {
      as: accountant.token, recordId: paid, params: { payment_date: '2026-12-10', payment_reference: 'TRF-1' },
    });
    await decide(manager, rejected, 'reject', 'Not this one.');
    expect([(await row('hr_expense_report', paid)).status, (await row('hr_expense_report', rejected)).status]).toEqual(['paid', 'rejected']);
    await press(traveler, 'hr_expense_report', 'submit_expense_report', last);
    expect(trips((await asked(manager, last)).payload)).toEqual([1100, true]);
  });

  it('adds up to whole cents', async () => {
    const trip = await approvedTrip(1000);
    await sent([0.1], trip);
    expect(trips((await asked(manager, await sent([0.2], trip))).payload)).toEqual([0.3, false]);
  });

  it('a report with no trip carries no amount of one', async () => {
    expect(trips((await asked(manager, await sent([70]))).payload)).toEqual([null, null]);
  });

  describe('the trip was cancelled (#119)', () => {
    const cancel = (trip: string): Promise<unknown> => press(traveler, 'hr_expense_request', 'cancel_expense_request', trip);
    const pay = (id: string): Promise<unknown> => verify.actions.run('hr_expense_report', 'mark_expense_report_paid', {
      as: accountant.token, recordId: id, params: { payment_date: '2026-12-10' },
    });
    const says = async (who: Person, id: string): Promise<unknown> =>
      (await call(who, 'GET', `/data/hr_expense_report/${id}`)).body.record.request_cancelled ?? null;

    it('a recalled report is sent again all the same: its traveler, its approvers and the accountant read it', async () => {
      const trip = await approvedTrip(1000);
      const id = await sent([2500], trip);
      expect((await asked(manager, id)).payload.request_cancelled ?? null).toBeNull();
      await decide(traveler, id, 'recall');
      await cancel(trip);
      expect(await says(traveler, id), 'before it is sent again').toBe(true);
      await press(traveler, 'hr_expense_report', 'submit_expense_report', id);
      expect((await asked(manager, id)).payload.request_cancelled, 'the approval page').toBe(true);
      expect(await says(manager, id)).toBe(true);
      await decide(manager, id, 'approve');
      expect((await asked(finance, id)).payload.request_cancelled).toBe(true);
      await decide(finance, id, 'approve');
      expect(await says(accountant, id)).toBe(true);
      await pay(id);
      expect(await row('hr_expense_report', id)).toMatchObject({ status: 'paid', request_cancelled: true });
      expect((await row('hr_expense_request', trip)).status, 'the payment does not close it').toBe('cancelled');
    });

    it('every report that is there when the trip is cancelled says so, and keeps its status and approval', async () => {
      const trip = await approvedTrip(1000);
      const [waiting, approved, rejected] = [await sent([100], trip), await sent([200], trip), await sent([300], trip)];
      await decide(manager, approved, 'approve');
      await decide(manager, rejected, 'reject', 'Not this one.');
      const other = await sent([50], await approvedTrip(1000));
      await cancel(trip);
      for (const [id, status] of [[waiting, 'submitted'], [approved, 'approved'], [rejected, 'rejected']] as const) {
        expect(await row('hr_expense_report', id)).toMatchObject({ status, request_cancelled: true });
      }
      // The approval keeps what was sent; its page shows the value of the report beside it, as Changed.
      expect((await asked(manager, waiting)).payload.request_cancelled ?? null).toBeNull();
      expect(await says(manager, waiting)).toBe(true);
      await decide(manager, waiting, 'approve');
      await pay(waiting);
      expect((await row('hr_expense_report', waiting)).status).toBe('paid');
      await press(traveler, 'hr_expense_report', 'reopen_expense_report', rejected);
      expect(await says(traveler, rejected)).toBe(true);
      expect(await says(traveler, other), 'a report of another trip').toBeNull();
    });

    it('a draft that was not told, as its trip was cancelled before the update, says it once it is sent', async () => {
      const trip = await approvedTrip(1000);
      const id = await sent([100], trip);
      await decide(traveler, id, 'recall');
      await cancel(trip);
      await systemUpdate(verify, 'hr_expense_report', { id, request_cancelled: null });
      await press(traveler, 'hr_expense_report', 'submit_expense_report', id);
      expect((await asked(manager, id)).payload.request_cancelled).toBe(true);
      expect(await says(manager, id)).toBe(true);
    });

    it('a trip that is closed, and a report with no trip, say nothing', async () => {
      const trip = await approvedTrip(1000);
      const ids = [await sent([100], trip), await sent([100])];
      await press(traveler, 'hr_expense_request', 'close_expense_request', trip);
      for (const id of ids) expect((await row('hr_expense_report', id)).request_cancelled ?? null).toBeNull();
    });

    it('nobody writes it by hand', async () => {
      const trip = await approvedTrip(1000);
      const id = await sent([100], trip);
      await decide(traveler, id, 'recall');
      await call(traveler, 'PATCH', `/data/hr_expense_report/${id}`, { request_cancelled: true });
      expect((await row('hr_expense_report', id)).request_cancelled ?? null).toBeNull();
      await cancel(trip);
      for (const who of [traveler.token, await verify.signIn()]) {
        await verify.apiAs(who, 'PATCH', `/data/hr_expense_report/${id}`, { request_cancelled: false });
        expect((await row('hr_expense_report', id)).request_cancelled).toBe(true);
      }
    });

    it('is shown on the page only then, and in the window and the list an accountant pays from', () => {
      expect(source(report.fields.request_cancelled.visibleWhen)).toBe('has(record.request_cancelled) && record.request_cancelled == true');
      const button = (stack.actions as Rec[]).find((a) => a.name === 'mark_expense_report_paid')!;
      expect(button.params).toContainEqual(expect.objectContaining({ field: 'request_cancelled', defaultFromRow: true, carryOver: true }));
      const lists = (stack.views as Rec[]).flatMap((v) => Object.values((v.listViews ?? {}) as Rec)) as Rec[];
      expect(lists.find((v) => v.name === 'expense_reports_to_pay')!.columns).toContainEqual(expect.objectContaining({ field: 'request_cancelled' }));
    });
  });

  it.each(['hr_expense_report', 'hr_expense_request'])('Back to Draft frees one whose approval never opened, and takes none away from its approver: %s', async (object) => {
    const button = object === 'hr_expense_report' ? 'reopen_expense_report' : 'reopen_expense_request';
    let id: string;
    if (object === 'hr_expense_report') id = await sent([60]);
    else {
      id = await draftTrip(700);
      await press(traveler, object, 'submit_expense_request', id);
    }
    await expect(press(traveler, object, button, id), 'it waits for its approver').rejects.toMatchObject({ code: 'RECORD_LOCKED' });
    expect((await row(object, id)).status).toBe('submitted');

    // As a server leaves it that stops after the save and before the approval.
    const [open] = await verify.rows('sys_approval_request', { record_id: id, status: 'pending' });
    const ql = verify.kernel.getService<Rec>('objectql');
    for (const part of ['sys_approval_action', 'sys_approval_approver']) {
      await ql.delete(part, { where: { request_id: open!.id }, multi: true, context: { isSystem: true } });
    }
    await ql.delete('sys_approval_request', { where: { id: open!.id }, context: { isSystem: true } });
    await expect(press(traveler, object, button, id), 'its approval may still be opening').rejects.toMatchObject({ code: 'RECORD_LOCKED' });
    await quiet(verify, object, id);
    await press(traveler, object, button, id);
    expect((await row(object, id)).status).toBe('draft');
    await press(traveler, object, object === 'hr_expense_report' ? 'submit_expense_report' : 'submit_expense_request', id);
    expect(await verify.rows('sys_approval_request', { record_id: id, status: 'pending' })).toHaveLength(1);
  });

  it('Back to Draft is offered to the owner on Rejected and on Submitted', () => {
    for (const name of ['reopen_expense_report', 'reopen_expense_request']) {
      expect(source((stack.actions as Rec[]).find((a) => a.name === name)!.visible), name).toBe(
        'has(record.status) && (record.status == "rejected" || record.status == "submitted") && has(record.owner_id) && record.owner_id == current_user.id');
    }
  });

  describe('the reason of a rejection', () => {
    const REASON = 'Not a business expense: please take the headphones off.';

    it('by the manager, and by the Finance Manager after the manager agreed, stands on the report until it is sent again', async () => {
      const small = await sent([320]);
      const large = await sent([2700]);
      await decide(manager, large, 'approve', 'Fine with me.');
      for (const [id, who] of [[small, manager], [large, finance]] as const) {
        await decide(who, id, 'reject', REASON);
        expect((await call(traveler, 'GET', `/data/hr_expense_report/${id}`)).body.record).toMatchObject({ status: 'rejected', rejection_reason: REASON });
        await press(traveler, 'hr_expense_report', 'reopen_expense_report', id);
        expect(await row('hr_expense_report', id), 'still there to correct the report by').toMatchObject({ status: 'draft', rejection_reason: REASON });
        await press(traveler, 'hr_expense_report', 'submit_expense_report', id);
        expect((await row('hr_expense_report', id)).rejection_reason ?? null).toBeNull();
      }
      // The second rejection is the one that is read, not the first.
      await decide(manager, small, 'reject', 'Still on it.');
      expect((await row('hr_expense_report', small)).rejection_reason).toBe('Still on it.');
    });

    it('stands on the travel request, which has a Back to Draft of its own for its traveler alone', async () => {
      const id = await draftTrip(9000);
      await expect(press(traveler, 'hr_expense_request', 'submit_expense_request', id)).resolves.toBeTruthy();
      await decide(manager, id, 'reject', 'Too expensive.');
      expect((await call(traveler, 'GET', `/data/hr_expense_request/${id}`)).body.record).toMatchObject({ status: 'rejected', rejection_reason: 'Too expensive.' });
      await press(manager, 'hr_expense_request', 'reopen_expense_request', id).catch(() => undefined);
      expect((await row('hr_expense_request', id)).status, 'not the approver\'s step').toBe('rejected');
      await press(traveler, 'hr_expense_request', 'reopen_expense_request', id);
      expect(await row('hr_expense_request', id)).toMatchObject({ status: 'draft', rejection_reason: 'Too expensive.' });
      await press(traveler, 'hr_expense_request', 'submit_expense_request', id);
      expect((await row('hr_expense_request', id)).rejection_reason ?? null).toBeNull();
    });

    it.each(['hr_expense_report', 'hr_expense_request'])('is what was written with the rejection, and not with the handover before it: %s', async (object) => {
      const id = object === 'hr_expense_report' ? await sent([50]) : await draftTrip(700);
      if (object === 'hr_expense_request') await press(traveler, object, 'submit_expense_request', id);
      const [open] = await verify.rows('sys_approval_request', { record_id: id, status: 'pending' });
      const handed = await call(manager, 'POST', `/approvals/requests/${open!.id}/reassign`, { to: finance.id, comment: 'Please decide this one.' });
      expect(handed.status, JSON.stringify(handed.body)).toBe(200);
      await decide(finance, id, 'reject', REASON);
      expect(await row(object, id)).toMatchObject({ status: 'rejected', rejection_reason: REASON });
    });

    it('is a field of the page only when there is one', () => {
      for (const object of [report, request]) {
        expect(source(object.fields.rejection_reason.visibleWhen), object.name).toBe(
          'has(record.rejection_reason) && record.rejection_reason != null && record.rejection_reason != ""');
      }
    });

    it('has to be given, and nobody else writes one', async () => {
      const id = await sent([50]);
      const [open] = await verify.rows('sys_approval_request', { record_id: id, status: 'pending' });
      expect((await call(manager, 'POST', `/approvals/requests/${open!.id}/reject`, {})).status).toBe(400);
      expect((await row('hr_expense_report', id)).status).toBe('submitted');
      await decide(traveler, id, 'recall');
      await call(traveler, 'PATCH', `/data/hr_expense_report/${id}`, { rejection_reason: 'mine' });
      expect((await row('hr_expense_report', id)).rejection_reason ?? null).toBeNull();
    });
  });
});
