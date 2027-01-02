// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { expectOk, startApp, type Answer, type RunningApp, type User } from '../kit/app';
import { people, type Person } from '../kit/people';

/**
 * Two calls in the same moment on a report or a travel request that is already there (#16, #37): one is carried out, and the other
 * is judged on what the first one left. Nobody is asked to approve twice, and no report is sent empty.
 */
let app: RunningApp;
let employee: Person;
let finance: Person;
let accountant: Person;
beforeAll(async () => {
  app = await startApp('objectstack.config.ts');
  [employee] = (await people(app, 1, 'hr_employee')) as [Person];
  [finance] = (await people(app, 1, 'hr_finance_manager')) as [Person];
  [accountant] = (await people(app, 1, 'hr_expense_accountant')) as [Person];
});
afterAll(() => app?.stop());

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const until = async <T>(what: string, read: () => Promise<T | undefined>): Promise<T> => {
  for (const deadline = Date.now() + 20_000; Date.now() < deadline; await wait(20)) {
    const found = await read();
    if (found) return found;
  }
  throw new Error(`Waited too long for ${what}.`);
};
type Objects = 'hr_expense' | 'hr_expense_report' | 'hr_expense_request';
const patch = (object: Objects, id: string, values: Record<string, unknown>, who = employee.user) => who.call('PATCH', `/data/${object}/${id}`, values);
const remove = (object: Objects, id: string, who = employee.user) => who.call('DELETE', `/data/${object}/${id}`);
const submit = (report: string) => patch('hr_expense_report', report, { status: 'submitted' });

let made = 0;
const newExpense = async () => {
  const name = `Taxi ${++made}`;
  const { id } = await employee.user.create('hr_expense', { name, expense_date: '2026-11-02', category: 'travel', amount: 40 });
  return { id, name };
};
const newTrip = async () => {
  const name = `Trip ${++made}`;
  const { id } = await employee.user.create('hr_expense_request', {
    name, destination: 'Beijing', start_date: '2026-12-01', end_date: '2026-12-03', estimated_amount: 500,
  });
  return { id, name };
};
const decide = async (who: Person, record: string, decision: 'approve' | 'recall' | 'reject') => {
  const { id } = await until('the approval', async () =>
    (await app.database.query<{ id: string }>(`select id from sys_approval_request where record_id = '${record}' and status = 'pending'`))[0]);
  expectOk(await who.user.call('POST', `/approvals/requests/${id}/${decision}`, { comment: 'ok' }), decision);
};
const approvedTrip = async () => {
  const { id } = await newTrip();
  expectOk(await patch('hr_expense_request', id, { status: 'submitted' }), 'submit the trip');
  await decide(finance, id, 'approve');
  return id;
};
/** A report with one expense of 40.00, which its employee recalled or finance approved. */
const report = async (now: 'draft' | 'approved', trip?: string) => {
  const expense = await newExpense();
  const action = trip ? 'submit_trip_for_reimbursement' : 'submit_for_reimbursement';
  const sent = await employee.user.action('hr_expense', action, { _selectedIds: [expense.id], ...(trip && { hr_expense_request: trip }) });
  expectOk(sent, action);
  // The title: the employee, the first one made, the number of the report and the day of the expense.
  const [{ id, title }] = await app.database.query<{ id: string; title: string }>(
    `select r.id, r.name as title from hr_expense e join hr_expense_report r on r.id = e.hr_expense_report where e.id = '${expense.id}'`,
  );
  expect(title).toMatch(/^user1 · ER-\d{4,} · 2026-11-02$/);
  if (now === 'draft') await decide(employee, id, 'recall');
  else await decide(finance, id, 'approve');
  return { id, title, expense };
};

const said = (answer: Answer) => (answer.ok ? 200 : [answer.status, answer.code, answer.message]);
/** Sends both while the row is held, so that they wait for it in this order and then go on. */
const inOrder = async (object: Objects, id: string, first: () => Promise<Answer>, second: () => Promise<Answer>) => {
  const letGo = await app.database.hold(`select id from ${object} where id = '${id}' for update`);
  const calls: Promise<Answer>[] = [];
  try {
    for (const call of [first, second]) {
      calls.push(call());
      await app.database.waiting(calls.length);
    }
  } finally {
    await letGo();
  }
  return (await Promise.all(calls)).map(said);
};
const stored = async (id: string) => {
  const [row] = await app.database.query<{ status: string; total: string; expenses: number }>(
    `select r.status, r.total_amount::numeric(12, 2)::text as total, (select count(*)::int from hr_expense e where e.hr_expense_report = r.id) as expenses
     from hr_expense_report r where r.id = '${id}'`,
  );
  return row;
};
/** Every approval that was opened for the record since it was last recalled. An approval opens a moment after the save, so this waits a little. */
const openApprovals = async (record: string) => {
  await wait(400);
  return (await app.database.query(`select id from sys_approval_request where record_id = '${record}' and status = 'pending'`)).length;
};

