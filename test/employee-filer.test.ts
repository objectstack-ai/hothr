// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import { beforeAll, expect, it } from 'vitest';
import { MCPServerPlugin } from '@objectstack/mcp';
import { bootStackOnce, type VerifyStack } from '@objectstack/verify';
import artifact from '../objectstack.config';
import { BOOT, signUpPerson, type Person } from './helpers/verify-stack';

/**
 * ═══ Who files for a worker without an account (hothr#44) ═══
 *
 * The people of the worked example of phase 3: Dana (HR) names Mark for Sam and Li
 * for Ana, whose manager is Mark. Driven through REST as each of them.
 */
type Rec = Record<string, any>;
interface Answer { status: number; body: Rec }
const EMPLOYEE = '/data/hr_employee';
const PRIVATE = '/data/hr_employee_private';
const BANK = '/data/hr_employee_bank_account';

let verify: VerifyStack;
let admin: string;
let dana: Person;
let mark: Person;
let li: Person;
let ruth: Person; // expense accountant
let plain: Person; // an employee record, no position
let outsider: Person; // no employee record
let n = 0;

const call = async (who: Person | string, method: string, path: string, body?: Rec): Promise<Answer> => {
  const res = await verify.apiAs(typeof who === 'string' ? who : who.token, method, path, body);
  return { status: res.status, body: (await res.json().catch(() => ({}))) as Rec };
};
const stored = async (object: string, id: string): Promise<Rec> => (await verify.rows(object, { id }))[0]!;
const create = (doc: Rec = {}, as: Person | string = dana): Promise<Answer> => {
  n += 1;
  return call(as, 'POST', EMPLOYEE, { employee_number: `F${n}`, name: `Worker ${n}`, hire_date: '2025-01-06', ...doc });
};
const worker = async (doc: Rec = {}): Promise<string> => {
  const { status, body } = await create(doc);
  expect(status, JSON.stringify(body)).toBe(201);
  return String(body.id);
};
const edit = (id: string, doc: Rec, as: Person | string = dana): Promise<Answer> => call(as, 'PATCH', `${EMPLOYEE}/${id}`, doc);
const said = ({ status, body }: Answer): [number, string] => [status, String(body.error?.message ?? body.error ?? body.message ?? '')];
const reads = async (who: Person, id: string): Promise<number> => (await call(who, 'GET', `${EMPLOYEE}/${id}`)).status;
const filerOf = async (id: string): Promise<string | null> => (await stored('hr_employee', id)).expense_filer ?? null;
const person = (name: string, ...positions: string[]): Promise<Person> =>
  signUpPerson(verify, `${name}@employee-filer.test`, { name, positions });
const headcount = async (who: Person): Promise<number> => {
  const response = await verify.api('/mcp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', Authorization: `Bearer ${who.token}` },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'query_dataset', arguments: { datasetName: 'hr_headcount', selection: { measures: ['headcount'] } } } }),
  });
  const answer = (await response.json()) as Rec;
  return JSON.parse(answer.result.content[0].text).rows[0]?.headcount ?? 0;
};

beforeAll(async () => {
  verify = await bootStackOnce(artifact, { ...BOOT, extraPlugins: [...(BOOT.extraPlugins ?? []), new MCPServerPlugin()] });
  admin = await verify.signIn();
  dana = await person('dana', 'hr_employee', 'hr_specialist');
  mark = await person('mark', 'hr_employee');
  li = await person('li', 'hr_employee');
  ruth = await person('ruth', 'hr_employee', 'hr_expense_accountant');
  plain = await person('plain');
  outsider = await person('outsider', 'hr_employee');
  for (const p of [mark, li, ruth, plain]) await worker({ user: p.id });
}, 120_000);

const HR = [403, 'Somebody with the HR position cannot be the filer. Choose somebody else.'];
const RECORD = [409, 'The filer needs an employee record of their own, with their account on it and the status Active.'];
const ACCOUNT = [409, 'This person has an account and files their own expenses. A filer is only for somebody without an account.'];

it('nobody with the HR position files, whoever names them (step 4)', async () => {
  const tom = await worker();
  for (const as of [dana, admin]) {
    expect(said(await edit(tom, { expense_filer: dana.id }, as))).toEqual(HR);
    expect(said(await create({ expense_filer: dana.id }, as))).toEqual(HR);
  }
  expect(await filerOf(tom)).toBeNull();
});

it('the HR position counts until the day it ends', async () => {
  const former = await person('former', 'hr_employee');
  await worker({ user: former.id });
  const tom = await worker();
  const [{ organization_id }] = (await verify.rows('sys_user_position', { user_id: dana.id })) as [Rec];
  const [held] = (await verify.seed('sys_user_position', [{ user_id: former.id, position: 'hr_specialist', organization_id, valid_until: new Date(Date.now() + 3_600_000).toISOString() }])) as [Rec];
  expect(said(await edit(tom, { expense_filer: former.id }))).toEqual(HR);
  const engine = verify.kernel.getService('objectql') as Rec;
  await engine.update('sys_user_position', { id: held.id, valid_until: new Date(Date.now() - 60_000).toISOString() }, { where: { id: held.id }, context: { isSystem: true } });
  expect((await edit(tom, { expense_filer: former.id })).status).toBe(200);
});

