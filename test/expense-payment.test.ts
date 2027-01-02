// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { VerifyStack } from '@objectstack/verify';
import stack, { packFor, type AnyRec } from './helpers/composed-stack';
import { conditionHolds, hothrStack, signUpPerson, systemUpdate, type Person } from './helpers/verify-stack';

/**
 * Paying expense reports back (#59): what Mark as Paid shows first, several reports
 * at once, the notice to the employee, and a wrong mark taken back. What two people
 * do in the same moment is in `postgres/payments-at-once.test.ts`.
 */
let verify: VerifyStack;
let admin: string;
let manager: Person;
let ann: Person;
let bob: Person;
let noRecord: Person;
let finance: Person;
let accountant: Person;
let hr: Person;
let k = 0;

const REPORT = 'hr_expense_report';
const ONE = 'mark_expense_report_paid';
const SEVERAL = 'mark_expense_reports_paid';
const UNDO = 'undo_expense_report_paid';
const NUMBER = '6222020200112233445';
const LOCALES = ['en', 'zh-CN', 'ja-JP', 'es-ES'] as const;

type Answer = { status: number; body: AnyRec; message?: string };
const call = async (token: string, method: string, path: string, body?: AnyRec, locale = 'en'): Promise<Answer> => {
  const res = await verify.raw(`/api/v1${path}`, {
    method,
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, 'accept-language': locale },
    ...(body && { body: JSON.stringify(body) }),
  });
  const answer = ((await res.json().catch(() => ({}))) ?? {}) as AnyRec;
  return { status: res.status, body: answer, message: answer.error?.message ?? answer.userMessage ?? answer.error };
};
const row = async (object: string, id: string): Promise<AnyRec> => (await verify.rows(object, { id }))[0]!;
const report = (id: string): Promise<AnyRec> => row(REPORT, id);
const decide = async (record: string, action: 'approve' | 'recall', as: Person = manager): Promise<void> => {
  const [request] = await verify.rows('sys_approval_request', { record_id: record, status: 'pending' });
  const { status, body } = await call(as.token, 'POST', `/approvals/requests/${request!.id}/${action}`, { comment: action });
  expect(status, JSON.stringify(body)).toBe(200);
};
const trip = async (end_date: string): Promise<string> => {
  const { id } = await verify.hooks.run('hr_expense_request', 'insert', {
    name: `Trip ${++k}`, destination: 'Beijing', start_date: '2026-12-01', end_date, estimated_amount: 2000,
  }, { as: ann.token });
  await verify.hooks.run('hr_expense_request', 'update', { id, status: 'submitted' }, { as: ann.token });
  await decide(id, 'approve');
  return id;
};
const submitted = async (who: Person, amount: number, more: { trip?: string; paid_by?: string } = {}): Promise<string> => {
  const expense = await verify.hooks.run('hr_expense', 'insert', {
    name: `Taxi ${++k}`, expense_date: '2026-12-02', category: 'travel', amount, paid_by: more.paid_by ?? 'employee',
  }, { as: who.token });
  const made = (await verify.actions.run('hr_expense', more.trip ? 'submit_trip_for_reimbursement' : 'submit_for_reimbursement', {
    as: who.token, recordId: expense.id, params: more.trip ? { hr_expense_request: more.trip } : {},
  })) as AnyRec;
  return made.id;
};
const approved = async (...args: Parameters<typeof submitted>): Promise<string> => {
  const id = await submitted(...args);
  await decide(id, 'approve');
  return id;
};
const payOne = (id: string, params: AnyRec = { payment_date: '2026-12-10', payment_reference: 'REF-1' }, token = accountant.token, locale = 'en') =>
  call(token, 'POST', `/actions/${REPORT}/${ONE}`, { recordId: id, params }, locale);
const paySeveral = (ids: string[], params: AnyRec = { payment_date: '2026-12-10', payment_reference: 'REF-3' }, token = accountant.token, locale = 'en') =>
  call(token, 'POST', `/actions/${REPORT}/${SEVERAL}`, { params: { ...params, _selectedIds: ids } }, locale);
