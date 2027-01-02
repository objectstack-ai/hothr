// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { Action } from '@objectstack/spec/ui';
import { P } from '@objectstack/spec';

/**
 * The body both submit actions run (hotcrm#2559, hotcrm#2580): Submit for
 * Reimbursement sends no travel request, Submit for a Trip sends the one the
 * person picked as `input.hr_expense_request`.
 */
const SUBMIT_FOR_REIMBURSEMENT_SOURCE = `
      const userId = ctx.session && ctx.session.userId ? String(ctx.session.userId) : '';
      if (!userId) throw new Error('submit_for_reimbursement needs a signed-in person');
      const selected = Array.isArray(input._selectedIds) ? input._selectedIds : [];
      const ids = [...new Set((selected.length ? selected : (ctx.recordId ? [ctx.recordId] : [])).map(String))];
      // Each refusal is a code of the actions' \`refusals\` catalogue, and each
      // problem a reason under it with its own params (hotcrm#2759): the
      // platform says every line in the caller's language and closes with the
      // code's sentence. The message given to \`new Error\` is for the log only.
      if (!ids.length) {
        throw Object.assign(new Error('submit_for_reimbursement: nothing was selected'), { code: 'VALIDATION_FAILED', reason: 'nothing_selected' });
      }
      const refOf = (v) => (v && typeof v === 'object' ? String(v.id || '') : String(v || ''));
      const E = ctx.api.object('hr_expense');
      const R = ctx.api.object('hr_expense_report');
      const T = ctx.api.object('hr_expense_request');
      // The report's title begins with the name of whose money it was, the submitter or the
      // worker, in full unless it is very long: what comes after it is never cut off.
      const nameOf = (v) => {
        const letters = Array.from(String(v || '').replace(/\\s+/g, ' ').trim());
        return letters.length > 80 ? letters.slice(0, 79).join('').trim() + '…' : letters.join('');
      };
      const me = await ctx.api.object('sys_user').findOne({ where: { id: userId }, fields: ['name', 'email'] });
      const submitter = nameOf(me && (String(me.name || '').trim() || me.email));
      // All or nothing: the expenses are held and judged, put on new reports, one
      // per person whose money it was, and the reports submitted in one
      // transaction, so a refused or interrupted call leaves no report.
      // \`drafts\` names the people whose report stays a draft, each with the
      // reason its own rules gave.
      const drafts = new Map();
      let refusedFor = null;
      const make = () => ctx.api.transaction(async () => {
        const taken = [];
        const problems = [];
        let unseen = 0;
        // The travel request is held first, the order of every write: a payment
        // that closes the trip in this moment is waited for, and seen.
        const requestId = refOf(input.hr_expense_request);
        const request = requestId
          ? await T.findOne({ where: { id: requestId }, fields: ['id', 'name', 'request_number', 'owner_id', 'status'], lockRows: true })
          : null;
        // The caller's own expenses, held until the report carries them: another
        // call that selects one of them waits here, and then finds it on a report.
        // One read holds 500 records at most, in the order of their ids.
        const held = new Map();
        const sorted = ids.slice().sort();
        for (let i = 0; i < sorted.length; i += 500) {
          const own = await E.find({ where: { id: { $in: sorted.slice(i, i + 500) }, owner_id: userId }, lockRows: true });
          for (const row of own) held.set(String(row.id), row);
        }
        for (const id of ids) {
          const row = held.get(id);
          if (!row) { unseen++; continue; }
          const name = String(row.name || '');
          if (refOf(row.hr_expense_report)) {
            problems.push({ reason: 'expense_on_report', params: { name: name } });
          } else if (row.status === 'approved') {
            problems.push({ reason: 'expense_approved', params: { name: name } });
          } else {
            taken.push(row);
          }
        }
        // An expense for a worker without an account is sent by the worker's filer
        // alone, with an active record of their own and without the HR position, by
        // position or by permission set (docs/phases/03/design.md).
        // The report's own rules judge the same again, for a report sent by hand.
        const workers = new Map();
        for (const workerId of [...new Set(taken.map((r) => refOf(r.filed_for)))].filter(Boolean)) {
          workers.set(workerId, await ctx.api.object('hr_employee').findOne({ where: { id: workerId }, fields: ['id', 'name', 'user', 'expense_filer'] }));
        }
        for (const row of taken) {
          const workerId = refOf(row.filed_for);
          if (!workerId) continue;
          const worker = workers.get(workerId);
          const params = { name: String(row.name || ''), worker: String((worker && worker.name) || '') };
          if (requestId) problems.push({ reason: 'trip_for_worker', params: params });
          else if (!worker || refOf(worker.user) || refOf(worker.expense_filer) !== userId) problems.push({ reason: 'not_filer', params: params });
        }
        if (workers.size) {
          const inForce = { user_id: userId, $or: [{ valid_until: null }, { valid_until: { $gt: new Date().toISOString() } }] };
          if ((await ctx.api.object('sys_user_position').findOne({ where: { ...inForce, position: 'hr_specialist' }, fields: ['id'] }))
            || (await ctx.api.object('sys_user_permission_set').findOne({ where: { ...inForce, permission_set: 'hr_specialist' }, fields: ['id'] }))) {
            problems.push({ reason: 'hr_position' });
          } else if (!(await ctx.api.object('hr_employee').findOne({ where: { user: userId, status: 'active' }, fields: ['id'] }))) {
            problems.push({ reason: 'no_record' });
          }
        }
        // The travel request these expenses were spent on (F3c, hotcrm#2580):
        // only Submit for a Trip sends one. It must be the caller's own, and
        // Approved or Closed: a cancelled request takes no new report. Judged
        // here because the bulk bar's picker is the only filter in front of it.
        if (requestId) {
          const label = request ? String(request.request_number || request.name || '') : '';
          if (!request || refOf(request.owner_id) !== userId) {
            problems.push({ reason: 'request_unavailable' });
          } else if (request.status === 'cancelled') {
            problems.push({ reason: 'request_cancelled', params: { request: label } });
          } else if (request.status !== 'approved' && request.status !== 'closed') {
            problems.push({ reason: 'request_not_approved', params: { request: label } });
          }
        }
        if (unseen) {
          problems.push(unseen === 1
            ? { reason: 'not_yours_one' }
            : { reason: 'not_yours_many', params: { count: unseen } });
        }
        if (problems.length) {
          throw Object.assign(new Error('submit_for_reimbursement: the selection was refused'), { code: 'VALIDATION_FAILED', reasons: problems });
        }
        const groups = new Map();
        for (const row of taken) {
          const workerId = refOf(row.filed_for);
          if (!groups.has(workerId)) groups.set(workerId, []);
          groups.get(workerId).push(row);
        }
        const made = [];
        for (const [workerId, rows] of groups) made.push(await report(workerId, rows, workers.get(workerId), request));
        return made;
      }, { require: true });
      // One report of one person, sent unless its own rules refused it before.
      const report = async (workerId, rows, worker, request) => {
        const days = rows.map((r) => String(r.expense_date || '').slice(0, 10)).filter(Boolean).sort();
        const dates = days.length
          ? (days[0] === days[days.length - 1] ? days[0] : days[0] + ' – ' + days[days.length - 1])
          : new Date().toISOString().slice(0, 10);
        const whose = worker ? nameOf(worker.name) : submitter;
        const doc = { name: whose ? whose + ' · ' + dates : dates, owner_id: userId, status: 'draft' };
        if (workerId) doc.filed_for = workerId;
        if (request) {
          doc.hr_expense_request = String(request.id);
          // A late report opens a Closed trip again, and its payment closes it (#56).
          // No person may make this move by hand (\`expense_request_decision_guard\`).
          if (request.status === 'closed') await T.update({ id: String(request.id), status: 'approved', closed_by_payment: false }, { where: { id: String(request.id) } });
        }
        const made = await R.insert(doc);
        // The report has its number once it is made, and the title carries it from here on (#149).
        // After the name, so that a narrow list cuts off the dates and not the number.
        if (made.report_number) {
          made.name = (whose ? whose + ' · ' : '') + made.report_number + ' · ' + dates;
          await R.update({ id: String(made.id), name: made.name }, { where: { id: String(made.id) } });
        }
        // In one write for all that change alike, not one by one: each write of an
        // expense adds up the report again, and holds up everybody else's submit (#39).
        const alike = new Map();
        for (const row of rows) {
          const patch = { hr_expense_report: String(made.id) };
          if (row.status !== 'draft') patch.status = 'draft';
          // A row written before Paid By was required may read empty: it is
          // the employee's, as the default is, and is paid back.
          if (!row.paid_by) patch.paid_by = 'employee';
          // No Receipt is judged as the expense goes on the report (\`expense_receipt_number\`);
          // given here, it is part of the one write.
          if (row.receipt_count !== null && row.receipt_count !== undefined) patch.no_receipt = Number(row.receipt_count) === 0;
          const key = JSON.stringify(patch);
          if (!alike.has(key)) alike.set(key, { patch, ids: [] });
          alike.get(key).ids.push(String(row.id));
        }
        for (const group of alike.values()) {
          for (let i = 0; i < group.ids.length; i += 500) {
            await E.update(group.patch, { where: { id: { $in: group.ids.slice(i, i + 500) } }, multi: true });
          }
        }
        if (!drafts.has(workerId)) {
          try {
            await R.update({ id: String(made.id), status: 'submitted' }, { where: { id: String(made.id) } });
          } catch (e) {
            if (e && e.code === 'VALIDATION_FAILED') refusedFor = { workerId: workerId, why: String(e.message || '') };
            // The filer changed after the selection was judged.
            if (workerId && e && e.code === 'FORBIDDEN') {
              throw Object.assign(new Error('submit_for_reimbursement: no longer the filer'), {
                code: 'VALIDATION_FAILED',
                reasons: [{ reason: 'not_filer', params: { name: String(rows[0].name || ''), worker: String(worker.name) } }],
              });
            }
            throw e;
          }
        }
        return { workerId: workerId, report: made };
      };
      const reports = [];
      const refused = [];
      // A rule on the report may refuse its submission (hotcrm#2764). The
      // reports are then made again, that one stays a Draft with its expenses, and the click ends
      // as an error naming it, so it never reads as a plain success. The reason is the rule's own text,
      // which arrives in the caller's language, and fills the line's hole.
      let made = null;
      while (!made) {
        refusedFor = null;
        try {
          made = await make();
        } catch (e) {
          if (!refusedFor || drafts.has(refusedFor.workerId)) throw e;
          drafts.set(refusedFor.workerId, refusedFor.why);
        }
      }
      for (const one of made) {
        if (!drafts.has(one.workerId)) reports.push(String(one.report.id));
        else refused.push({ reason: 'report_refused', params: { report: String(one.report.report_number || one.report.name || ''), why: drafts.get(one.workerId) } });
      }
      if (refused.length) {
        refused.push(reports.length === 0
          ? { reason: 'none_submitted' }
          : (reports.length === 1 ? { reason: 'one_other_submitted' } : { reason: 'others_submitted', params: { count: reports.length } }));
        throw Object.assign(new Error('submit_for_reimbursement: a report was not submitted'), { code: 'CONFLICT', reasons: refused });
      }
      // The signs of the expenses sent (#58): the click has worked, and the person is told.
      let noReceipt = 0;
      let repeated = 0;
      for (const id of reports) {
        const sent = await R.findOne({ where: { id: id }, fields: ['expenses_without_receipt', 'expenses_with_repeated_number'] });
        noReceipt += Number((sent && sent.expenses_without_receipt) || 0);
        repeated += Number((sent && sent.expenses_with_repeated_number) || 0);
      }
      const answer = { id: reports[0], reports: reports, count: reports.length, no_receipt: noReceipt, repeated: repeated };
      const sign = noReceipt && repeated ? 'both_signs' : (noReceipt ? 'no_receipt' : (repeated ? 'number_repeated' : ''));
      const outcome = [reports.length > 1 ? 'several' : '', sign].filter(Boolean).join('_');
      if (outcome) answer.outcome = outcome;
      return answer;
`;