it('who holds the permission set of HR without the position counts as HR', async () => {
  const direct = await person('direct', 'hr_employee');
  await worker({ user: direct.id });
  const tom = await worker();
  expect((await edit(tom, { expense_filer: direct.id })).status).toBe(200);
  expect((await edit(tom, { expense_filer: null })).status).toBe(200);
  const [{ organization_id }] = (await verify.rows('sys_user_position', { user_id: dana.id })) as [Rec];
  await verify.seed('sys_user_permission_set', [{ user_id: direct.id, permission_set: 'hr_specialist', organization_id }]);
  for (const as of [dana, admin]) expect(said(await edit(tom, { expense_filer: direct.id }, as))).toEqual(HR);
});

it('a worker with a filer, shared by hand, opens for nobody else', async () => {
  const id = await worker({ expense_filer: mark.id });
  // The platform takes the share: what it opens is what this is about.
  expect((await call(dana, 'POST', `${EMPLOYEE}/${id}/shares`, { recipientType: 'user', recipientId: outsider.id, accessLevel: 'read' })).status).toBe(201);
  expect([await reads(mark, id), await reads(outsider, id)]).toEqual([200, 404]);
});

it('a filer is an active employee with a record of their own', async () => {
  const tom = await worker();
  expect(said(await edit(tom, { expense_filer: outsider.id }))).toEqual(RECORD);
  const leaver = await person('leaver', 'hr_employee');
  const record = await worker({ user: leaver.id });
  expect((await edit(record, { status: 'left', last_day: '2026-12-31' })).status).toBe(200);
  expect(said(await edit(tom, { expense_filer: leaver.id }))).toEqual(RECORD);
  expect((await edit(tom, { expense_filer: plain.id })).status).toBe(200);
});

it('is refused on a record with an account, and a filled Account empties it', async () => {
  const somebody = await person('somebody', 'hr_employee');
  const sam = await worker({ expense_filer: mark.id });
  expect(said(await create({ user: outsider.id, expense_filer: mark.id }))).toEqual(ACCOUNT);
  expect(said(await edit(sam, { user: somebody.id, expense_filer: li.id })), 'both in one step').toEqual(ACCOUNT);
  expect(await reads(mark, sam)).toBe(200);
  expect((await edit(sam, { user: somebody.id, expense_filer: mark.id })).status, 'a form that sends the filer back unchanged').toBe(200);
  expect(await filerOf(sam)).toBeNull();
  expect(await reads(mark, sam)).toBe(404);
  expect(said(await edit(sam, { expense_filer: mark.id }))).toEqual(ACCOUNT);
  expect((await edit(sam, { user: null })).status).toBe(200);
  expect(await filerOf(sam), 'and it does not come back').toBeNull();
});