const SENT = { status: 'submitted', total: '40.00', expenses: 1 };
const reportSent = (title: string) => [409, 'RECORD_LOCKED', `Expense report ${title} has already been submitted and is waiting for approval. Recall it to change it.`];
const tripSent = (name: string) => [409, 'RECORD_LOCKED', `Travel request ${name} has already been submitted and is waiting for approval. Recall it to change it.`];
const onSentReport = (name: string, title: string) =>
  [409, 'RECORD_LOCKED', `Expense ${name} is on report ${title}, which is waiting for approval. Recall the report to change it.`];
const noExpenses = (title: string) => [400, 'VALIDATION_FAILED', `Add an expense to ${title} before submitting it.`];

describe('submitted twice: one approval', () => {
  const draftReport = async () => {
    const { id, title } = await report('draft');
    return { id, title, refused: reportSent(title) };
  };
  const draftTrip = async () => {
    const { id, name } = await newTrip();
    return { id, refused: tripSent(name) };
  };
  describe.each([
    ['a report', 'hr_expense_report', 'submit_expense_report', draftReport],
    ['a travel request', 'hr_expense_request', 'submit_expense_request', draftTrip],
  ] as const)('%s', (_label, object, button, draft) => {
    test.each(['the button', 'a status change'] as const)('with %s', async (door) => {
      const { id, refused } = await draft();
      const send = () => (door === 'the button' ? employee.user.action(object, button, {}, id) : patch(object, id, { status: 'submitted' }));
      expect(await inOrder(object, id, send, send)).toEqual([200, refused]);
      expect(await openApprovals(id)).toBe(1);
    });

    test('with any gap between the two', async () => {
      for (const gap of [0, 20, 60, 130]) {
        const { id } = await draft();
        const answers = await Promise.all([0, gap].map((ms) => wait(ms).then(() => patch(object, id, { status: 'submitted' }))));
        // The platform says it once the approval has opened, HotHR before: both are this refusal.
        expect(answers.map((answer) => answer.code ?? answer.status).sort(), JSON.stringify(answers)).toEqual([200, 'RECORD_LOCKED']);
        expect(await openApprovals(id), `${gap} ms apart`).toBe(1);
      }
    });
  });

  test('before the approval has opened, a sent report or request is not sent again and not changed', async () => {
    const cases = [
      { object: 'hr_expense_report', change: { name: 'Renamed' }, ...(await draftReport()) },
      { object: 'hr_expense_request', change: { estimated_amount: 9000 }, ...(await draftTrip()) },
    ] as const;
    for (const { object, change, id, refused } of cases) {
      // No approval can be written: the save is done, and its approval waits.
      const letGo = await app.database.hold('lock table sys_approval_request in share mode');
      const calls = [patch(object, id, { status: 'submitted' })];
      try {
        await app.database.waiting(1);
        calls.push(patch(object, id, { status: 'submitted' }), patch(object, id, change));
        // Both are refused at once. One that went through would wait for an approval of its own.
        await Promise.race([Promise.all(calls.slice(1)), wait(2_000)]);
      } finally {
        await letGo();
      }
      expect((await Promise.all(calls)).map(said)).toEqual([200, refused, refused]);
      expect(await openApprovals(id)).toBe(1);
    }
  });

  test.each(['its employee', 'an administrator'])('a report or request that %s changes while it is sent stays as it was sent, and has one approval', async (who) => {
    const user = who === 'its employee' ? employee.user : app.owner;
    const cases = [
      { object: 'hr_expense_report', field: 'name', value: 'Renamed', ...(await draftReport()) },
      { object: 'hr_expense_request', field: 'destination', value: 'Shanghai', ...(await draftTrip()), title: 'Beijing' },
    ] as const;
    for (const { object, field, value, id, refused, title: stays } of cases) {
      const send = () => patch(object, id, { status: 'submitted' });
      expect(await inOrder(object, id, send, () => patch(object, id, { [field]: value }, user))).toEqual([200, refused]);
      expect(await app.database.query(`select ${field} as value from ${object} where id = '${id}'`)).toEqual([{ value: stays }]);
      expect(await openApprovals(id)).toBe(1);
    }
  });
});