/**
 * What the person reads when the report went out with a sign (#58): the expense has no
 * receipt, or its number is on another expense. ⛔ Never whose. Nothing is stopped, and
 * nothing is asked first: one expense is sent with one click (#55).
 *
 * `several…`: one click made more than one report, as each person has their own (#128).
 *
 * PLATFORM-GAP objectstack-ai/objectstack#48151: the platform asks before every submit
 * or before none, and not only when there is a sign.
 */
const SUBMIT_OUTCOMES: Pick<Action, 'outcomeMessages' | 'outcomeSeverity'> = {
  outcomeMessages: {
    no_receipt: 'Submitted. Expenses without a receipt: {{ result.no_receipt }}. You can still attach it on the expense.',
    number_repeated: 'Submitted. Expenses whose receipt number is used on another expense too: {{ result.repeated }}. If that is a mistake, recall the report in My Reports.',
    both_signs: 'Submitted. Expenses without a receipt: {{ result.no_receipt }}. Expenses whose receipt number is used on another expense too: {{ result.repeated }}. Recall the report in My Reports to correct it.',
    several: 'Submitted: {{ result.count }} reports, one for each person. Follow them in My Reports.',
    several_no_receipt: 'Submitted: {{ result.count }} reports, one for each person. Expenses without a receipt: {{ result.no_receipt }}. You can still attach it on the expense.',
    several_number_repeated: 'Submitted: {{ result.count }} reports, one for each person. Expenses whose receipt number is used on another expense too: {{ result.repeated }}. If that is a mistake, recall the report in My Reports.',
    several_both_signs: 'Submitted: {{ result.count }} reports, one for each person. Expenses without a receipt: {{ result.no_receipt }}. Expenses whose receipt number is used on another expense too: {{ result.repeated }}. Recall the report in My Reports to correct it.',
  },
  outcomeSeverity: {
    no_receipt: 'warning', number_repeated: 'warning', both_signs: 'warning',
    several: 'success', several_no_receipt: 'warning', several_number_repeated: 'warning', several_both_signs: 'warning',
  },
};

