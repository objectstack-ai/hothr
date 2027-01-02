// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { expectOk, User, type RunningApp } from '../kit/app';
import { DEPARTMENTS, PEOPLE, REPORTS, type Line, type Report } from '../kit/demo-company';

const PASSWORD = 'Test-Pass-123';
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

export interface Employee {
  user: User;
  id: string;
}

/** A user who can sign in, with the position. */
export const enter = async ({ origin, owner }: RunningApp, key: string, name: string, position?: string | null): Promise<Employee> => {
  const email = `${key}@example.com`;
  expectOk(await owner.call('POST', '/auth/admin/create-user', { email, password: PASSWORD, name, mustChangePassword: false }), `create ${key}`);
  const { data } = expectOk(await new User(origin, email).call('POST', '/auth/sign-in/email', { email, password: PASSWORD }), `sign in ${key}`);
  if (position) await owner.create('sys_user_position', { user_id: data.user.id, position });
  return { user: new User(origin, email, data.token), id: data.user.id };
};

/** Decides the approval that waits for a record. */
export const decideOn = async ({ database }: RunningApp, { user }: Employee, record: string, decision: 'approve' | 'reject' | 'recall') => {
  for (const deadline = Date.now() + 20_000; ; await wait(50)) {
    const [open] = await database.query<{ id: string }>(`select id from sys_approval_request where record_id = '${record}' and status = 'pending'`);
    if (open) return expectOk(await user.call('POST', `/approvals/requests/${open.id}/${decision}`, { comment: 'ok' }), `${decision} by ${user.email}`);
    if (Date.now() > deadline) throw new Error(`No approval waits for ${user.email}.`);
  }
};

/**
 * Sets the demo company up on a running server, over HTTP, each report by the people of the design's table. Two dates of a report
 * are set by the app at the moment of the click, and nobody may change them: they are moved back beside the app, in its database.
 */
export const setUpCompany = async (app: RunningApp): Promise<Record<string, Employee>> => {
  const { owner, database } = app;
  const people: Record<string, Employee> = {};
  const organization = (await database.query<{ id: string }>('select id from sys_organization'))[0]!.id;

  for (const [key, name, , position] of PEOPLE) people[key] = await enter(app, key, name, position);

  const units: Record<string, string> = {};
  for (const [key, name, below] of DEPARTMENTS) {
    const unit = { name, kind: 'department', active: true, organization_id: organization, ...(below && { parent_business_unit_id: units[below] }) };
    units[key] = (await owner.create('sys_business_unit', unit)).id;
  }
  const join = async (who: string, department: string) =>
    (await owner.create('sys_business_unit_member', { business_unit_id: units[department], user_id: people[who]!.id, is_primary: true })).id;
  const memberships: Record<string, string> = {};
  for (const [key, , department] of PEOPLE) if (department) memberships[key] = await join(key, department);
  const manager = async (who: string, boss: string) =>
    expectOk(await owner.call('POST', '/auth/admin/set-user-manager', { userId: people[who]!.id, managerId: people[boss]!.id }), `manager of ${who}`);
  await manager('lin', 'zhou');
  await manager('chen', 'wu');

  const spend = async (who: string, name: string, [category, amount, paid_by, expense_date]: Line) =>
    (await people[who]!.user.create('hr_expense', { name, category, amount, paid_by, expense_date })).id;

  const decide = (who: string, report: string, decision: 'approve' | 'reject' | 'recall') => decideOn(app, people[who]!, report, decision);

  const file = async (name: string, r: Report) => {
    const ids: string[] = [];
    for (const line of r.lines) ids.push(await spend(r.owner, `${name} ${line[0]}`, line));
    expectOk(await people[r.owner]!.user.action('hr_expense', 'submit_for_reimbursement', { _selectedIds: ids }), `submit ${name}`);
    const [{ id }] = (await database.query<{ id: string }>(`select hr_expense_report as id from hr_expense where id = '${ids[0]}'`)) as [{ id: string }];
    if (r.status === 'draft') await decide(r.owner, id, 'recall');
    if (r.status === 'rejected') await decide(r.approver!, id, 'reject');
    if (r.approved) {
      await decide(r.approver ?? 'zheng', id, 'approve');
      // From 2,000 on finance decides as well.
      if (r.approver && r.lines.reduce((sum, line) => sum + line[1], 0) >= 2000) await decide('zheng', id, 'approve');
    }
    if (r.paid) expectOk(await people.he!.user.action('hr_expense_report', 'mark_expense_report_paid', { payment_date: r.paid }, id), `pay ${name}`);
    if (r.submitted) {
      const approved = r.approved ? `, approved_date = '${r.approved}T09:00:00Z'` : '';
      await database.query(`update hr_expense_report set submitted_date = '${r.submitted}T09:00:00Z'${approved} where id = '${id}'`);
    }
  };
  for (const [name, report] of Object.entries(REPORTS)) await file(name, report);
  await spend('lin', 'On no report', ['meals', 99, 'employee', '2026-12-30']);

  // 马力 moves to Sales after R11 was approved, and only then has 周宁 as the manager.
  await manager('ma', 'zhou');
  expectOk(await owner.call('PATCH', `/data/sys_business_unit_member/${memberships.ma}`, { is_primary: false }), 'leave 行政部');
  await join('ma', 'sales');
  return people;
};

/** A key of this person, as New API key on the page Connect an AI Assistant makes one. */
export const keyOf = async ({ user }: Employee): Promise<string> => {
  const { data } = expectOk(await user.call('POST', '/keys', { name: 'AI assistant' }), 'make a key');
  return data.key;
};

/** Asks the app itself, through the door and with the key that the AI client has. */
export const askDoor = async (origin: string, key: string, tool: string, args: Record<string, unknown>): Promise<any> => {
  const response = await fetch(`${origin}/api/v1/mcp`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', authorization: `Bearer ${key}` },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: tool, arguments: args } }),
  });
  const body: any = await response.json();
  const text = body.result?.content?.[0]?.text;
  if (!text || body.result.isError) throw new Error(`${tool}: ${response.status} ${JSON.stringify(body)}`);
  return JSON.parse(text);
};