describe('a Draft report is sent while its only expense is corrected', () => {
  const edit = (id: string) => patch('hr_expense', id, { amount: 50 });

  test('sent, then the expense deleted: it stays on the report', async () => {
    const { id, title, expense } = await report('draft');
    expect(await inOrder('hr_expense_report', id, () => submit(id), () => remove('hr_expense', expense.id))).toEqual([200, onSentReport(expense.name, title)]);
    expect(await stored(id)).toEqual(SENT);
  });

  test('the expense deleted, then sent: an empty report is not sent', async () => {
    const { id, title, expense } = await report('draft');
    expect(await inOrder('hr_expense_report', id, () => remove('hr_expense', expense.id), () => submit(id))).toEqual([200, noExpenses(title)]);
    expect(await stored(id)).toEqual({ status: 'draft', total: '0.00', expenses: 0 });
    expect(await openApprovals(id)).toBe(0);
  });

  test('sent, then the expense changed: it stays as it was sent', async () => {
    const { id, title, expense } = await report('draft');
    expect(await inOrder('hr_expense_report', id, () => submit(id), () => edit(expense.id))).toEqual([200, onSentReport(expense.name, title)]);
    expect(await stored(id)).toEqual(SENT);
  });

  test('the expense changed, then sent: the new amount is sent', async () => {
    const { id, expense } = await report('draft');
    expect(await inOrder('hr_expense_report', id, () => edit(expense.id), () => submit(id))).toEqual([200, 200]);
    expect(await stored(id)).toEqual({ ...SENT, total: '50.00' });
  });

  test('an expense changed and its report deleted, in both orders: the expense is free, with the new amount', async () => {
    for (const first of ['edit', 'delete']) {
      const { id, expense } = await report('draft');
      const calls = [() => edit(expense.id), () => remove('hr_expense_report', id)] as const;
      const [one, two] = first === 'edit' ? calls : [calls[1], calls[0]];
      expect(await inOrder('hr_expense_report', id, one, two)).toEqual([200, 200]);
      expect(await stored(id)).toBeUndefined();
      expect(await app.database.query(`select amount::int, status, hr_expense_report from hr_expense where id = '${expense.id}'`))
        .toEqual([{ amount: 50, status: 'draft', hr_expense_report: null }]);
    }
  });

  test('with any gap between the two: no empty report is sent, and no call is stopped by the database', async () => {
    type Calls = (report: string, expense: string) => [() => Promise<Answer>, () => Promise<Answer>];
    const pairs: Calls[] = [
      (id, expense) => [() => submit(id), () => remove('hr_expense', expense)],
      (id, expense) => [() => edit(expense), () => submit(id)],
      (id, expense) => [() => remove('hr_expense', expense), () => submit(id)],
      (id, expense) => [() => edit(expense), () => remove('hr_expense_report', id)],
    ];
    for (const gap of [0, 20]) {
      for (const pair of pairs) {
        const { id, expense } = await report('draft');
        const [first, second] = pair(id, expense.id);
        const answers = await Promise.all([first(), wait(gap).then(second)]);
        expect(answers.filter((answer) => answer.code === 'LOCK_CONFLICT'), `${gap} ms: ${first} / ${second}`).toEqual([]);
        const left = await stored(id);
        expect(left?.status !== 'submitted' || left.expenses === 1, JSON.stringify(left ?? 'deleted')).toBe(true);
      }
    }
  });
});

describe('deleted while it is sent', () => {
  const sentStays = (title: string) => `Only a draft expense report can be deleted. Expense report ${title} has been submitted.`;

  test('a report that was sent first stays, an administrator\'s delete included', async () => {
    for (const who of [employee.user, app.owner]) {
      const { id, title } = await report('draft');
      expect(await inOrder('hr_expense_report', id, () => submit(id), () => remove('hr_expense_report', id, who)))
        .toEqual([200, [409, 'RECORD_LOCKED', sentStays(title)]]);
      expect(await stored(id)).toEqual(SENT);
      expect(await openApprovals(id)).toBe(1);
    }
  });

  test('a travel request that was sent first stays, an administrator\'s delete included', async () => {
    for (const who of [employee.user, app.owner]) {
      const { id, name } = await newTrip();
      const send = () => patch('hr_expense_request', id, { status: 'submitted' });
      expect(await inOrder('hr_expense_request', id, send, () => remove('hr_expense_request', id, who))).toEqual([200, [409, 'RECORD_LOCKED',
        `Only a draft travel request can be deleted. Travel request ${name} is waiting for approval; once it is approved, Cancel Trip calls it off.`]]);
      expect(await openApprovals(id)).toBe(1);
    }
  });
});

/** A report of 5,000.00, waiting for the Finance Managers: its employee has no manager. */
const large = async () => {
  const expense = await employee.user.create('hr_expense', { name: `Large ${++made}`, expense_date: '2026-11-02', category: 'travel', amount: 5000 });
  expectOk(await employee.user.action('hr_expense', 'submit_for_reimbursement', { _selectedIds: [expense.id] }), 'submit');
  const [{ id }] = await app.database.query<{ id: string }>(`select hr_expense_report as id from hr_expense where id = '${expense.id}'`);
  return id;
};