const undo = (id: string, token = admin, locale = 'en') => call(token, 'POST', `/actions/${REPORT}/${UNDO}`, { recordId: id, params: {} }, locale);
/** What the person was told about the report, oldest first, once `count` notices came or nothing more does. */
const told = async (who: Person, id: string, count: number): Promise<string[]> => {
  const { report_number } = await report(id);
  const read = async () => (await verify.rows('sys_inbox_message', { user_id: who.id }))
    .filter((m) => String(m.title).includes(String(report_number)) && !String(m.topic).startsWith('approval'))
    .map((m) => `${m.title} | ${m.body_md}`);
  for (let i = 0; i < 60 && (await read()).length < count; i += 1) await new Promise((r) => setTimeout(r, 50));
  await new Promise((r) => setTimeout(r, 150));
  return read();
};
const action = (name: string): AnyRec => ((stack as AnyRec).actions as AnyRec[]).find((a) => a.name === name)!;
/** What the dialog of Mark as Paid reads before it opens, for the person who opens it. */
const accountsShown = (payee: Person, as: Person): Promise<Answer> =>
  call(as.token, 'GET', encodeURI(String(action(ONE).preflight.read.url).replace('/api/v1', '').replaceAll('${ctx.record.payee_id}', payee.id)));

beforeAll(async () => {
  verify = await hothrStack();
  admin = await verify.signIn();
  const person = (name: string, position: string): Promise<Person> =>
    signUpPerson(verify, `${name.toLowerCase()}@payment.test`, { name: `Pay ${name}`, positions: [position] });
  manager = await person('Manager', 'hr_employee');
  ann = await person('Ann', 'hr_employee');
  bob = await person('Bob', 'hr_employee');
  noRecord = await person('NoRecord', 'hr_employee');
  finance = await person('Finance', 'hr_finance_manager');
  accountant = await person('Accountant', 'hr_expense_accountant');
  hr = await person('Hr', 'hr_specialist');
  for (const { id } of [ann, bob, noRecord, accountant]) await systemUpdate(verify, 'sys_user', { id, manager_id: manager.id });
  for (const who of [ann, bob]) {
    const { status, body } = await call(hr.token, 'POST', '/data/hr_employee', {
      employee_number: `P${++k}`, name: who === ann ? 'Pay Ann' : 'Pay Bob', hire_date: '2025-01-06', user: who.id,
    });
    expect(status, JSON.stringify(body)).toBe(201);
    if (who === ann) {
      const bank = { employee: body.id, account_holder: 'Pay Ann', bank_name: 'Example Bank', account_number: NUMBER };
      expect((await call(hr.token, 'POST', '/data/hr_employee_bank_account', bank)).status).toBe(201);
    }
  }
}, 180_000);