/**
 * The refusals both submit actions answer (hotcrm#2759), one catalogue for
 * the one body. Each line the person reads is a reason with its own params;
 * the platform says it in the caller's language from the packs under
 * `translations/` (`_actions.<action>.refusals`, a row per action) and ends
 * with the code's own sentence (objectstack#36877).
 *
 * - `VALIDATION_FAILED`: nothing was written. Nothing selected is the one
 *   reason thrown alone; every other reason is a line of the list, one per
 *   problem with the selection or the travel request, closed by "Nothing was
 *   submitted."
 * - `CONFLICT`: the reports were written, and a rule on one of them refused
 *   its submission (hotcrm#2764). One line per report refused, with the
 *   rule's own reason, then how many others were submitted, closed by the
 *   sentence saying where the refused ones are. A code of its own because its
 *   closing sentence differs, and the state of the records it reports differs
 *   with it: some reports went on.
 *
 * Plural sentences are two reasons, as the template has no plural form. A
 * reason or a code the catalogue does not declare answers 500, so a new
 * refusal is added here and to every pack first.
 */
const SUBMIT_REFUSALS: NonNullable<Action['refusals']> = {
  VALIDATION_FAILED: {
    message: 'Nothing was submitted.',
    status: 400,
    params: ['name', 'request', 'count', 'worker'],
    reasons: {
      nothing_selected: { message: 'Select the expenses to submit for reimbursement.' },
      expense_on_report: { message: 'Expense {{name}} is already on an expense report.' },
      expense_approved: { message: 'Expense {{name}} is already approved.' },
      not_filer: { message: 'Expense {{name}} is for {{worker}}, and you do not file for this person any more. You can only delete it.' },
      hr_position: { message: 'Somebody with the HR position sends no expenses for somebody else.' },
      no_record: { message: 'To file for somebody else, you need an employee record of your own with the status Active. Ask HR.' },
      trip_for_worker: { message: 'Expense {{name}} is for {{worker}}. A trip takes only your own expenses.' },
      request_unavailable: { message: 'The travel request chosen is not yours, or no longer exists.' },
      request_cancelled: { message: 'Travel request {{request}} is cancelled, so it takes no new expense report.' },
      request_not_approved: { message: 'Travel request {{request}} is not approved yet. Only an approved or closed travel request can be reported against.' },
      not_yours_one: { message: '1 selected expense is not yours, or no longer exists.' },
      not_yours_many: { message: '{{count}} selected expenses are not yours, or no longer exist.' },
    },
  },
  CONFLICT: {
    message: 'A report that was not submitted stays in Draft in My Reports, with its expenses on it.',
    status: 409,
    params: ['report', 'why', 'count'],
    reasons: {
      report_refused: { message: 'Expense report {{report}} was not submitted: {{why}}' },
      none_submitted: { message: 'No report was submitted.' },
      one_other_submitted: { message: '1 other report was submitted.' },
      others_submitted: { message: '{{count}} other reports were submitted.' },
    },
  },
};

