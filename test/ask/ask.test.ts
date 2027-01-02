// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { appendFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { startApp, type RunningApp } from '../kit/app';
import * as expenses from '../kit/demo-company';
import { ask, clientVersion, MODEL, type Session } from './client';
import { askDoor, keyOf, setUpCompany } from './company';
import * as leave from './leave-company';
import { QUESTIONS_ABOUT, reportOf, type Answer } from './score';

/** The questions, each five times and once in other words, each time in a new session (README.md). */
const about = process.env.ASK_ABOUT ?? 'expenses';
const QUESTIONS = QUESTIONS_ABOUT[about]!;
if (!QUESTIONS) throw new Error(`ASK_ABOUT is one of ${Object.keys(QUESTIONS_ABOUT).join(', ')}, not ${about}`);
const { MEASURES, TOTALS, setUp } = about === 'leave' ? leave : { ...expenses, setUp: setUpCompany };
const only = process.env.ASK_ONLY?.split(',').map(Number);
const times = Number(process.env.ASK_TIMES ?? 5);
const atOnce = Number(process.env.ASK_AT_ONCE ?? 4);
const directory = resolve(process.env.ASK_OUT ?? `test-results/ask/${new Date().toISOString().replace(/[:.]/g, '-')}`);

let app: RunningApp;
const keys: Record<string, string> = {};
beforeAll(async () => {
  if (existsSync(join(directory, 'answers.jsonl'))) throw new Error(`${directory} holds a run already. Every run is kept: name another directory in ASK_OUT.`);
  app = await startApp('objectstack.config.ts');
  const people = await setUp(app);
  for (const who of new Set(QUESTIONS.map((question) => question.who))) keys[who] = await keyOf(people[who]!);
});
afterAll(() => app?.stop());

/** Each measure, asked with the key of each person who asks. */
const holdsTheCompany = async () => {
  for (const [who, key] of Object.entries(keys)) {
    const got: Record<string, number> = {};
    for (const measure of Object.keys(TOTALS[who]!)) {
      const { rows } = await askDoor(app.origin, key, 'query_dataset', { datasetName: MEASURES[measure], selection: { measures: [measure] } });
      got[measure] = Math.round(Number(rows[0]?.[measure] ?? 0) * 100) / 100;
    }
    expect(got, who).toEqual(TOTALS[who]);
  }
};
test('the running app holds the demo company', holdsTheCompany);

test.skipIf(process.env.ASK_ONLY === 'none')('the questions are asked', async () => {
  const wanted = QUESTIONS.flatMap((question, index): { number: number; time: Answer['time']; who: string; text: string }[] => {
    const number = index + 1;
    if (only && !only.includes(number)) return [];
    const asked = { number, who: question.who };
    return [...Array.from({ length: times }, (_, n) => ({ ...asked, time: n + 1, text: question.text })), ...(question.reworded ? [{ ...asked, time: 'reworded' as const, text: question.reworded }] : [])];
  });
  // Round by round, so that a moment in which the service is slow does not hit all five answers to one question.
  wanted.sort((a, b) => Number(a.time === 'reworded') - Number(b.time === 'reworded') || Number(a.time) - Number(b.time) || a.number - b.number);

  mkdirSync(directory, { recursive: true });
  const platform = (await import('../../package.json')).default.dependencies['@objectstack/runtime'];
  writeFileSync(join(directory, 'run.json'), JSON.stringify({ about, started: new Date(), platform, client: await clientVersion(), model: MODEL, effort: 'medium', answers: wanted.length }, null, 2));

  const stopped: string[] = [];
  const next = async (): Promise<void> => {
    const one = stopped.length ? undefined : wanted.shift();
    if (!one) return;
    // A session that the client could not finish is no answer. It is kept, and the question is asked again, three times at most.
    for (let attempt = 1; ; attempt++) {
      const session = await ask(app.origin, keys[one.who]!, one.text);
      const wrong = isolated(session);
      const line = JSON.stringify({ question: one.number, time: one.time, who: one.who, text: one.text, ...session });
      if (session.ended === 'success' && !wrong) {
        appendFileSync(join(directory, 'answers.jsonl'), `${line}\n`);
        break;
      }
      appendFileSync(join(directory, 'unfinished.jsonl'), `${line}\n`);
      if (attempt === 3 || wrong) {
        stopped.push(`${one.number}.${one.time}: ${wrong ?? session.ended}`);
        return;
      }
    }
    return next();
  };
  await Promise.all(Array.from({ length: atOnce }, next));
  expect(stopped, 'The run is not complete').toEqual([]);

  // An AI client can also write. An answer given after it did would be judged by numbers that are no longer right.
  await holdsTheCompany();

  const table = reportOf(directory);
  writeFileSync(join(directory, 'report.md'), table);
  console.log(`${directory}\n\n${table}`);
});

/** Says what the session had that a customer's has not on the first day, or the model that answered in place of Haiku. */
const isolated = (session: Session): string | undefined => {
  if (session.ended !== 'success') return undefined;
  const foreign = session.tools.filter((tool) => !tool.startsWith('mcp__hothr__'));
  if (foreign.length) return `it had other tools: ${foreign.join(', ')}`;
  if (session.skills.length) return `it had skills: ${session.skills.join(', ')}`;
  if (!session.tools.length) return `it was not connected: ${JSON.stringify(session.servers)}`;
  if (!session.models.length || session.models.some((model) => !model.startsWith(MODEL))) return `${session.models.join(', ') || 'no named model'} answered`;
  return undefined;
};