describe('Mark as Paid shows whom, how much, which account and today', () => {
  it('the payee and the amount to pay back of the report, which nobody can change there, and today as Paid On', async () => {
    const byName = Object.fromEntries((action(ONE).params as AnyRec[]).map((p) => [p.name ?? p.field, p]));
    expect(byName.payee).toMatchObject({ field: 'payee_name', defaultFromRow: true, carryOver: true });
    // A list loads only the fields that a parameter names, and the bank account is found by this one.
    expect(byName.payee_id).toMatchObject({ defaultFromRow: true, visible: expect.objectContaining({ source: 'false' }) });
    expect(byName.reimbursable_amount).toMatchObject({ defaultFromRow: true, carryOver: true });
    expect(byName.payment_date).toMatchObject({ field: 'pay_today', type: 'date', required: true, defaultFromRow: true });
    const id = await approved(ann, 1123.45);
    const { body } = await call(accountant.token, 'GET', `/data/${REPORT}/${id}`);
    // A day, and not an instant: a date parameter refuses an instant.
    const { payee_name, payee_id, reimbursable_amount, pay_today } = body.record ?? body;
    expect([payee_name, payee_id, reimbursable_amount, pay_today]).toEqual(['Pay Ann', ann.id, 1123.45, new Date().toISOString().slice(0, 10)]);
    expect((await payOne(id, { payment_date: pay_today })).status).toBe(200);
  });

  it('the bank account of the employee record in full for the accountant, and none when there is none or no record', async () => {
    const { status, body } = await accountsShown(ann, accountant);
    expect([status, body.records]).toEqual([200, [expect.objectContaining({ account_holder: 'Pay Ann', bank_name: 'Example Bank', account_number: NUMBER })]]);
    for (const who of [bob, noRecord]) expect((await accountsShown(who, accountant)).body.records).toEqual([]);
    const english = 'Check who is paid back, how much and to which bank account. If no bank account is listed, HotHR has none for this person.';
    expect(action(ONE).description.source).toBe(english);
    expect((packFor('zh-CN') as AnyRec).objects[REPORT]._actions[ONE].description)
      .toBe('请核对报销给谁、金额多少、付到哪个银行账户。如果没有列出银行账户，说明系统里没有这个人的账户。');
    // What the window draws: the rows at the declared path, each column by its own.
    const { path, fields } = action(ONE).preflight as AnyRec;
    expect(fields.map((f: AnyRec) => f.path), 'the bank is no third column: a phone has no room for it (#128)').toEqual(['', '0.bank_name']);
    const at = (from: AnyRec, way: string): unknown => way.split('.').filter(Boolean).reduce<any>((value, key) => value?.[key], from);
    const rows = at(body, [path, fields[0].path].filter(Boolean).join('.')) as AnyRec[];
    expect(rows.map((r) => (fields[0].columns as AnyRec[]).map((c) => at(r, c.path)))).toEqual([[NUMBER, 'Pay Ann']]);
    expect(at(body, [path, fields[1].path].join('.'))).toBe('Example Bank');
    for (const who of [bob, noRecord]) expect((await payOne(await approved(who, 20))).status, 'it can still be confirmed').toBe(200);
  });

  it('and to nobody who may not read it on the employee record', async () => {
    for (const who of [finance, manager, bob]) {
      const { status, body } = await accountsShown(ann, who);
      expect(JSON.stringify(body), `${status}`).not.toContain(NUMBER);
      expect(body.records ?? []).toEqual([]);
    }
  });

  it('what the dialog shows is for the eye: another amount or payee sent with it changes nothing, and comes back in no answer', async () => {
    const id = await approved(ann, 30);
    const { status, body } = await payOne(id, { payment_date: '2026-12-10', payee: bob.id, reimbursable_amount: 9999 });
    expect([status, body.data]).toEqual([200, { id, payment_date: '2026-12-10' }]);
    expect(await report(id)).toMatchObject({ status: 'paid', owner_id: ann.id, reimbursable_amount: 30 });
  });
});

