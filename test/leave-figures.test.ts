// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { beforeAll, describe, expect, it } from 'vitest';
import { MCPServerPlugin } from '@objectstack/mcp';
import { bootStackOnce } from '@objectstack/verify';
import artifact from '../objectstack.config';
import { admin, ask as leave, balanceOf, create, decide, E, endEarly, grant, leaveCompanyOn, P, patch, send, T, verify, type Rec } from './helpers/leave';
import { BOOT } from './helpers/verify-stack';

/**
 * The figures of leave (docs/phases/04/design.md, *Numbers people ask for*), asked over MCP as the people of its
 * worked example, after step 7. ⛔ The numbers are written by hand from the steps of the example, never read from
 * the app. What is approved then: 2.5 days of Li in February, 5 of Mark in March, and 98 of Ana in March. What
 * remains: Dana 10 - 2, Mark 10 - 5, Li 5 - 2.5 - 2, and 10 each for Omar, Ruth, Sam and Ana.
 */
const APPROVED = 'hr_leave_approved';
const REMAINING = 'hr_leave_remaining';

const ask = async (who: string, tool: string, args: Rec, headers: Record<string, string> = {}): Promise<Rec> => {
  const response = await verify.api('/mcp', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', Authorization: `Bearer ${who === 'admin' ? admin : P[who]!.token}`, ...headers,
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: tool, arguments: args } }),
  });
  const body = (await response.json()) as Rec;
  const text = body.result?.content?.[0]?.text;
  if (!text || body.result.isError) throw new Error(`${tool} as ${who}: ${JSON.stringify(body)}`);
  return JSON.parse(text);
};
const query = (who: string, datasetName: string, measure: string, selection: Rec = {}) =>
  ask(who, 'query_dataset', { datasetName, selection: { measures: [measure], ...selection } });
/** One measure by its splits, as `{ 'Annual Leave 2027-02': 2.5 }`. */
const split = async (who: string, datasetName: string, measure: string, ...dimensions: string[]) => {
  const { rows } = await query(who, datasetName, measure, { dimensions });
  return Object.fromEntries((rows as Rec[]).map((row) => [dimensions.map((d) => row[d]).join(' '), row[measure]]));
};
const approved = (who: string, ...by: string[]) => split(who, APPROVED, 'leave_days_approved', ...by);
const remaining = (who: string, ...by: string[]) => split(who, REMAINING, 'leave_days_remaining', ...by);

let mark: string;
beforeAll(async () => {
  await leaveCompanyOn(bootStackOnce(artifact, { ...BOOT, extraPlugins: [...(BOOT.extraPlugins ?? []), new MCPServerPlugin()] }));
  const sent = async (by: string, doc: Rec, approver?: string) => {
    const id = await leave(P[by]!, doc);
    expect(await send(P[by]!, id)).toBe(200);
    if (approver) expect(await decide(P[approver]!, id)).toBe(200);
    return id;
  };
  await grant(P.dana!, { starts_on: '2027-01-01', granted: 10 });
  await create(admin, 'hr_leave_balance', { employee: E.dana, leave_type: T.annual, starts_on: '2027-01-01', ends_on: '2027-12-31', granted: 10 });
  expect(await patch(P.dana!, 'hr_leave_balance', (await balanceOf('li', '2027-01-01')).id, { granted: 5 })).toBe(200);
  await sent('li', { leave_type: T.annual, start_date: '2027-02-05', starts_midday: true, end_date: '2027-02-15' }, 'mark');
  await sent('li', { leave_type: T.annual, start_date: '2027-03-01', end_date: '2027-03-02' });
  mark = await sent('mark', { leave_type: T.annual, start_date: '2027-03-01', end_date: '2027-03-05' }, 'omar');
  await sent('dana', { employee: E.sam, leave_type: T.sick, start_date: '2027-03-02', end_date: '2027-03-03' });
  await sent('dana', { employee: E.ana, leave_type: T.parental, start_date: '2027-03-01', end_date: '2027-06-06' }, 'mark');
  await sent('omar', { leave_type: T.sick, start_date: '2027-04-05', end_date: '2027-04-05' });
  await sent('dana', { leave_type: T.annual, start_date: '2027-04-12', end_date: '2027-04-13' });
}, 180_000);