/**
 * Submit for Reimbursement (REQ-0011, hotcrm#2559): the person's selected
 * expenses go on an expense report, which is submitted in the same click.
 * Reporting a single expense is the same click from its record page.
 *
 * **One report per person whose money it was** (docs/phases/03/design.md): the
 * caller's own expenses go on one, and those of each worker without an account on
 * one of their own, whose title begins with the worker's name.
 *
 * **What it takes.** Each selected expense must be the caller's own, on no
 * report yet, and not approved. A Draft one is the usual case. A Submitted or
 * Rejected one with no report is never left by HotHR itself, only by a system
 * that writes expenses directly: it is set back to Draft and reported like the
 * rest, so it reaches a report without a hand edit. Any problem with the
 * selected expenses refuses the whole selection before anything is written,
 * naming each expense. The one exception is a report its own rules refuse, below: that
 * refusal comes only once the reports are written.
 *
 * **A report its own rules refuse.** A rule on the report may refuse its
 * submission (hotcrm#2764; the three Project Delivery contributed left with
 * it at hotcrm#3214). The refusal undoes the report, so the script then makes
 * it again without submitting it: it stays a Draft with its expenses on it, and the click
 * ends as an error naming it, with the rule's reason. It never ends as a
 * success, which is the false "submitted" this card removed. The rule's
 * reason arrives in the caller's language, and so do the sentences around it
 * (`SUBMIT_REFUSALS`).
 *
 * **Two at the same moment** (#2). The expenses are held, judged, put on the
 * report and the report submitted in one transaction. Of two calls that select
 * one expense, the second waits, finds the expense on the first one's report,
 * and is refused like any later click: it leaves no report, and neither does a
 * server that stops in between.
 *
 * **Why a script.** It creates records and links them, so it runs as the
 * system (`body` docs on `Action`), and judges the caller itself: the
 * caller's id comes from `ctx.session.userId`, and only the caller's own
 * expenses are taken. The report is created as a draft, the expenses are put
 * on it, and then it is submitted, so the report's own rules
 * (`expense_report_rules`) and its approval run as for a report submitted by
 * hand.
 *
 * Both dispatch shapes: the selection bar of My Expenses dispatches once for
 * two or more ticked expenses (`params._selectedIds`, `../views/expense.view.ts`),
 * the record page and a row once for its record (`recordId`). A row is one ticked
 * expense, a right click, or ⋯ on a phone (#55). ⛔ Never declare a
 * `selectedIds` param.
 *
 * The title is the submitter's name, or the worker's on a report for one, the report's number
 * (#149) and the expenses' date range: the name and the number tell two reports of the same days apart where a title
 * stands alone (Home, a notice, Mark as Paid for several), and it reads the same in every language (#55). No amount: it changes
 * after a recall, and the title does not. Somebody without a name goes by their
 * email address, as in the approval itself. The title is a copy, as of the
 * submission: who sent a report is its Submitted By.
 *
 * **Refusals** are the codes and reasons of `SUBMIT_REFUSALS`, so the person
 * reads each one in their own language (hotcrm#2759).
 */