describe('several reports at once', () => {
  it('of three people with one date and one reference; the answer says how many, and the total to pay back to the cent', async () => {
    const ids = [await approved(ann, 1123.45), await approved(bob, 80.1), await approved(noRecord, 12.5)];
    const { status, body } = await paySeveral(ids);
    expect([status, body.data]).toEqual([200, { count: 3, total: 1216.05, payment_date: '2026-12-10' }]);
    for (const id of ids) expect(await report(id)).toMatchObject({ status: 'paid', payment_date: '2026-12-10', payment_reference: 'REF-3' });
  });

  it('the accountant\'s own among them, and one the company paid, which comes to 0.00', async () => {
    const ids = [await approved(accountant, 40), await approved(ann, 300, { paid_by: 'company' })];
    expect((await paySeveral(ids)).body.data).toMatchObject({ count: 2, total: 40 });
    for (const id of ids) expect((await report(id)).status).toBe('paid');
    expect(await told(ann, ids[1]!, 1)).toEqual([expect.stringContaining('Paid back to you on December 10, 2026: 0.00.')]);
  });

  it('no date means today; a report selected twice is one', async () => {
    const id = await approved(ann, 10);
    const today = new Date().toISOString().slice(0, 10);
    expect((await paySeveral([id, id], {})).body.data).toEqual({ count: 1, total: 10, payment_date: today });
    expect(await report(id)).toMatchObject({ payment_date: today, payment_reference: null });
  });

  it('one that was paid in the meantime refuses all three and is named, in each language', async () => {
    const ids = [await approved(ann, 10), await approved(bob, 20), await approved(noRecord, 30)];
    expect((await payOne(ids[1]!)).status).toBe(200);
    const paid = await report(ids[1]!);
    const which = { en: `${paid.report_number} (${paid.name})`, 'es-ES': `${paid.report_number} (${paid.name})`, 'zh-CN': `${paid.report_number}（${paid.name}）`, 'ja-JP': `${paid.report_number}（${paid.name}）` };
    const say = {
      en: `Expense report ${which.en} is already paid.\nNothing was marked as paid.`,
      'zh-CN': `报销单 ${which['zh-CN']}已经付款。\n没有标记任何报销单。`,
      'ja-JP': `経費精算書 ${which['ja-JP']}はすでに支払済みです。\nどの精算書も支払済みになっていません。`,
      'es-ES': `El informe de gastos ${which['es-ES']} ya está pagado.\nNo se marcó nada como pagado.`,
    };
    for (const locale of LOCALES) {
      const answer = await paySeveral(ids, undefined, accountant.token, locale);
      expect([answer.status, answer.body.error?.code, answer.message], locale).toEqual([409, 'CONFLICT', say[locale]]);
    }
    for (const id of [ids[0]!, ids[2]!]) expect(await report(id)).toMatchObject({ status: 'approved', payment_date: null, payment_reference: null });
    expect(await report(ids[1]!)).toMatchObject({ payment_reference: 'REF-1' });
    expect(await told(ann, ids[0]!, 0), 'nobody is told of a payment that was refused').toEqual([]);
  });

  it('no date means the today of the company\'s time zone, the day that the window of one report starts with', async () => {
    // At every hour one of the two has another day than UTC.
    const zone = new Date().getUTCHours() < 10 ? 'Pacific/Pago_Pago' : 'Pacific/Kiritimati';
    const { tenantId } = await verify.contextFor(admin);
    // Default timezone, as Setup stores it for the company.
    await verify.seed('sys_setting', [{ namespace: 'localization', key: 'timezone', scope: 'tenant', organization_id: tenantId, value: zone }]);
    const [setting] = await verify.rows('sys_setting', { namespace: 'localization', key: 'timezone' });
    const ids = [await approved(ann, 10), await approved(bob, 10)];
    try {
      const today = new Intl.DateTimeFormat('en-CA', { timeZone: zone }).format(new Date());
      expect(today).not.toBe(new Date().toISOString().slice(0, 10));
      const { body } = await call(accountant.token, 'GET', `/data/${REPORT}/${ids[0]}`);
      expect((body.record ?? body).pay_today).toBe(today);
      expect((await paySeveral(ids, {})).body.data).toMatchObject({ count: 2, payment_date: today });
      for (const id of ids) expect((await report(id)).payment_date).toBe(today);
    } finally {
      await systemUpdate(verify, 'sys_setting', { id: setting!.id, value: 'UTC' });
    }
  });

  it('0.10 and 0.20 are 0.30, and 0.01 and 0.14 are 0.15', async () => {
    for (const [one, two, total] of [[0.1, 0.2, 0.3], [0.01, 0.14, 0.15]] as const) {
      expect((await paySeveral([await approved(ann, one), await approved(bob, two)])).body.data.total).toBe(total);
    }
  });

  it('the answer in the window says how many and the total, in each language', () => {
    for (const message of [action(SEVERAL).successMessage, ...LOCALES.map((l) => (packFor(l) as AnyRec).objects[REPORT]._actions[SEVERAL].successMessage)]) {
      expect(message.source ?? message).toMatch(/\{\{ result\.count \}\}.*\{\{ result\.total \| number:2 \}\}/);
    }
  });

  it('the button is offered to accountants only, on approved reports', () => {
    const shown = (position: string, status = 'approved'): boolean => conditionHolds(
      verify, String(action(SEVERAL).visible.source).replaceAll('current_user', 'vars.reader'), { reader: { positions: [position, 'everyone'] }, record: { status } },
    );
    expect(shown('hr_expense_accountant')).toBe(true);
    for (const position of ['hr_finance_manager', 'hr_specialist', 'hr_employee', 'org_owner', 'platform_admin']) expect(shown(position), position).toBe(false);
    for (const status of ['draft', 'submitted', 'paid', 'rejected']) expect(shown('hr_expense_accountant', status), status).toBe(false);
  });

  it('every report in the way is named, and one deleted a moment ago is counted', async () => {
    const [waiting, draft, fine] = [await submitted(ann, 10), await submitted(bob, 10), await approved(ann, 10)];
    await decide(draft, 'recall', bob);
    const gone = await approved(ann, 10);
    // The platform has looked at the selection; the action, which holds it, no longer finds this one.
    const ql = verify.kernel.getService<AnyRec>('objectql');
    const real = ql.find.bind(ql);
    const spy = vi.spyOn(ql, 'find').mockImplementation((async (object: string, query: AnyRec = {}, ...rest: unknown[]) => {
      const rows = (await real(object, query, ...rest)) as AnyRec[];
      return object === REPORT && Array.isArray(query.fields) && query.fields.includes('reimbursable_amount') ? rows.filter((r) => r.id !== gone) : rows;
    }) as never);
    const { status, message } = await paySeveral([fine, waiting, draft, gone]);
    spy.mockRestore();
    expect(status, message).toBe(409);
    const lines = String(message).split('\n');
    expect(lines.slice(0, -1).sort()).toEqual([
      ...(await Promise.all([waiting, draft].map(async (id) => { const r = await report(id); return `Expense report ${r.report_number} (${r.name}) is not approved.`; }))),
      'Selected reports that no longer exist: 1.',
    ].sort());
    expect(lines.at(-1)).toBe('Nothing was marked as paid.');
    expect((await report(fine)).status).toBe('approved');
  });

  it('nothing selected, or a date in the future, is refused, and so is everybody who does not pay', async () => {
    const id = await approved(ann, 10);
    expect([await paySeveral([])].map((a) => [a.status, a.message])).toEqual([[400, 'Select the expense reports to mark as paid.']]);
    const future = await paySeveral([id], { payment_date: new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10) });
    expect([future.status, future.message]).toEqual([400, 'Paid On cannot be in the future. Enter the day the payment was made.']);
    for (const who of [finance, ann, manager]) expect((await paySeveral([id], undefined, who.token)).status).toBe(403);
    expect((await report(id)).status).toBe('approved');
  });

  it('two of one trip and one of another: both trips close, and each only once all its reports are paid', async () => {
    const [one, two] = [await trip('2026-12-03'), await trip('2026-12-03')];
    const ids = [await approved(ann, 10, { trip: one }), await approved(ann, 20, { trip: one }), await approved(ann, 30, { trip: two })];
    const late = await approved(ann, 5, { trip: two });
    expect((await paySeveral(ids)).status).toBe(200);
    expect([(await row('hr_expense_request', one)).status, (await row('hr_expense_request', two)).status]).toEqual(['closed', 'approved']);
    expect((await paySeveral([late])).status).toBe(200);
    expect((await row('hr_expense_request', two)).status).toBe('closed');
  });

  it('Reports to Pay offers it for the ticked reports as one call, says how many and adds the list up', () => {
    const views = ((stack as AnyRec).views as AnyRec[]).map((v) => v.listViews?.expense_reports_to_pay).filter(Boolean);
    expect(views).toHaveLength(1);
    expect(views[0].bulkActionDefs).toEqual([expect.objectContaining({ name: SEVERAL, operation: 'custom', execution: 'aggregate' })]);
    expect(views[0].bulkActionDefs[0].confirmText.source).toContain('{{count}}');
    expect(views[0].columns).toContainEqual({ field: 'reimbursable_amount', summary: 'sum' });
    for (const locale of LOCALES.slice(1)) {
      expect((packFor(locale) as AnyRec).objects[REPORT]._views.expense_reports_to_pay.bulkActions[SEVERAL].confirmText, locale).toContain('{{count}}');
    }
  });
});

