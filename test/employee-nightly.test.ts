// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import { beforeAll, expect, it } from 'vitest';
import type { VerifyStack } from '@objectstack/verify';
import { hothrStack, signUpPerson, systemUpdate, type Person } from './helpers/verify-stack';

/**
 * The nightly check (hothr#42): a manager or department on an employee record that a
 * failed run left behind is corrected, and nothing else is written. A copy is made wrong by
 * changing the user with the triggers off, which is what a run that failed leaves.
 */
type Rec = Record<string, any>;
const FLOW = 'employee_copy_nightly';

let verify: VerifyStack;
const who: Record<string, Person> = {};
const record: Record<string, string> = {};
let office: string;

/** A change of a user that no flow sees. */
const quietly = async (object: string, doc: Rec): Promise<void> => {
  await verify.kernel.getService<Rec>('objectql').update(object, doc, { where: { id: doc.id }, context: { isSystem: true, skipTriggers: true, skipAutomations: true } });
};
const stored = async (name: string): Promise<Rec> => (await verify.rows('hr_employee', { id: record[name] }))[0]!;
const copy = async (name: string): Promise<unknown[]> => { const r = await stored(name); return [r.manager ?? null, r.department ?? null]; };
const night = async (): Promise<string[]> => {
  const written = await verify.observeWrites(async () => {
    const run = await verify.flows.run(FLOW, {}, { system: true });
    expect(run.success, JSON.stringify(run)).toBe(true);
  });
  return written.filter((w) => w.object === 'hr_employee').map((w) => String((w.where as Rec)?.id ?? (w.data as Rec)?.id)).sort();
};

beforeAll(async () => {
  verify = await hothrStack();
  const organization_id = String((await verify.contextFor(await verify.signIn())).tenantId);
  office = String((await verify.seed('sys_business_unit', [{ name: 'Office', kind: 'department', active: true, organization_id }]))[0]!.id);
  who.Hr = await signUpPerson(verify, 'hr@employee-nightly.test', { name: 'Hr', positions: ['hr_employee', 'hr_specialist'] });
  who.Boss = await signUpPerson(verify, 'boss@employee-nightly.test', { name: 'Boss', positions: ['hr_employee'] });
  let n = 0;
  for (const name of ['Right', 'Wrong', 'Unit', 'Gone', 'Worker']) {
    if (name !== 'Worker') who[name] = await signUpPerson(verify, `${name.toLowerCase()}@employee-nightly.test`, { name });
    const res = await verify.apiAs(who.Hr.token, 'POST', '/data/hr_employee', {
      employee_number: `N${++n}`, name, hire_date: '2024-03-01', ...(name === 'Worker' ? { manager: who.Boss.id, department: office } : { user: who[name]!.id }),
      ...(name === 'Gone' ? { status: 'left', last_day: '2026-12-01' } : {}),
    });
    expect(res.status).toBeLessThan(300);
    record[name] = String(((await res.json()) as Rec).id);
  }
}, 120_000);

it('runs at night, by itself', () => {
  const flow = verify.metadata.items<Rec>('flow').find((f) => f.name === FLOW)!;
  expect([flow.type, flow.status, flow.runAs]).toEqual(['schedule', 'active', 'system']);
  expect((flow.nodes as Rec[])[0]!.config.schedule).toEqual({ type: 'cron', expression: '0 20 * * *', timezone: 'UTC' });
});

it('writes the owner and nothing else, ⛔ never Account', () => {
  const nodes: Rec[] = [];
  const visit = (value: unknown): void => {
    if (!value || typeof value !== 'object') return;
    const node = value as Rec;
    if (node.id && node.type && node.config) nodes.push(node);
    Object.values(node).forEach(visit);
  };
  visit(verify.metadata.items<Rec>('flow').find((f) => f.name === FLOW)!.nodes);
  const writes = nodes.filter((n) => /^(create|update|delete)_record$/.test(n.type));
  expect(writes.map((n) => [n.id, Object.keys(n.config.fields)])).toEqual([['correct', ['owner_id']]]);
});

it('corrects a wrong copy, and writes no record that is right', async () => {
  expect(await night(), 'everything is right at first').toEqual([]);
  await quietly('sys_user', { id: who.Wrong!.id, manager_id: who.Boss!.id });
  await quietly('sys_user', { id: who.Unit!.id, primary_business_unit_id: office });
  await quietly('sys_user', { id: who.Gone!.id, manager_id: who.Boss!.id });
  expect([await copy('Wrong'), await copy('Unit')], 'wrong before the night').toEqual([[null, null], [null, null]]);
  expect(await night()).toEqual([record.Wrong, record.Unit].sort());
  expect(await copy('Wrong')).toEqual([who.Boss!.id, null]);
  expect(await copy('Unit')).toEqual([null, office]);
  expect(await copy('Gone'), 'somebody who left is not followed').toEqual([null, null]);
  expect(await copy('Worker'), 'what HR entered stays').toEqual([who.Boss!.id, office]);
  expect((await stored('Wrong')).owner_id).toBe(who.Wrong!.id);
  await quietly('sys_user', { id: who.Wrong!.id, manager_id: null });
  expect(await night(), 'a manager taken away').toEqual([record.Wrong]);
  expect(await copy('Wrong')).toEqual([null, null]);
  expect(await night()).toEqual([]);
});

it('a record that is refused does not keep the others wrong', async () => {
  let refuse = true;
  const engine = verify.kernel.getService<Rec>('objectql');
  engine.registerHook('beforeUpdate', async (ctx: Rec) => {
    if (refuse && String(ctx.previous?.id) === record.Right) throw new Error('refused');
  }, { object: 'hr_employee' });
  for (const name of ['Right', 'Wrong', 'Unit']) await quietly('sys_user', { id: who[name]!.id, manager_id: who.Boss!.id });
  await night();
  expect((await copy('Right'))[0], 'refused').toBeNull();
  for (const name of ['Wrong', 'Unit']) expect((await copy(name))[0], name).toBe(who.Boss!.id);
  refuse = false;
  expect(await night(), 'and is tried again the next night').toEqual([record.Right]);
  expect((await copy('Right'))[0]).toBe(who.Boss!.id);
});

it('an Account emptied after the list was read stays empty', async () => {
  // What the flow writes, on a record that has no Account any more.
  await systemUpdate(verify, 'hr_employee', { id: record.Worker, owner_id: who.Wrong!.id });
  const worker = await stored('Worker');
  expect([worker.user ?? null, worker.owner_id ?? null, worker.manager, worker.department]).toEqual([null, null, who.Boss!.id, office]);
});
