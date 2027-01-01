// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import { describe, it, expect, beforeAll } from 'vitest';
import type { VerifyStack } from '@objectstack/verify';
import { packageStacks } from '../objectstack.composition';
import { hothrStack, signUpPerson, systemUpdate, type Person } from './helpers/verify-stack';

type Rec = Record<string, any>;

/**
 * ═══ What an approver decides on, and what comes back to the employee (#54) ═══
 *
 * The approval page draws the lists that a field group places, with the columns of the object's
 * `relatedLists`, and the values the approval copied when it started. The same group puts the list
 * into the report's edit form, where a grid would delete expenses: it is locked there.
 */
const stack = (packageStacks as Rec[]).find((s) => s.manifest?.id === 'app.objectstack.hothr.expense')!;
const objectNamed = (name: string): Rec => (stack.objects as Rec[]).find((o) => o.name === name)!;
const report = objectNamed('hr_expense_report');
const request = objectNamed('hr_expense_request');
const source = (rule: unknown): unknown => (rule as Rec | undefined)?.source;

describe('the approval page lists the expenses, and the edit form cannot delete one', () => {
  it('a group of the report places its expenses, and a phone shows what, how much, where and what for first', () => {
    expect((report.fieldGroups as Rec[]).filter((g) => g.relatedList).map((g) => [g.label, g.relatedList])).toEqual([['Expenses', 'hr_expense']]);
    expect((report.relatedLists as unknown[])[0]).toEqual({
      list: 'hr_expense', columns: ['name', 'amount', 'merchant', 'category', 'expense_date', 'paid_by', 'review_notes'],
    });
  });

  it('the form locks the list on every status, and leaves a person the fields that are theirs', () => {
    expect(source(report.uiReadonlyWhen)).toBe('true');
    const fields = Object.entries(report.fields as Rec);
    const open = fields.filter(([, f]) => source(f.uiReadonlyWhen) === 'false').map(([name]) => name);
    expect(open.sort()).toEqual(['customer', 'description', 'name', 'review_notes']);
  });

  it('Status is offered in neither form, and a report with no trip has no heading for one', () => {
    for (const object of [report, request]) expect(object.fields.status.uiReadonly, object.name).toBe(true);
    const trip = (report.fieldGroups as Rec[]).find((g) => g.key === 'trip')!;
    expect(source(trip.visibleWhen)).toContain('record.hr_expense_request');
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
  let made = 0;

  beforeAll(async () => {
    verify = await hothrStack();
    traveler = await signUpPerson(verify, 'traveler@approval-page.test', { name: 'Page Traveler', positions: ['hr_employee'] });
    manager = await signUpPerson(verify, 'manager@approval-page.test', { name: 'Page Manager', positions: ['hr_employee'] });
    finance = await signUpPerson(verify, 'finance@approval-page.test', { name: 'Page Finance', positions: ['hr_finance_manager'] });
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

  it('adds up to whole cents', async () => {
    const trip = await approvedTrip(1000);
    await sent([0.1], trip);
    expect(trips((await asked(manager, await sent([0.2], trip))).payload)).toEqual([0.3, false]);
  });

  it('a report with no trip carries no amount of one', async () => {
    expect(trips((await asked(manager, await sent([70]))).payload)).toEqual([null, null]);
  });

  it('the approver reads the expenses of the report over the API as well, and somebody else reads neither', async () => {
    const id = await sent([10, 20]);
    const stranger = await signUpPerson(verify, 'stranger@approval-page.test', { name: 'Page Stranger', positions: ['hr_employee'] });
    const read = async (who: Person): Promise<number> => {
      const { status, body } = await call(who, 'POST', '/data/hr_expense/query', { where: { hr_expense_report: id } });
      expect(status).toBe(200);
      return ((body.records ?? body.data?.records) as Rec[]).length;
    };
    expect([await read(manager), await read(finance), await read(stranger)]).toEqual([2, 2, 0]);
    const [open] = await verify.rows('sys_approval_request', { record_id: id, status: 'pending' });
    expect((await call(stranger, 'GET', `/approvals/requests/${open!.id}`)).status).toBe(404);
  });

  it('a save of the report\'s form changes the report and never an expense, also when it carries a deletion', async () => {
    const id = await sent([30, 40]);
    await decide(traveler, id, 'recall');
    const [line] = await verify.rows('hr_expense', { hr_expense_report: id });
    const title = { object: 'hr_expense_report', action: 'update', id, data: { name: 'Renamed' } };
    const refused = await call(traveler, 'POST', '/batch', { operations: [title, { object: 'hr_expense', action: 'delete', id: line!.id }] });
    expect([refused.status, refused.body.code]).toEqual([405, 'OBJECT_API_METHOD_NOT_ALLOWED']);
    expect((await row('hr_expense_report', id)).name).toBe('2026-12-02');
    expect((await call(traveler, 'POST', '/batch', { operations: [title] })).status).toBe(200);
    expect(await row('hr_expense_report', id)).toMatchObject({ name: 'Renamed', total_amount: 70 });
    expect(await verify.rows('hr_expense', { hr_expense_report: id })).toHaveLength(2);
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