describe('a report of 5,000', () => {
  const both = async (first: User, second: User) => {
    const id = await large();
    const open = await until('the approval', async () =>
      (await app.database.query<{ id: string }>(`select id from sys_approval_request where record_id = '${id}' and status = 'pending'`))[0]);
    const answers = await Promise.all([first, second].map((who) => who.call('POST', `/approvals/requests/${open.id}/approve`, { comment: 'ok' })));
    expect(answers.filter((answer) => answer.ok), JSON.stringify(answers)).toHaveLength(1);
    const decided = await app.database.query<{ actor_id: string }>(`select actor_id from sys_approval_action where record_id = '${id}' and action = 'approve'`);
    expect(decided, 'one decision is on record').toHaveLength(1);
    return { id, by: decided[0]!.actor_id, status: (await stored(id))!.status };
  };

  test('decided by two Finance Managers at the same moment, and by one who clicks twice: one approval, and nobody is asked again', async () => {
    const [second] = (await people(app, 1, 'hr_finance_manager')) as [Person];
    for (const [a, b] of [[finance, second], [second, finance], [finance, finance]] as const) {
      const { id, by, status } = await both(a.user, b.user);
      expect([a.id, b.id]).toContain(by);
      expect(status).toBe('approved');
      expect(await openApprovals(id)).toBe(0);
    }
  });

  test('decided by a Finance Manager and an administrator at the same moment: the finance step follows only when the administrator was first', async () => {
    for (const order of [[finance.user, app.owner], [app.owner, finance.user]] as const) {
      const { id, by, status } = await both(...order);
      expect([status, await openApprovals(id)]).toEqual(by === finance.id ? ['approved', 0] : ['submitted', 1]);
    }
  });
});

test('a large report approved by a Finance Manager whose position has ended still needs one whose position has not', async () => {
  const DAY = 24 * 60 * 60 * 1000;
  for (const [days, status] of [[-1, 'submitted'], [1, 'approved']] as const) {
    const [dated] = (await people(app, 1, 'hr_employee')) as [Person];
    const valid_until = new Date(Date.now() + days * DAY).toISOString();
    expectOk(await app.owner.call('POST', '/data/sys_user_position', { user_id: dated.id, position: 'hr_finance_manager', valid_until }), 'assign');
    const id = await large();
    await decide(dated, id, 'approve');
    expect((await stored(id))!.status, `until ${valid_until}`).toBe(status);
    if (status === 'submitted') await decide(finance, id, 'approve');
    expect((await stored(id))!.status).toBe('approved');
  }
});

describe('paid', () => {
  const pay = (id: string, reference: string) =>
    accountant.user.action('hr_expense_report', 'mark_expense_report_paid', { payment_date: '2026-12-01', payment_reference: reference }, id);

  test('twice: the first payment stays on record', async () => {
    const { id, title } = await report('approved');
    expect(await inOrder('hr_expense_report', id, () => pay(id, 'first'), () => pay(id, 'second')))
      .toEqual([200, [409, 'CONFLICT', `Only an approved expense report is marked as paid. Expense report ${title} is not approved.`]]);
    expect(await app.database.query(`select status, payment_reference from hr_expense_report where id = '${id}'`))
      .toEqual([{ status: 'paid', payment_reference: 'first' }]);
  });

  test('while an administrator renames it: the title stays, and the answer says that the report changed', async () => {
    const { id, title } = await report('approved');
    const rename = () => patch('hr_expense_report', id, { name: 'Renamed' }, app.owner);
    expect(await inOrder('hr_expense_report', id, () => pay(id, 'first'), rename)).toEqual([200, [409, 'RECORD_LOCKED',
      `Expense report ${title} has changed in the meantime, so nothing was saved. Open it again to see where it stands.`]]);
  });

  test('while another report of the same trip is sent: both go through', async () => {
    const trip = await approvedTrip();
    const [paid, sent] = [await report('approved', trip), await report('draft', trip)];
    expect(await inOrder('hr_expense_report', paid.id, () => pay(paid.id, 'first'), () => submit(sent.id))).toEqual([200, 200]);
  });
});

test('two reports of one trip: one is corrected or deleted while the other is sent, and both go through', async () => {
  const trip = await approvedTrip();
  const calls = [
    (own: { id: string; expense: { id: string } }) => patch('hr_expense', own.expense.id, { amount: 50 }),
    (own: { id: string }) => remove('hr_expense_report', own.id),
  ];
  for (const call of calls) {
    const [own, other] = [await report('draft', trip), await report('draft', trip)];
    expect(await inOrder('hr_expense_report', own.id, () => call(own), () => submit(other.id))).toEqual([200, 200]);
    expect(await stored(other.id)).toEqual(SENT);
  }
});

