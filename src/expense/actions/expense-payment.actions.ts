// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import type { Action } from '@objectstack/spec/ui';
import { P } from '@objectstack/spec';

/**
 * Mark several expense reports as paid (#59): the selection bar of Reports to
 * Pay (`../views/expense_report.view.ts`), one date and one reference for all.
 * Who may, and what it records, is Mark as Paid (`./expense.actions.ts`).
 *
 * **All or none.** The reports are held and judged in one transaction before the
 * first is written. One that was paid in the meantime refuses them all, and the
 * answer names each report that stood in the way.
 *
 * **Held in the order of every write** (#16): the travel requests, then the
 * reports, each sorted by id, so two accountants with overlapping selections wait
 * for each other and neither is stopped by the database.
 *
 * PLATFORM-GAP objectstack-ai/objectstack (card to be filed): the dialog of a selection says how many
 * reports it marks and cannot say what they come to, as `confirmText` holds no sum
 * of the selected records. Until it does, the answer says the total.
 * PLATFORM-GAP objectstack-ai/objectstack (card to be filed): a date there cannot start as today, so
 * Paid On may stay empty and is then today.
 */
export const MarkExpenseReportsPaidAction: Action = {
  name: 'mark_expense_reports_paid',
  label: 'Mark as Paid',
  objectName: 'hr_expense_report',
  icon: 'banknote',
  type: 'script',
  execution: 'aggregate',
  body: {
    language: 'js',
    source: `
      const positions = (ctx.session && Array.isArray(ctx.session.positions)) ? ctx.session.positions : [];
      const ALLOWED = ['hr_expense_accountant', 'platform_admin', 'org_owner', 'org_admin'];
      if (!positions.some((p) => ALLOWED.includes(p))) {
        throw Object.assign(new Error('mark_expense_reports_paid: the caller is no expense accountant'), { code: 'FORBIDDEN' });
      }
      const ids = [...new Set((Array.isArray(input._selectedIds) ? input._selectedIds : []).map(String))].sort();
      if (!ids.length) {
        throw Object.assign(new Error('mark_expense_reports_paid: nothing was selected'), { code: 'VALIDATION_FAILED', reason: 'nothing_selected' });
      }
      const day = input.payment_date ? String(input.payment_date).slice(0, 10) : new Date().toISOString().slice(0, 10);
      const latest = new Date(Date.now() + 14 * 60 * 60 * 1000).toISOString().slice(0, 10);
      if (day > latest) {
        throw Object.assign(new Error('mark_expense_reports_paid: the payment date is in the future'), { code: 'VALIDATION_FAILED', reason: 'future_date' });
      }
      const reference = input.payment_reference ? String(input.payment_reference) : null;
      const refOf = (v) => (v && typeof v === 'object' ? String(v.id || '') : String(v || ''));
      // One read holds 500 records at most, in the order of their ids.
      const read = async (object, all, query) => {
        const rows = [];
        for (let i = 0; i < all.length; i += 500) {
          rows.push(...await ctx.api.object(object).find({ where: { id: { $in: all.slice(i, i + 500) } }, top: 500, ...query }));
        }
        return rows;
      };
      let cents = 0;
      await ctx.api.transaction(async () => {
        const seen = await read('hr_expense_report', ids, { fields: ['id', 'hr_expense_request'] });
        const trips = [...new Set(seen.map((r) => refOf(r.hr_expense_request)).filter(Boolean))].sort();
        await read('hr_expense_request', trips, { fields: ['id'], lockRows: true });
        const held = new Map();
        for (const r of await read('hr_expense_report', ids, { fields: ['id', 'name', 'report_number', 'status', 'reimbursable_amount'], lockRows: true })) {
          held.set(String(r.id), r);
        }
        const problems = [];
        let gone = 0;
        for (const id of ids) {
          const r = held.get(id);
          if (!r) { gone++; continue; }
          const params = { number: String(r.report_number || ''), name: String(r.name || '') };
          if (r.status === 'paid') problems.push({ reason: 'already_paid', params: params });
          else if (r.status !== 'approved') problems.push({ reason: 'not_approved', params: params });
          cents += Math.round(Number(r.reimbursable_amount || 0) * 100);
        }
        if (gone) problems.push({ reason: 'gone', params: { count: gone } });
        if (problems.length) {
          throw Object.assign(new Error('mark_expense_reports_paid: the selection was refused'), { code: 'CONFLICT', reasons: problems });
        }
        for (const id of ids) {
          await ctx.api.object('hr_expense_report').update({ id: id, status: 'paid', payment_date: day, payment_reference: reference }, { where: { id: id } });
        }
      }, { require: true });
      return { count: ids.length, total: cents / 100, payment_date: day };
    `,
    capabilities: ['api.read', 'api.write', 'api.transaction'],
    timeoutMs: 30000,
  },
  refusals: {
    FORBIDDEN: {
      message: 'Only an expense accountant marks an expense report as paid, once it is approved.',
      status: 403,
    },
    VALIDATION_FAILED: {
      message: 'Nothing was marked as paid.',
      status: 400,
      reasons: {
        nothing_selected: { message: 'Select the expense reports to mark as paid.' },
        future_date: { message: 'Paid On cannot be in the future. Enter the day the payment was made.' },
      },
    },
    CONFLICT: {
      message: 'Nothing was marked as paid.',
      status: 409,
      params: ['number', 'name', 'count'],
      reasons: {
        already_paid: { message: 'Expense report {{number}} ({{name}}) is already paid.' },
        not_approved: { message: 'Expense report {{number}} ({{name}}) is not approved.' },
        gone: { message: 'Selected reports that no longer exist: {{count}}.' },
      },
    },
  },
  params: [
    { name: 'payment_date', label: 'Paid On', type: 'date', required: false, helpText: 'Leave it empty for today.' },
    { name: 'payment_reference', label: 'Payment Reference', type: 'text', required: false },
  ],
  // The selection bar names it in its own `bulkActionDefs`.
  locations: [],
  variant: 'primary',
  visible: P`has(record.status) && record.status == "approved"
    && "hr_expense_accountant" in current_user.positions`,
  successMessage: 'Reports marked as paid: {{ result.count }}. Total to pay back: {{ result.total | number:2 }}.',
  refreshAfter: true,
};