describe('the employee is told', () => {
  it('once, when a report is paid, alone or with others: number, amount and day, and a later report of the same trip, which writes its new sum on the paid one, tells nothing again', async () => {
    const id = await trip('2026-12-03');
    const [first, second] = [await approved(ann, 1123.45, { trip: id }), await approved(ann, 20, { trip: id })];
    await payOne(first);
    await paySeveral([second]);
    await told(ann, second, 1);
    await submitted(ann, 7, { trip: id });
    const { report_number, request_reported_amount } = await report(first);
    expect(request_reported_amount, 'the paid report was written again').toBe(1150.45);
    expect(await told(ann, first, 1)).toEqual([`Expense report ${report_number} is paid | Paid back to you on December 10, 2026: 1,123.45.`]);
  });

  it('in their own language, and the notice opens the report', async () => {
    const says: Record<string, [paid: string, undone: string]> = {
      'zh-CN': ['报销单 # 已付款 | 2026年12月10日报销给你：1,234.50。', '报销单 # 的已付款标记已撤销 | 2026年12月10日付款 1,234.50 是误标记。报销单回到已批准，等待付款。'],
      'ja-JP': ['経費精算書 # が支払われました | 2026年12月10日の払戻額：1,234.50。', '経費精算書 # の支払済みが取り消されました | 2026年12月10日の 1,234.50 の支払いは誤って記録されたものです。精算書は承認済みに戻り、支払いを待っています。'],
      'es-ES': ['El informe de gastos # está pagado | Reembolsado el 10 de diciembre de 2026: 1234,50.', 'El informe de gastos # ya no está marcado como pagado | El pago de 1234,50 del 10 de diciembre de 2026 se marcó por error. El informe está aprobado y espera su pago.'],
      en: ['Expense report # is paid | Paid back to you on December 10, 2026: 1,234.50.', 'Expense report # is no longer marked as paid | The payment of 1,234.50 on December 10, 2026 was marked by mistake. The report is Approved and waits for its payment.'],
    };
    for (const [locale, [paid, undone]] of Object.entries(says)) {
      await systemUpdate(verify, 'sys_user', { id: bob.id, locale });
      const id = await approved(bob, 1234.5);
      const { report_number } = await report(id);
      await payOne(id);
      expect(await told(bob, id, 1), locale).toEqual([paid.replace('#', report_number)]);
      await undo(id);
      expect((await told(bob, id, 2)).sort(), locale).toEqual([paid, undone].map((text) => text.replace('#', report_number)).sort());
      const messages = (await verify.rows('sys_inbox_message', { user_id: bob.id })).filter((m) => String(m.title).includes(report_number));
      for (const message of messages) expect(message.action_url).toContain(id);
    }
  });

  it('⛔ never with the bank account, and none of what was written or answered holds it', async () => {
    const id = await approved(ann, 77);
    const answers = [await payOne(id), await undo(id), await paySeveral([id])];
    expect(answers.map((a) => a.status)).toEqual([200, 200, 200]);
    expect(await told(ann, id, 3)).toHaveLength(3);
    for (const object of ['sys_inbox_message', 'sys_automation_run', 'sys_audit_log', 'sys_activity', 'sys_notification', REPORT]) {
      // The trail of the bank account itself has it, for whoever may read it there (#70).
      const rows = (await verify.rows(object, {})).filter((r) => r.object_name !== 'hr_employee_bank_account');
      expect(rows.length, `${object}: there is something to look at`).toBeGreaterThan(0);
      expect(rows.filter((r) => JSON.stringify(r).includes(NUMBER)).map((r) => r.id), object).toEqual([]);
    }
    expect(JSON.stringify(answers)).not.toContain(NUMBER);
    for (const name of [ONE, SEVERAL, UNDO]) expect(action(name).ai?.exposed ?? false, `${name} is offered to no assistant`).toBe(false);
  });
});