describe('two reports of one trip are sent in the same moment', () => {
  /** What the report says of its trip, and the copy that its approver was given when it was sent. */
  const reported = async (id: string) => {
    const payload = await until('the approval', async () =>
      (await app.database.query<{ payload: string | Record<string, unknown> }>(
        `select payload_json as payload from sys_approval_request where record_id = '${id}' and status = 'pending'`))[0]?.payload);
    const copy = (typeof payload === 'string' ? JSON.parse(payload) : payload) as { request_reported_amount: number | string };
    const [row] = await app.database.query<{ now: string }>(
      `select request_reported_amount::numeric(12, 2)::text as now from hr_expense_report where id = '${id}'`);
    return { asked: Number(copy.request_reported_amount), now: Number(row!.now) };
  };

  test('with Submit: each approver is asked with the reports sent until then, and both end at the sum', async () => {
    const trip = await approvedTrip();
    const [one, two] = [await report('draft', trip), await report('draft', trip)];
    expect(await inOrder('hr_expense_request', trip, () => submit(one.id), () => submit(two.id))).toEqual([200, 200]);
    expect([await reported(one.id), await reported(two.id)]).toEqual([{ asked: 40, now: 80 }, { asked: 80, now: 80 }]);
  });

  test('with Submit, while the first is recalled or rejected: only what still counts is in the sum', async () => {
    for (const decision of ['recall', 'reject'] as const) {
      const trip = await approvedTrip();
      const [one, two] = [await report('draft', trip), await report('draft', trip)];
      expectOk(await submit(one.id), 'submit the first');
      await Promise.all([decide(decision === 'recall' ? employee : finance, one.id, decision), submit(two.id).then((sent) => expectOk(sent, 'submit the second'))]);
      const { asked, now } = await reported(two.id);
      expect([40, 80], 'the first was counted, or had gone').toContain(asked);
      expect(now, decision).toBe(40);
    }
  });

  test('with Submit for a Trip, with any gap between the two: neither is stopped, and both end at the sum', async () => {
    for (const gap of [0, 20, 60]) {
      const trip = await approvedTrip();
      const expenses = [await newExpense(), await newExpense()];
      const send = (id: string) => employee.user.action('hr_expense', 'submit_trip_for_reimbursement', { _selectedIds: [id], hr_expense_request: trip });
      const answers = await Promise.all(expenses.map(({ id }, i) => wait(i * gap).then(() => send(id))));
      expect(answers.map(said), `${gap} ms`).toEqual([200, 200]);
      const reports = await app.database.query<{ id: string }>(`select id from hr_expense_report where hr_expense_request = '${trip}'`);
      expect(reports).toHaveLength(2);
      const amounts = await Promise.all(reports.map(({ id }) => reported(id)));
      expect(amounts.map((amount) => amount.asked).sort((a, b) => a - b), `${gap} ms`).toEqual([40, 80]);
      expect(amounts.map((amount) => amount.now)).toEqual([80, 80]);
    }
  });
});

describe('a recalled report is sent while its trip is cancelled (#119)', () => {
  const cancel = (trip: string) => employee.user.action('hr_expense_request', 'cancel_expense_request', {}, trip);
  /** The report and its trip, and what the approval page says of the trip. */
  const now = async (id: string) => {
    const [row] = await app.database.query<{ status: string; cancelled: boolean | null; trip: string }>(
      `select r.status, r.request_cancelled as cancelled, t.status as trip from hr_expense_report r
       join hr_expense_request t on t.id = r.hr_expense_request where r.id = '${id}'`);
    const payload = await until('the approval', async () =>
      (await app.database.query<{ payload: string | Record<string, unknown> }>(
        `select payload_json as payload from sys_approval_request where record_id = '${id}' and status = 'pending'`))[0]?.payload);
    const copy = (typeof payload === 'string' ? JSON.parse(payload) : payload) as { request_cancelled?: boolean | null };
    return { ...row, asked: copy.request_cancelled ?? null };
  };
  const SAID = { status: 'submitted', cancelled: true, trip: 'cancelled' };

  test('in both orders: both go through, and the report says that the trip was cancelled', async () => {
    for (const first of ['sent', 'cancelled'] as const) {
      const trip = await approvedTrip();
      const { id } = await report('draft', trip);
      const calls = [() => submit(id), () => cancel(trip)] as const;
      const [one, two] = first === 'sent' ? calls : [calls[1], calls[0]];
      expect(await inOrder('hr_expense_request', trip, one, two), first).toEqual([200, 200]);
      expect(await now(id), first).toEqual({ ...SAID, asked: first === 'cancelled' ? true : null });
      expect(await openApprovals(id)).toBe(1);
    }
  });

  test('with any gap between the two: no call is stopped, and the report says it', async () => {
    for (const gap of [0, 10, 40, 100]) {
      for (const first of ['sent', 'cancelled'] as const) {
        const trip = await approvedTrip();
        const { id } = await report('draft', trip);
        const calls = [() => submit(id), () => cancel(trip)] as const;
        const [one, two] = first === 'sent' ? calls : [calls[1], calls[0]];
        const answers = await Promise.all([one(), wait(gap).then(two)]);
        expect(answers.map(said), `${first}, ${gap} ms`).toEqual([200, 200]);
        expect(await now(id), `${first}, ${gap} ms`).toMatchObject(SAID);
      }
    }
  });
});