describe('after step 7 of the worked example', () => {
  const everybody = { 'Annual Leave': 7.5, 'Parental Leave': 98 };

  it('approved, by leave type: 7.5 and 98 for Dana, 2.5 for Li, and for each what they may read', async () => {
    const read: Record<string, unknown> = {};
    for (const who of ['dana', 'admin', 'mark', 'omar', 'li', 'ruth']) read[who] = await approved(who, 'leave_type');
    // Mark reads his own 5, the 2.5 of Li and the 98 of Ana; Omar the 5 of Mark. Ruth is in finance and reads no leave of others.
    expect(read).toEqual({ dana: everybody, admin: everybody, mark: everybody, omar: { 'Annual Leave': 5 }, li: { 'Annual Leave': 2.5 }, ruth: {} });
  });

  it('approved, by the month of the first day: all 98 days of Ana are in March', async () => {
    expect(await approved('dana', 'leave_type', 'first_day')).toEqual({ 'Annual Leave 2027-02': 2.5, 'Annual Leave 2027-03': 5, 'Parental Leave 2027-03': 98 });
    expect(await approved('li', 'first_day')).toEqual({ '2027-02': 2.5 });
  });

  it('remaining, by leave type and the day the leave year begins: a manager reads only their own', async () => {
    const read: Record<string, unknown> = {};
    for (const who of ['dana', 'admin', 'mark', 'omar', 'li', 'ruth']) read[who] = await remaining(who, 'leave_type', 'leave_year');
    const annual = (days: number) => ({ 'Annual Leave 2027-01-01': days });
    expect(read).toEqual({ dana: annual(53.5), admin: annual(53.5), mark: annual(5), omar: annual(10), li: annual(0.5), ruth: annual(10) });
  });

  it('what remains is made of what the balances say', async () => {
    const measures = ['days_granted', 'days_carried_over', 'days_moved_on', 'days_used', 'days_waiting'];
    const { rows } = await ask('dana', 'query_dataset', { datasetName: REMAINING, selection: { measures } });
    expect(rows[0]).toMatchObject({ days_granted: 65, days_carried_over: 0, days_moved_on: 0, days_used: 7.5, days_waiting: 4 });
  });

  it('an answer says whether it holds every record', async () => {
    const scope = async (who: string, dataset: string, measure: string) => (await query(who, dataset, measure)).provenance.scope;
    for (const [dataset, measure] of [[APPROVED, 'leave_days_approved'], [REMAINING, 'leave_days_remaining']] as const) {
      expect([await scope('dana', dataset, measure), await scope('mark', dataset, measure), await scope('li', dataset, measure)]).toEqual(['all_records', 'visible_to_you', 'visible_to_you']);
    }
  });
});

describe('the words of a question', () => {
  const found = (answer: Rec) => (answer.datasets as Rec[]).flatMap((d) => (d.matches ?? []).map((m: Rec) => String(m.member).replace(/^measures\./, '')));
  const catalogue = async (headers: Record<string, string>) =>
    ((await ask('dana', 'list_datasets', {}, headers)).datasets as Rec[]).filter((d) => d.name === APPROVED || d.name === REMAINING).flatMap((d) => d.measures as Rec[]);

  it.each(['en', 'zh-CN', 'ja-JP', 'es-ES'])('each label and further word finds exactly its own measure, in %s', async (language) => {
    const headers = { 'Accept-Language': language };
    const measures = await catalogue(headers);
    expect(measures).toHaveLength(8);
    const wrong: unknown[] = [];
    for (const m of measures) {
      for (const term of [m.label, ...m.synonyms]) {
        const answer = await ask('dana', 'list_datasets', { terms: [term] }, headers);
        if (answer.nextStep?.decision !== 'one_measure' || found(answer).join() !== m.name) wrong.push([term, m.name, answer.nextStep?.decision, found(answer)]);
      }
    }
    expect(wrong).toEqual([]);
  });

  it('each label is translated', async () => {
    const english = new Set((await catalogue({})).map((m) => m.label));
    for (const language of ['zh-CN', 'ja-JP', 'es-ES']) expect((await catalogue({ 'Accept-Language': language })).filter((m) => english.has(m.label)), language).toEqual([]);
  });
});

/** After the numbers above, because it changes them. */
describe('later in the example', () => {
  it('9, 13: ended early and carried over, each leave year by itself', async () => {
    expect(await endEarly(P.dana!, mark, '2027-03-03', true)).toBe(200);
    expect([await approved('omar', 'leave_type'), await remaining('mark', 'leave_year')]).toEqual([{ 'Annual Leave': 2.5 }, { '2027-01-01': 7.5 }]);
    await create(P.dana!, 'hr_leave_balance', { employee: E.mark, leave_type: T.annual, starts_on: '2028-01-01', ends_on: '2028-12-31', carried: 3 });
    expect(await remaining('mark', 'leave_year')).toEqual({ '2027-01-01': 4.5, '2028-01-01': 3 });
  });

  it('14: leave over New Year counts in the month in which it begins', async () => {
    const id = await leave(P.ruth!, { leave_type: T.parental, start_date: '2027-12-01', end_date: '2028-03-01' });
    expect(await send(P.ruth!, id)).toBe(200);
    expect(await approved('ruth', 'first_day'), 'it waits').toEqual({});
    expect(await decide(P.omar!, id)).toBe(200);
    expect(await approved('ruth', 'first_day')).toEqual({ '2027-12': 92 });
  });
});