describe('a wrong mark is taken back', () => {
  it('by an administrator: Approved again, no date and no reference, approved when it was, its expenses untouched, and both in the history', async () => {
    const id = await approved(ann, 50);
    const { approved_date } = await report(id);
    await payOne(id, { payment_date: '2026-12-10', payment_reference: 'WRONG-1' });
    expect((await undo(id)).status).toBe(200);
    expect(await report(id)).toMatchObject({ status: 'approved', payment_date: null, payment_reference: null, approved_date });
    expect((await verify.rows('hr_expense', { hr_expense_report: id })).map((e) => e.status)).toEqual(['approved']);
    const changes = (await verify.rows('sys_audit_log', { record_id: id })).filter((e) => JSON.stringify(e.old_value ?? '').includes('WRONG-1'));
    expect(changes, 'one change that had them before').toHaveLength(1);
    expect(JSON.stringify(changes[0]!.old_value)).toContain('2026-12-10');
    expect(changes[0]!.user_id).toBe((await verify.contextFor(admin)).userId);
    expect((await payOne(id, { payment_date: '2026-12-11' })).status, 'it is paid again').toBe(200);
    expect(await report(id)).toMatchObject({ status: 'paid', payment_date: '2026-12-11' });
  });

  it('however long ago it was paid', async () => {
    const id = await approved(ann, 50);
    await payOne(id, { payment_date: '2024-02-29' });
    expect((await undo(id)).status).toBe(200);
  });

  it('by nobody else: the button is not offered and the API refuses it, in each language', async () => {
    const id = await approved(ann, 50);
    await payOne(id);
    const say = {
      en: 'Only an administrator undoes Mark as Paid.', 'zh-CN': '只有管理员可以撤销付款标记。',
      'ja-JP': '支払済みを取り消せるのは管理者のみです。', 'es-ES': 'Solo un administrador deshace un pago marcado.',
    };
    for (const locale of LOCALES) {
      for (const who of [accountant, finance]) expect([(await undo(id, who.token, locale))].map((a) => [a.status, a.message])).toEqual([[403, say[locale]]]);
    }
    expect((await undo(id, ann.token)).status).toBe(403);
    expect((await report(id)).status).toBe('paid');
    const shown = (positions: string[], status = 'paid'): boolean => conditionHolds(
      verify, String(action(UNDO).visible.source).replaceAll('current_user', 'vars.reader'), { reader: { positions }, record: { status } },
    );
    for (const position of ['platform_admin', 'org_owner', 'org_admin']) expect(shown([position]), position).toBe(true);
    for (const position of ['hr_expense_accountant', 'hr_finance_manager', 'hr_specialist', 'hr_employee', 'everyone']) expect(shown([position]), position).toBe(false);
    for (const status of ['draft', 'submitted', 'approved', 'rejected']) expect(shown(['org_owner'], status), status).toBe(false);
  });

  it('from the report\'s page, which asks first and says what happens', () => {
    expect(action(UNDO).locations).toEqual(['record']);
    expect(action(UNDO).confirmText.source ?? action(UNDO).confirmText)
      .toBe('Set this expense report back to Approved? Paid On and Payment Reference are emptied and stay in the history, and the employee gets a notice. A trip that a payment closed is Approved again.');
    expect((packFor('zh-CN') as AnyRec).objects[REPORT]._actions[UNDO].confirmText)
      .toBe('把这张报销单退回已批准？付款日期和付款参考号会清空，并保留在历史记录中；员工会收到通知。因付款而关闭的出差申请会回到已批准。');
    expect((packFor('en') as AnyRec).objects[REPORT]._actions[UNDO].confirmText).toMatch(/^Set this expense report back to Approved\?/);
  });

  it('only from Paid', async () => {
    const id = await approved(ann, 50);
    const { name } = await report(id);
    expect([await undo(id)].map((a) => [a.status, a.message])).toEqual([[409, `Expense report ${name} is not marked as paid, so there is nothing to undo.`]]);
    expect(await told(ann, id, 0)).toEqual([]);
  });

  it('and not by writing the status, an administrator included, through a change or an import', async () => {
    const id = await approved(ann, 50);
    await payOne(id);
    const say = {
      en: 'A paid expense report goes back to Approved when an administrator chooses Undo Mark as Paid, and in no other way.',
      'zh-CN': '已付款的报销单，只有管理员用「撤销付款标记」时才会回到已批准，没有别的办法。',
      'ja-JP': '支払済みの経費精算書が承認済みに戻るのは、管理者が「支払済みを取り消す」を選んだときだけです。',
      'es-ES': 'Un informe de gastos pagado vuelve a Aprobado cuando un administrador elige Deshacer el pago marcado, y de ninguna otra forma.',
    };
    for (const locale of LOCALES) {
      const answer = await call(admin, 'PATCH', `/data/${REPORT}/${id}`, { status: 'approved' }, locale);
      expect([answer.status, answer.message], locale).toEqual([403, say[locale]]);
    }
    for (const who of [ann, finance, accountant]) expect((await call(who.token, 'PATCH', `/data/${REPORT}/${id}`, { status: 'approved' })).status).toBeGreaterThanOrEqual(400);
    for (const status of ['draft', 'submitted', 'rejected']) expect((await call(admin, 'PATCH', `/data/${REPORT}/${id}`, { status })).status, status).toBeGreaterThanOrEqual(400);
    for (const token of [admin, ann.token, finance.token, accountant.token]) {
      await call(token, 'POST', `/data/${REPORT}/import`, { format: 'json', rows: [{ id, status: 'approved' }], writeMode: 'update', matchFields: ['id'] });
    }
    expect(await report(id)).toMatchObject({ status: 'paid', payment_date: '2026-12-10', payment_reference: 'REF-1' });
  });
});