export const SubmitForReimbursementAction: Action = {
  name: 'submit_for_reimbursement',
  label: 'Submit for Reimbursement',
  objectName: 'hr_expense',
  icon: 'send',
  type: 'script',
  body: {
    language: 'js',
    source: SUBMIT_FOR_REIMBURSEMENT_SOURCE,
    capabilities: ['api.read', 'api.write', 'api.transaction'],
    timeoutMs: 20000,
  },
  refusals: SUBMIT_REFUSALS,
  // The record page and the row of one expense; the selection bar of My Expenses
  // names it in its own `bulkActionDefs`. No `confirmText`: an action has one for
  // all its places, so it would ask on the record page as well.
  locations: ['record'],
  variant: 'primary',
  visible: P`has(record.owner_id) && record.owner_id == current_user.id
    && (!has(record.hr_expense_report) || record.hr_expense_report == null || record.hr_expense_report == "")
    && has(record.status) && record.status != "approved"`,
  successMessage: 'Submitted for reimbursement. Follow it in My Reports.',
  ...SUBMIT_OUTCOMES,
  refreshAfter: true,
  // F4b (hotcrm#2617): opened to an assistant acting as the spender. It sends
  // expenses to an approver, so the client is told to ask first.
  ai: {
    exposed: true,
    requiresConfirmation: true,
    description: 'Submits the selected expenses (params._selectedIds, or the recordId of one) for reimbursement: puts them on one expense report per person whose money it was (the caller, and each worker in filed_for) and sends each for approval. Only expenses the caller recorded that are on no report and not approved. Ask the person before running it.',
  },
};