/**
 * Take a wrong Mark as Paid back (#59): the report is Approved again and waits in
 * Reports to Pay. Paid On and Payment Reference are emptied; the history keeps
 * them, and who took the mark back.
 *
 * **An administrator only**, in the button, in the body, and in
 * `expense_report_rules` for every other way to write the record. However long ago
 * the payment was: a mistake does not become right with time.
 *
 * **Its trip.** `expense_report_request_totals` sets the travel request back to
 * Approved when a payment had closed it, also when that was the payment of another
 * report: a trip with an unpaid report would not have closed. One that was closed by hand stays Closed.
 */
export const UndoExpenseReportPaidAction: Action = {
  name: 'undo_expense_report_paid',
  label: 'Undo Mark as Paid',
  objectName: 'hr_expense_report',
  icon: 'undo-2',
  type: 'script',
  body: {
    language: 'js',
    source: `
      const positions = (ctx.session && Array.isArray(ctx.session.positions)) ? ctx.session.positions : [];
      if (!positions.some((p) => ['platform_admin', 'org_owner', 'org_admin'].includes(p))) {
        throw Object.assign(new Error('undo_expense_report_paid: the caller is no administrator'), { code: 'FORBIDDEN' });
      }
      const id = ctx.recordId ? String(ctx.recordId) : '';
      if (!id) throw Object.assign(new Error('undo_expense_report_paid: no report was given'), { code: 'VALIDATION_FAILED' });
      const R = ctx.api.object('hr_expense_report');
      await ctx.api.transaction(async () => {
        // The travel request first, the order of every write (#16).
        const seen = await R.findOne({ where: { id: id }, fields: ['hr_expense_request'] });
        const trip = seen && seen.hr_expense_request;
        const tripId = trip && typeof trip === 'object' ? trip.id : trip;
        if (tripId) await ctx.api.object('hr_expense_request').findOne({ where: { id: String(tripId) }, fields: ['id'], lockRows: true });
        const report = await R.findOne({ where: { id: id }, fields: ['id', 'name', 'status'], lockRows: true });
        if (!report) throw Object.assign(new Error('undo_expense_report_paid: the report is gone'), { code: 'RECORD_NOT_FOUND' });
        if (report.status !== 'paid') {
          throw Object.assign(new Error('undo_expense_report_paid: the report is not paid'), { code: 'CONFLICT', params: { name: String(report.name || '') } });
        }
        await R.update({ id: id, status: 'approved', payment_date: null, payment_reference: null }, { where: { id: id } });
      }, { require: true });
      return { id: id };
    `,
    capabilities: ['api.read', 'api.write', 'api.transaction'],
    timeoutMs: 10000,
  },
  refusals: {
    FORBIDDEN: {
      message: 'Only an administrator undoes Mark as Paid.',
      status: 403,
    },
    VALIDATION_FAILED: {
      message: 'Open the expense report to undo Mark as Paid.',
      status: 400,
    },
    RECORD_NOT_FOUND: {
      message: 'This expense report no longer exists.',
      status: 404,
    },
    CONFLICT: {
      message: 'Expense report {{name}} is not marked as paid, so there is nothing to undo.',
      status: 409,
      params: ['name'],
    },
  },
  confirmText: 'Set this expense report back to Approved? Paid On and Payment Reference are emptied and stay in the history, and the employee gets a notice. A trip that a payment closed is Approved again.',
  locations: ['record'],
  visible: P`has(record.status) && record.status == "paid"
    && ("platform_admin" in current_user.positions || "org_owner" in current_user.positions || "org_admin" in current_user.positions)`,
  successMessage: 'Expense report {{ record.name }} is Approved again.',
  refreshAfter: true,
};
