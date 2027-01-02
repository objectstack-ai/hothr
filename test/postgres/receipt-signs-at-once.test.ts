// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { afterAll, beforeAll, expect, test } from 'vitest';
import { expectOk, startApp, type RunningApp } from '../kit/app';
import { people, type Person } from '../kit/people';

/**
 * Two people enter and send one receipt number in the same moment (#58). Neither may see the other's expense while it is being
 * saved, so the sign is judged again when the expense is sent: no approver gets two reports with one number and no sign.
 * And a receipt that is added or removed in the moment its report moves stops neither.
 */
let app: RunningApp;
let two: [Person, Person];
let finance: Person;
beforeAll(async () => {
  app = await startApp('objectstack.config.ts');
  two = (await people(app, 2, 'hr_employee')) as [Person, Person];
  [finance] = (await people(app, 1, 'hr_finance_manager')) as [Person];
});
afterAll(() => app?.stop());

const GAPS = [0, 0, 5, 10, 20, 40, 80];
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const enter = (person: Person, receipt_number: string) =>
  person.user.create('hr_expense', { name: 'Taxi', expense_date: '2026-11-02', category: 'travel', amount: 40, receipt_number });
const send = async (person: Person, id: string) => expectOk(await person.user.action('hr_expense', 'submit_for_reimbursement', {}, id), 'submit');
const marked = async (ids: string[]) =>
  (await app.database.query<{ n: number }>(
    `select r.expenses_with_repeated_number::int as n from hr_expense e join hr_expense_report r on r.id = e.hr_expense_report
     where e.id in (${ids.map((id) => `'${id}'`).join(', ')})`,
  )).map((row) => row.n);

test.each(GAPS.map((gap, n) => [gap, n]))('entered %i ms apart (%i), then sent at once: both reports carry the sign', async (gap, n) => {
  const [first, second] = two;
  const made = await Promise.all([enter(first, `at once ${n}`), wait(gap).then(() => enter(second, `ATONCE${n}`))]);
  await Promise.all([send(first, made[0].id), wait(gap).then(() => send(second, made[1].id))]);
  expect(await marked(made.map((row) => row.id))).toEqual([1, 1]);
});

/** Uploads a receipt and answers the call that attaches it, as the Attachments tab does. */
const upload = async ({ user }: Person, expense: string) => {
  const { data } = expectOk(await user.call('POST', '/storage/upload/presigned', { filename: 'r.txt', mimeType: 'text/plain', size: 2, scope: 'attachments' }), 'presign');
  const put = await fetch(new URL(data.uploadUrl, app.origin), { method: data.method, headers: data.headers, body: 'ok' });
  expect(put.ok).toBe(true);
  return () => user.call('POST', '/storage/upload/complete', { fileId: data.fileId, attachTo: { parentObject: 'hr_expense', parentId: expense } });
};

/** A receipt that is added moves the count on the report, and whoever moves the report moves its expenses. */
test('a receipt is attached while its report is sent, recalled, sent again or approved: both are done, and the report counts it', async () => {
  const [person] = two;
  const pending = async (report: string) =>
    (await app.database.query<{ id: string }>(`select id from sys_approval_request where record_id = '${report}' and status = 'pending'`))[0]!.id;
  for (const gap of [...GAPS, 2, 8, 15, 30]) {
    const { id } = await enter(person, '');
    const beside = async (doing: string, work: () => ReturnType<typeof person.user.call>, status: string, receipts: number) => {
      const attach = await upload(person, id);
      const [done, attached] = await Promise.all([work(), wait(gap).then(attach)]);
      expectOk(done, `${doing}, ${gap} ms`);
      expectOk(attached, `attach beside ${doing}, ${gap} ms`);
      const stored = () => app.database.query<{ id: string }>(
        `select r.id, r.status, e.status as expense, r.expenses_without_receipt::int as missing, e.receipt_count::int as receipts
         from hr_expense e join hr_expense_report r on r.id = e.hr_expense_report where e.id = '${id}'`,
      );
      await expect.poll(stored, { message: `${doing}, ${gap} ms`, timeout: 5_000 }).toEqual([{ id: expect.any(String), status, expense: status, missing: 0, receipts }]);
      return (await stored())[0]!.id;
    };
    const report = await beside('submit', () => person.user.action('hr_expense', 'submit_for_reimbursement', {}, id), 'submitted', 1);
    const first = await pending(report);
    await beside('recall', () => person.user.call('POST', `/approvals/requests/${first}/recall`, { comment: 'x' }), 'draft', 2);
    await beside('send again', () => person.user.call('PATCH', `/data/hr_expense_report/${report}`, { status: 'submitted' }), 'submitted', 3);
    const second = await pending(report);
    await beside('approve', () => finance.user.call('POST', `/approvals/requests/${second}/approve`, { comment: 'ok' }), 'approved', 4);
  }
});

test('the sign waits for the report before it holds the expense, the order of every write', async () => {
  const [person] = two;
  const { id } = await enter(person, '');
  const { data } = await send(person, id);
  const report = (data.result ?? data).id as string;
  const attach = await upload(person, id);
  const letGo = await app.database.hold(`select id from hr_expense_report where id = '${report}' for update`);
  try {
    expectOk(await attach(), 'attach');
    await app.database.waiting(1);
    expect(await app.database.query(`select id from hr_expense where id = '${id}' for update nowait`), 'nobody holds the expense').toEqual([{ id }]);
  } finally {
    await letGo();
  }
  await expect.poll(() => app.database.query(`select expenses_without_receipt::int as missing from hr_expense_report where id = '${report}'`), { timeout: 5_000 }).toEqual([{ missing: 0 }]);
});

test('the only receipt is removed while its report is recalled: the count follows', async () => {
  const [person] = two;
  for (const gap of GAPS) {
    const { id } = await enter(person, '');
    const { attachmentId } = expectOk(await (await upload(person, id))(), 'attach').data;
    const { data } = await send(person, id);
    const report = (data.result ?? data).id as string;
    const [approval] = await app.database.query<{ id: string }>(`select id from sys_approval_request where record_id = '${report}'`);
    const [recalled, removed] = await Promise.all([
      person.user.call('POST', `/approvals/requests/${approval!.id}/recall`, { comment: 'x' }),
      wait(gap).then(() => person.user.call('DELETE', `/data/sys_attachment/${attachmentId}`)),
    ]);
    expectOk(recalled, 'recall');
    expectOk(removed, 'remove');
    await expect.poll(() => app.database.query(`select status, expenses_without_receipt::int as missing from hr_expense_report where id = '${report}'`), { timeout: 5_000 })
      .toEqual([{ status: 'draft', missing: 1 }]);
  }
});