/**
 * Submit for a Trip (F3c, hotcrm#2580): Submit for Reimbursement for the
 * expenses of one approved travel request, or of a closed one, which goes back to
 * Approved with it: the taxi comes after the trip (#56). The same body
 * (`SUBMIT_FOR_REIMBURSEMENT_SOURCE`), the same grouping and checks; the
 * person also picks the request, and every report it makes cites it.
 *
 * **Why a second action and not an optional param.** On 18.5.0 an action
 * with any param, even an optional one, opens its param dialog every time
 * (measured: the record header shows the picker and Confirm, the selection
 * bar the picker and Next). A request param on Submit for Reimbursement would
 * add that dialog to every expense with no trip, which REQ-0011 F3c forbids.
 * So Submit for Reimbursement keeps its one click, and a trip costs the
 * dialog it needs anyway.
 *
 * **The picker** is the report's own `hr_expense_request` field, so it
 * offers the caller's own Approved and Closed requests (its `lookupFilters`; both the
 * record header's and the selection bar's dialogs apply them, measured). The
 * body checks the request again, because a REST caller passes no picker.
 */
export const SubmitTripForReimbursementAction: Action = {
  name: 'submit_trip_for_reimbursement',
  label: 'Submit for a Trip',
  objectName: 'hr_expense',
  icon: 'plane',
  type: 'script',
  description: 'Report these expenses on one of your approved or closed travel requests.',
  submitText: 'Submit',
  body: {
    language: 'js',
    source: SUBMIT_FOR_REIMBURSEMENT_SOURCE,
    capabilities: ['api.read', 'api.write', 'api.transaction'],
    timeoutMs: 20000,
  },
  refusals: SUBMIT_REFUSALS,
  params: [
    {
      field: 'hr_expense_request',
      objectOverride: 'hr_expense_report',
      required: true,
      helpText: 'Your travel request these expenses were spent on, approved or closed. A closed one goes back to Approved.',
    },
  ],
  locations: ['record'],
  visible: SubmitForReimbursementAction.visible,
  successMessage: 'Submitted for reimbursement against the travel request. Follow it in My Reports.',
  ...SUBMIT_OUTCOMES,
  // Its dialog opens anyway, so it shows the signs of the expense before it is sent.
  notices: {
    no_receipt: { severity: 'warning', body: 'This expense has no receipt.', visible: P`has(record.no_receipt) && record.no_receipt == true` },
    number_repeated: { severity: 'warning', body: 'The receipt number of this expense is used on another expense too.', visible: P`has(record.receipt_number_repeated) && record.receipt_number_repeated == true` },
  },
  refreshAfter: true,
  // F4b (hotcrm#2617): as Submit for Reimbursement, against one
  // travel request (params.hr_expense_request).
  ai: {
    exposed: true,
    requiresConfirmation: true,
    description: 'Submits the selected expenses for reimbursement against one of the caller\'s Approved or Closed travel requests (params.hr_expense_request), the same way as Submit for Reimbursement; the report it makes cites the request, and a Closed one goes back to Approved. Ask the person before running it.',
  },
};

/**
 * Submit an expense report again (hotcrm#2559): one recalled, turned back or
 * reopened after a rejection. A declarative update, so it writes AS THE
 * CALLER, as setting the status in the form would: `expense_report_rules`
 * judges it (a report with no expenses is refused) and the status change
 * starts the report's approval.
 */
export const SubmitExpenseReportAction: Action = {
  name: 'submit_expense_report',
  label: 'Submit',
  objectName: 'hr_expense_report',
  icon: 'send',
  operation: 'update',
  patch: { status: 'submitted' },
  locations: ['record'],
  variant: 'primary',
  visible: P`has(record.status) && record.status == "draft" && has(record.owner_id) && record.owner_id == current_user.id`,
  successMessage: 'Expense report {{ record.name }} submitted for approval.',
  refreshAfter: true,
  // F4b (hotcrm#2617): sends a Draft report to its approver again.
  ai: {
    exposed: true,
    requiresConfirmation: true,
    description: 'Sends one of the caller\'s Draft expense reports (recalled, or reopened after a rejection) for approval again. Ask the person before running it.',
  },
};