test('a trip that is cancelled and closed at once is cancelled', async () => {
  const id = await approvedTrip();
  const move = (status: string) => () => patch('hr_expense_request', id, { status });
  const [{ name }] = await app.database.query<{ name: string }>(`select name from hr_expense_request where id = '${id}'`);
  expect(await inOrder('hr_expense_request', id, move('cancelled'), move('closed'))).toEqual([200, [409, 'RECORD_LOCKED',
    `Travel request ${name} has changed in the meantime, so nothing was saved. Open it again to see where it stands.`]]);
  expect(await app.database.query(`select status from hr_expense_request where id = '${id}'`)).toEqual([{ status: 'cancelled' }]);
});

describe('the last payment closes a trip, and a late report opens it (#56)', () => {
  const pay = (id: string) => accountant.user.action('hr_expense_report', 'mark_expense_report_paid', { payment_date: '2026-12-10' }, id);
  const send = (expense: string, trip: string) =>
    employee.user.action('hr_expense', 'submit_trip_for_reimbursement', { _selectedIds: [expense], hr_expense_request: trip });
  const tripNow = async (id: string) => (await app.database.query<{ status: string; reported: string }>(
    `select status, reported_amount::numeric(12, 2)::text as reported from hr_expense_request where id = '${id}'`))[0];
  const closedTrip = async () => {
    const trip = await approvedTrip();
    expectOk(await pay((await report('approved', trip)).id), 'pay');
    expect(await tripNow(trip)).toEqual({ status: 'closed', reported: '40.00' });
    return trip;
  };

  test('a trip whose last day is still to come stays Approved', async () => {
    const day = (days: number) => new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const { id } = await employee.user.create('hr_expense_request', {
      name: `Trip ${++made}`, destination: 'Beijing', start_date: day(0), end_date: day(1), estimated_amount: 500,
    });
    expectOk(await patch('hr_expense_request', id, { status: 'submitted' }), 'submit the trip');
    await decide(finance, id, 'approve');
    expectOk(await pay((await report('approved', id)).id), 'pay');
    expect(await tripNow(id)).toEqual({ status: 'approved', reported: '40.00' });
  });

  test('its last two reports paid at once: it closes', async () => {
    const trip = await approvedTrip();
    const [one, two] = [await report('approved', trip), await report('approved', trip)];
    expect(await inOrder('hr_expense_request', trip, () => pay(one.id), () => pay(two.id))).toEqual([200, 200]);
    expect(await tripNow(trip)).toEqual({ status: 'closed', reported: '80.00' });
  });

  test('a report sent while the payment closes the trip, in both orders: both go through, and the trip is open for it', async () => {
    for (const first of ['pay', 'send']) {
      const trip = await approvedTrip();
      const { id } = await report('approved', trip);
      const late = await newExpense();
      const calls = [() => pay(id), () => send(late.id, trip)] as const;
      const [one, two] = first === 'pay' ? calls : [calls[1], calls[0]];
      expect(await inOrder('hr_expense_request', trip, one, two)).toEqual([200, 200]);
      expect(await tripNow(trip), first).toEqual({ status: 'approved', reported: '80.00' });
    }
  });

  test('with any gap between the two: neither is stopped, and no trip is Closed with a report open', async () => {
    for (const gap of [-60, -20, 0, 20, 60]) {
      const trip = await approvedTrip();
      const { id } = await report('approved', trip);
      const late = await newExpense();
      const answers = await Promise.all([wait(Math.max(0, -gap)).then(() => pay(id)), wait(Math.max(0, gap)).then(() => send(late.id, trip))]);
      expect(answers.map(said), `${gap} ms`).toEqual([200, 200]);
      expect(await tripNow(trip), `${gap} ms`).toEqual({ status: 'approved', reported: '80.00' });
    }
  });

  test('two late reports of a closed trip at once: both are taken, and it closes with the second payment', async () => {
    const trip = await closedTrip();
    const late = [await newExpense(), await newExpense()] as const;
    expect(await inOrder('hr_expense_request', trip, () => send(late[0].id, trip), () => send(late[1].id, trip))).toEqual([200, 200]);
    expect(await tripNow(trip)).toEqual({ status: 'approved', reported: '120.00' });
    const reports = await app.database.query<{ id: string }>(`select id from hr_expense_report where hr_expense_request = '${trip}' and status = 'submitted'`);
    for (const [n, { id }] of reports.entries()) {
      await decide(finance, id, 'approve');
      expectOk(await pay(id), 'pay');
      expect((await tripNow(trip))!.status).toBe(n === 0 ? 'approved' : 'closed');
    }
  });

  test('a report sent while its traveler cancels the trip: it is refused, and the trip stays Cancelled', async () => {
    const trip = await approvedTrip();
    const late = await newExpense();
    const [cancelled, refused] = await inOrder('hr_expense_request', trip, () => patch('hr_expense_request', trip, { status: 'cancelled' }), () => send(late.id, trip));
    expect(cancelled).toBe(200);
    expect(refused).toEqual([400, 'VALIDATION_FAILED', expect.stringMatching(/is cancelled, so it takes no new expense report\.\nNothing was submitted\.$/)]);
    expect((await tripNow(trip))!.status).toBe('cancelled');
  });

  test('a report sent first, and the trip cancelled then: both go through, as one after the other', async () => {
    const trip = await approvedTrip();
    const late = await newExpense();
    expect(await inOrder('hr_expense_request', trip, () => send(late.id, trip), () => patch('hr_expense_request', trip, { status: 'cancelled' }))).toEqual([200, 200]);
    expect(await tripNow(trip)).toEqual({ status: 'cancelled', reported: '40.00' });
  });

  test('a report paid while its traveler cancels the trip: paid first, the trip is not cancelled (#84)', async () => {
    const cancel = (trip: string) => () => patch('hr_expense_request', trip, { status: 'cancelled' });
    const nameOf = async (trip: string) => (await app.database.query<{ name: string }>(`select name from hr_expense_request where id = '${trip}'`))[0]!.name;
    // Another report is open, so the payment leaves the trip Approved.
    const open = await approvedTrip();
    const { id } = await report('approved', open);
    await report('draft', open);
    expect(await inOrder('hr_expense_request', open, () => pay(id), cancel(open))).toEqual([200, [409, 'RECORD_LOCKED',
      `Travel request ${await nameOf(open)} has an expense report that is already paid, so it can no longer be cancelled. To end the trip, use Close Trip.`]]);
    expect(await tripNow(open)).toEqual({ status: 'approved', reported: '40.00' });
    // The last report: the payment closes the trip.
    const last = await approvedTrip();
    const only = await report('approved', last);
    expect(await inOrder('hr_expense_request', last, () => pay(only.id), cancel(last))).toEqual([200, [409, 'RECORD_LOCKED',
      `Travel request ${await nameOf(last)} has changed in the meantime, so nothing was saved. Open it again to see where it stands.`]]);
    expect(await tripNow(last)).toEqual({ status: 'closed', reported: '40.00' });
    // Cancelled first: the approved report is still paid, as it is a moment later.
    const gone = await approvedTrip();
    const ticket = await report('approved', gone);
    expect(await inOrder('hr_expense_request', gone, cancel(gone), () => pay(ticket.id))).toEqual([200, 200]);
    expect(await tripNow(gone)).toEqual({ status: 'cancelled', reported: '40.00' });
  });
});