it('the filer reads the employee record and nothing private, in the list, by search and in the headcount', async () => {
  const before = await headcount(li);
  const ana = await worker({ name: 'Ana Searchable', manager: mark.id, expense_filer: li.id, contract_end_date: '2031-05-09' });
  const [details] = await verify.rows('hr_employee_private', { employee: ana });
  expect((await call(dana, 'PATCH', `${PRIVATE}/${details!.id}`, { home_address: 'FILER-PRIVATE' })).status).toBe(200);
  const bank = await call(dana, 'POST', BANK, { employee: ana, account_holder: 'Ana', bank_name: 'Example Bank', account_number: '0000111122224567' });
  expect(bank.status).toBe(201);

  const one = await call(li, 'GET', `${EMPLOYEE}/${ana}`);
  expect([one.status, String(one.body.record?.contract_end_date).slice(0, 10)]).toEqual([200, '2031-05-09']);
  expect(await headcount(li)).toBe(before + 1);
  for (const path of [`${PRIVATE}/${details!.id}`, `${BANK}/${bank.body.id}`]) expect((await call(li, 'GET', path)).status, path).toBe(404);
  for (const path of [PRIVATE, BANK]) expect(((await call(li, 'GET', `${path}?top=200`)).body.records as Rec[]).map((r) => r.employee?.id ?? r.employee), path).not.toContain(ana);
  for (const [path, doc] of [[`${EMPLOYEE}/${ana}`, { job_title: 'Mine' }], [`${EMPLOYEE}/${ana}`, { expense_filer: mark.id }]] as const) expect((await call(li, 'PATCH', path, doc)).status).toBe(403);

  const trail = async (who: Person): Promise<string> => JSON.stringify([(await call(who, 'GET', '/data/sys_activity?top=200')).body, (await call(who, 'GET', '/data/sys_audit_log?top=200')).body]);
  expect(await trail(dana), 'HR reads it there').toContain('FILER-PRIVATE');
  expect(await trail(li)).not.toMatch(/FILER-PRIVATE|0000111122224567/);

  // Step 6: another filer. Li keeps nothing, and gains nothing by having been one.
  expect((await edit(ana, { expense_filer: ruth.id })).status).toBe(200);
  await new Promise((r) => setTimeout(r, 300));
  expect(await reads(li, ana)).toBe(404);
  expect(await reads(mark, ana), 'the manager still does').toBe(200);
  expect(await headcount(li)).toBe(before);
  for (const path of [`${EMPLOYEE}?top=200`, `${EMPLOYEE}?search=Searchable`, '/data/sys_activity?top=200', '/data/sys_audit_log?top=200', `/data/sys_record_share?top=200`]) {
    const answer = JSON.stringify((await call(li, 'GET', path)).body);
    expect(answer, path).not.toContain(ana);
    expect(answer, path).not.toMatch(/Searchable"|FILER-PRIVATE/);
  }
  const ruths = await call(ruth, 'GET', `${EMPLOYEE}/${ana}`);
  expect(ruths.status).toBe(200);
  expect(ruths.body.record, 'a finance position hides the date from a filer as well').not.toHaveProperty('contract_end_date');
});

it('a filer without any position reads the record too', async () => {
  const id = await worker({ expense_filer: plain.id });
  expect([await reads(plain, id), await reads(outsider, id)]).toEqual([200, 404]);
  expect((await edit(id, { expense_filer: null })).status).toBe(200);
  expect(await reads(plain, id)).toBe(404);
});

it('the hand-over of a former employee\'s work moves Filer, to nobody who may not be one', async () => {
  const leaver = await person('handed', 'hr_employee');
  await worker({ user: leaver.id });
  const id = await worker({ expense_filer: leaver.id });
  const hand = async (to: Person): Promise<unknown> => {
    const { body } = await call(admin, 'POST', `/security/users/${leaver.id}/assigned-work/transfer`, { toUserId: to.id });
    return (body.data.objects as Rec[]).filter((o) => o.field === 'expense_filer').map((o) => [o.updated, o.failed]);
  };
  for (const to of [dana, outsider]) expect(await hand(to)).toEqual([[0, 1]]);
  expect(await filerOf(id)).toBe(leaver.id);
  expect(await hand(li)).toEqual([[1, 0]]);
  expect([await filerOf(id), await reads(li, id), await reads(leaver, id)]).toEqual([li.id, 200, 404]);
});

it('a deleted user leaves the worker, without a filer', async () => {
  const gone = await person('gone', 'hr_employee');
  await worker({ user: gone.id });
  const id = await worker({ expense_filer: gone.id });
  const engine = verify.kernel.getService('objectql') as Rec;
  for (const object of ['sys_session', 'sys_account', 'sys_user_position']) {
    for (const row of await verify.rows(object, { user_id: gone.id })) await engine.delete(object, { where: { id: row.id }, context: { isSystem: true } });
  }
  await engine.delete('sys_user', { where: { id: gone.id }, context: { isSystem: true } });
  expect(await filerOf(id)).toBeNull();
});

it('a worker who comes back from the recycle bin has their filer, and the former one reads nothing', async () => {
  const id = await worker({ expense_filer: mark.id });
  expect((await edit(id, { expense_filer: li.id })).status).toBe(200);
  expect((await call(dana, 'DELETE', `${EMPLOYEE}/${id}`)).status).toBe(200);
  const entry = ((await call(dana, 'GET', `${EMPLOYEE}/recycle-bin`)).body.data.entries as Rec[]).find((e) => e.recordId === id)!;
  expect((await call(dana, 'POST', `${EMPLOYEE}/recycle-bin/${entry.id}/restore`, {})).status).toBe(200);
  expect([await filerOf(id), await reads(li, id), await reads(mark, id)]).toEqual([li.id, 200, 404]);
});

it('the field is drawn while Account is empty; the list is for everybody and asks for the workers of its reader, the left ones included', () => {
  const field = (verify.metadata.items<Rec>('object').find((o) => o.name === 'hr_employee')!.fields as Rec).expense_filer as Rec;
  expect(field.visibleWhen?.source ?? field.visibleWhen).toBe('!has(record.user) || record.user == null');
  const { config } = verify.metadata.items<Rec>('view').find((v) => v.name === 'hr_employee.i_file_for')!;
  expect(config.filter).toEqual([{ field: 'expense_filer', operator: 'equals', value: '{current_user_id}' }]);
  expect(config.requiredPermissions ?? []).toEqual([]);
});