/**
 * Reopen a rejected report to correct it (hotcrm#2559): back to Draft, its
 * expenses with it, so they can be changed and the report sent again.
 *
 * Offered on Submitted too, for a report whose approval did not open (#38): its hook lets it
 * through five minutes after the last change. Once an approval is open, the platform hides
 * the button and refuses the write.
 */
export const ReopenExpenseReportAction: Action = {
  name: 'reopen_expense_report',
  label: 'Back to Draft',
  objectName: 'hr_expense_report',
  icon: 'undo-2',
  operation: 'update',
  patch: { status: 'draft' },
  locations: ['record'],
  visible: P`has(record.status) && (record.status == "rejected" || record.status == "submitted") && has(record.owner_id) && record.owner_id == current_user.id`,
  successMessage: 'Expense report {{ record.name }} is back in Draft.',
  refreshAfter: true,
  // F4b (hotcrm#2617): additive and reversible (the report is sent again with
  // Submit), so no confirmation flag.
  ai: {
    exposed: true,
    description: 'Moves one of the caller\'s Rejected expense reports, or a Submitted one that has no approval, back to Draft, with its expenses, so they can be corrected and the report submitted again.',
  },
};

/**
 * Mark as Paid (hotcrm#2559): the expense accountant records that the employee
 * was paid back for an approved report, with the date and the payment's
 * reference. It records only: no money moves and nothing is posted from here.
 *
 * A script, so the accountant needs no edit right on other people's reports: the
 * grants on the report follow the expense's (finance reads every one). The
 * body judges the caller itself — an Expense Accountant (or an administrator),
 * on an approved report, their own too — and writes as the system;
 * `expense_report_rules` refuses Paid from anyone else. A Finance Manager
 * approves and does not pay (#23): the work is divided by position, so somebody
 * who holds both does both.
 *
 * Each refusal is a code declared under `refusals` (hotcrm#2763), so the
 * person reads it in their own language: the catalogue holds the sentence and
 * the status, the packs under `translations/` hold the other languages, and
 * the body throws the code (with the report's name where the sentence names
 * it). The message given to `new Error` is for the server log only. A throw
 * whose code is not declared here answers 500, so a new refusal is added to
 * the catalogue and to every pack first. `RECORD_NOT_FOUND` is the race
 * guard: the platform loads the report under the caller's access before the
 * body runs and answers a missing one itself, so the body's own sentence is
 * read only when the report is deleted in between.
 *
 * **Paid once** (#16). The report is judged again and paid while it is held, so a
 * second click of the same moment finds it Paid and does not write its own date
 * and reference over the first. Its travel request is held first, the order of
 * every write (`../objects/expense.hook.ts`).
 *
 * **Paid On is never in the future.** The server has no calendar day of the
 * caller, only the UTC clock, so the latest day taken is the one it is now in
 * UTC+14, the time zone furthest ahead: today is today for everyone. From
 * 10:00 UTC on, that is the day after the UTC date.
 */