describe('the legs of a travel request while it is sent (#69)', () => {
  const sendTrip = (id: string) => patch('hr_expense_request', id, { status: 'submitted' });
  const leg = (trip: string, destination: string) => ({ hr_expense_request: trip, kind: 'train', origin: 'Shanghai', destination, start_date: '2026-12-01' });
  const add = (trip: string) => employee.user.call('POST', '/data/hr_expense_request_line', leg(trip, 'Added'));
  const edit = (id: string, values: Record<string, unknown>) => employee.user.call('PATCH', `/data/hr_expense_request_line/${id}`, values);
  const legs = async (trip: string) => (await app.database.query<{ destination: string }>(
    `select destination from hr_expense_request_line where hr_expense_request = '${trip}' order by destination`)).map((row) => row.destination);
  const held = async (trip: string) => {
    const [{ request_number }] = await app.database.query<{ request_number: string }>(`select request_number from hr_expense_request where id = '${trip}'`);
    return [409, 'RECORD_LOCKED', `Travel request ${request_number} is Submitted, so its legs are held: only a Booking Reference can still be written. Recall it to Draft to change them.`];
  };
  /** A draft trip with one leg, and another draft trip to move it to. */
  const plan = async () => {
    const [{ id: trip }, { id: elsewhere }] = [await newTrip(), await newTrip()];
    const { id } = await employee.user.create('hr_expense_request_line', leg(trip, 'Planned'));
    return { trip, elsewhere, id };
  };
  type Plan = Awaited<ReturnType<typeof plan>>;
  const changes: [string, (own: Plan) => Promise<Answer>, string[]][] = [
    ['added', ({ trip }) => add(trip), ['Added', 'Planned']],
    ['changed', ({ id }) => edit(id, { destination: 'Changed' }), ['Changed']],
    ['removed', ({ id }) => employee.user.call('DELETE', `/data/hr_expense_request_line/${id}`), []],
    ['moved to another request', ({ id, elsewhere }) => edit(id, { hr_expense_request: elsewhere }), []],
  ];

  test.each(changes)('a leg %s: after the request was sent it is refused, and before it is part of what is sent', async (_what, change, after) => {
    const late = await plan();
    expect(await inOrder('hr_expense_request', late.trip, () => sendTrip(late.trip), () => change(late))).toEqual([200, await held(late.trip)]);
    expect(await legs(late.trip)).toEqual(['Planned']);
    expect(await openApprovals(late.trip)).toBe(1);
    const early = await plan();
    expect(await inOrder('hr_expense_request', early.trip, () => change(early), () => sendTrip(early.trip))).toEqual([200, 200]);
    expect(await legs(early.trip)).toEqual(after);
    expect(await openApprovals(early.trip)).toBe(1);
  });

  test('two legs added at once are numbered 1 and 2', async () => {
    const { id } = await newTrip();
    expect(await inOrder('hr_expense_request', id, () => add(id), () => add(id))).toEqual([200, 200]);
    const lines = await app.database.query<{ line_number: number }>(`select line_number::int from hr_expense_request_line where hr_expense_request = '${id}' order by line_number`);
    expect(lines).toEqual([{ line_number: 1 }, { line_number: 2 }]);
  });

  test('two legs that change places between two requests: neither call is stopped by the database', async () => {
    // Each call reaches the request it moves to first, unless both take the two in one order.
    for (const held of ['one', 'two'] as const) {
      const own = { one: await plan(), two: await plan() };
      const [here, there] = held === 'one' ? [own.one, own.two] : [own.two, own.one];
      const swap = [() => edit(there.id, { hr_expense_request: here.trip }), () => edit(here.id, { hr_expense_request: there.trip })] as const;
      expect(await inOrder('hr_expense_request', here.trip, ...swap), held).toEqual([200, 200]);
      const now = await app.database.query<{ id: string; trip: string }>(
        `select id, hr_expense_request as trip from hr_expense_request_line where id in ('${here.id}', '${there.id}')`);
      expect(new Map(now.map((line) => [line.id, line.trip]))).toEqual(new Map([[here.id, there.trip], [there.id, here.trip]]));
    }
  });
});