describe('the trip of a mark that is taken back', () => {
  const tripNow = async (id: string): Promise<string> => (await row('hr_expense_request', id)).status;

  it('is Approved again when this payment closed it, and the right payment closes it', async () => {
    const id = await trip('2026-12-03');
    const paid = await approved(ann, 50, { trip: id });
    await payOne(paid);
    expect(await tripNow(id)).toBe('closed');
    await undo(paid);
    expect(await row('hr_expense_request', id)).toMatchObject({ status: 'approved', reported_amount: 50 });
    await payOne(paid);
    expect(await tripNow(id)).toBe('closed');
  });

  it('is Approved again when another report was paid later and closed it: one of its reports is unpaid', async () => {
    const id = await trip('2026-12-03');
    const [first, second] = [await approved(ann, 50, { trip: id }), await approved(ann, 60, { trip: id })];
    await payOne(first);
    await payOne(second);
    await undo(first);
    expect(await tripNow(id)).toBe('approved');
    expect((await report(second)).status).toBe('paid');
    await payOne(first);
    expect(await tripNow(id)).toBe('closed');
  });

  it('stays Closed when it was closed by hand, also after a payment had closed it before', async () => {
    const close = (id: string) => call(ann.token, 'POST', `/actions/hr_expense_request/close_expense_request`, { recordId: id, params: {} });
    const id = await trip(new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10));
    const early = await approved(ann, 50, { trip: id });
    await payOne(early);
    expect((await close(id)).status).toBe(200);
    await undo(early);
    expect(await tripNow(id)).toBe('closed');

    const past = await trip('2026-12-03');
    const paid = await approved(ann, 50, { trip: past });
    await payOne(paid);
    const late = await submitted(ann, 5, { trip: past });
    await decide(late, 'recall', ann);
    expect((await close(past)).status).toBe(200);
    await undo(paid);
    expect(await tripNow(past)).toBe('closed');
  });

  it('nobody can claim by hand that a payment closed it', async () => {
    const id = await trip('2026-12-03');
    for (const token of [ann.token, admin]) await call(token, 'PATCH', `/data/hr_expense_request/${id}`, { status: 'approved', closed_by_payment: true });
    expect((await row('hr_expense_request', id)).closed_by_payment).toBeFalsy();
  });
});