export const MarkExpenseReportPaidAction: Action = {
  name: 'mark_expense_report_paid',
  label: 'Mark as Paid',
  objectName: 'hr_expense_report',
  icon: 'banknote',
  type: 'script',
  body: {
    language: 'js',
    source: `
      const positions = (ctx.session && Array.isArray(ctx.session.positions)) ? ctx.session.positions : [];
      const ALLOWED = ['hr_expense_accountant', 'platform_admin', 'org_owner', 'org_admin'];
      if (!positions.some((p) => ALLOWED.includes(p))) {
        throw Object.assign(new Error('mark_expense_report_paid: the caller is no expense accountant'), { code: 'FORBIDDEN' });
      }
      const id = ctx.recordId ? String(ctx.recordId) : '';
      if (!id) throw Object.assign(new Error('mark_expense_report_paid: no report was given'), { code: 'VALIDATION_FAILED' });
      const R = ctx.api.object('hr_expense_report');
      const judge = (report) => {
        if (!report) throw Object.assign(new Error('mark_expense_report_paid: the report is gone'), { code: 'RECORD_NOT_FOUND' });
        if (report.status !== 'approved') {
          throw Object.assign(new Error('mark_expense_report_paid: the report is not approved'), { code: 'CONFLICT', params: { name: String(report.name || '') } });
        }
      };
      judge(await R.findOne({ where: { id: id }, fields: ['id', 'name', 'status'] }));
      const day = input.payment_date ? String(input.payment_date).slice(0, 10) : new Date().toISOString().slice(0, 10);
      const latest = new Date(Date.now() + 14 * 60 * 60 * 1000).toISOString().slice(0, 10);
      if (day > latest) {
        throw Object.assign(new Error('mark_expense_report_paid: the payment date is in the future'), { code: 'VALIDATION_FAILED', reason: 'future_date' });
      }
      const reference = input.payment_reference ? String(input.payment_reference) : null;
      await ctx.api.transaction(async () => {
        const seen = await R.findOne({ where: { id: id }, fields: ['hr_expense_request'] });
        const trip = seen && seen.hr_expense_request;
        const tripId = trip && typeof trip === 'object' ? trip.id : trip;
        if (tripId) await ctx.api.object('hr_expense_request').findOne({ where: { id: String(tripId) }, fields: ['id'], lockRows: true });
        judge(await R.findOne({ where: { id: id }, fields: ['id', 'name', 'status'], lockRows: true }));
        await R.update({ id: id, status: 'paid', payment_date: day, payment_reference: reference }, { where: { id: id } });
      }, { require: true });
      return { id: id, payment_date: day };
    `,
    capabilities: ['api.read', 'api.write', 'api.transaction'],
    timeoutMs: 10000,
  },
  refusals: {
    FORBIDDEN: {
      message: 'Only an expense accountant marks an expense report as paid, once it is approved.',
      status: 403,
    },
    VALIDATION_FAILED: {
      message: 'Open the expense report to mark it as paid.',
      status: 400,
      reasons: {
        future_date: { message: 'Paid On cannot be in the future. Enter the day the payment was made.' },
      },
    },
    RECORD_NOT_FOUND: {
      message: 'This expense report no longer exists.',
      status: 404,
    },
    CONFLICT: {
      message: 'Only an approved expense report is marked as paid. Expense report {{name}} is not approved.',
      status: 409,
      params: ['name'],
    },
  },
  description: 'Check who is paid back, how much and to which bank account. If no bank account is listed, HotHR has none for this person.',
  submitText: 'Mark as Paid',
  // Read as the caller when the dialog opens, so it shows what they may see on the
  // employee record and nothing else. Nothing of it is sent with the action or stored.
  // `payee_id` is the worker's record of a report filed for one, and never its filer.
  preflight: {
    read: { url: '/api/v1/data/hr_employee_bank_account?filter={"$or":[{"employee":"${ctx.record.payee_id}"},{"employee":{"user":"${ctx.record.payee_id}"}}]}&select=account_holder,bank_name,account_number' },
    path: 'records',
    fields: [{
      path: '',
      label: 'Bank Account',
      format: 'table',
      columns: [
        { path: 'account_number', label: 'Account Number' },
        { path: 'account_holder', label: 'Account Holder' },
      ],
    }, {
      // Under the table, and not a third column (#128). A record has one bank account at most, and
      // with none this line is not drawn.
      // PLATFORM-GAP objectstack-ai/objectstack#48249: on a phone a third column leaves a Chinese
      // holder one character a line.
      path: '0.bank_name',
      label: 'Bank and Branch',
      format: 'text',
    }],
  },
  params: [
    // For the eye: the report itself says who and how much, and the body reads neither.
    { name: 'payee', field: 'payee_name', label: 'Pay To', defaultFromRow: true, carryOver: true },
    { field: 'reimbursable_amount', defaultFromRow: true, carryOver: true },
    // For the eye too (#119). Drawn on every report: a parameter's `visible` cannot read the record.
    { field: 'request_cancelled', defaultFromRow: true, carryOver: true },
    // Never drawn and never sent: a list loads a field for an action only when a parameter names it,
    // and the window opens from a list too.
    { field: 'payee_id', defaultFromRow: true, visible: P`false` },
    { name: 'payment_date', field: 'pay_today', label: 'Paid On', type: 'date', required: true, defaultFromRow: true },
    { name: 'payment_reference', label: 'Payment Reference', type: 'text', required: false },
  ],
  locations: ['record'],
  variant: 'primary',
  visible: P`has(record.status) && record.status == "approved"
    && "hr_expense_accountant" in current_user.positions`,
  successMessage: 'Expense report {{ record.name }} marked as paid.',
  refreshAfter: true,
};