describe('two first decisions in the same moment on a report that needs two', () => {
  let spender: Person;
  let manager: Person;
  beforeAll(async () => {
    [spender, manager] = (await people(app, 2, 'hr_employee')) as [Person, Person];
    expectOk(await app.owner.call('POST', '/auth/admin/set-user-manager', { userId: spender.id, managerId: manager.id }), 'set the manager');
  });

  test.each([0, 10, 30, 80])('%i ms apart: one counts, and somebody else gives the second', async (gap) => {
    for (const both of [[manager.user, app.owner], [app.owner, manager.user], [manager.user, manager.user], [app.owner, app.owner]] as const) {
      const expense = await spender.user.create('hr_expense', { name: `Large ${++made}`, expense_date: '2026-11-02', category: 'travel', amount: 5000 });
      expectOk(await spender.user.action('hr_expense', 'submit_for_reimbursement', { _selectedIds: [expense.id] }), 'submit');
      const [{ id }] = await app.database.query<{ id: string }>(`select hr_expense_report as id from hr_expense where id = '${expense.id}'`);
      const waiting = () => app.database.query<{ id: string; asked: string }>(
        `select id, pending_approvers::text as asked from sys_approval_request where record_id = '${id}' and status = 'pending'`);
      const first = await until('the first approval', async () => (await waiting())[0]);
      const answers = await Promise.all(both.map((who, n) => wait(n * gap).then(() => who.call('POST', `/approvals/requests/${first.id}/approve`, { comment: 'ok' }))));
      expect(answers.some((answer) => answer.ok), JSON.stringify(answers)).toBe(true);
      const second = await until('the second approval', async () => (await waiting()).find((request) => request.id !== first.id));
      await wait(400);
      expect(await waiting(), 'one second approval').toHaveLength(1);
      const approvals = () => app.database.query<{ actor: string }>(`select actor_id as actor from sys_approval_action where record_id = '${id}' and action = 'approve'`);
      const [decided, ...more] = await approvals();
      expect(more, 'one of the two counts').toEqual([]);
      const [{ kept }] = await app.database.query<{ kept: string }>(`select first_approver as kept from hr_expense_report where id = '${id}'`);
      expect(kept).toBe(decided!.actor);
      expect(second.asked).toContain(finance.id);
      expect(second.asked).not.toContain(decided!.actor);
      await decide(finance, id, 'approve');
      expect((await stored(id))!.status).toBe('approved');
      expect((await approvals()).map(({ actor }) => actor).sort()).toEqual([decided!.actor, finance.id].sort());
    }
  });
});
