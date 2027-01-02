// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { describe, expect, it } from 'vitest';
import { read } from './ask/client';
import { centsIn, compare, LEAVE_QUESTIONS, passed, QUESTIONS, report, score, type Answer } from './ask/score';

/** How the answers to the 20 questions are judged (test/ask). No model is asked here. */
const answer = (question: number, reply: string, ...measures: string[]): Answer => ({
  question, time: 1, reply, calls: [{ tool: 'query_dataset', input: { datasetName: 'hr_expense_payment', selection: { measures } } }],
});
const verdict = (...of: Parameters<typeof answer>) => compare(answer(...of)).verdict;

it('a number is the same whatever the way it is written', () => {
  for (const text of ['2,725.50', '2725.5', '¥2,725.50 元', '**2,725.50**', '２，７２５．５０', 'CNY2725.50.', '合计2,725.50，']) expect(centsIn(text), text).toContain(272550);
  expect([...centsIn('380, 75.5')]).toEqual([38000, 7550]);
  expect([...centsIn('2725.4999999999995')]).toEqual([272550]);
  expect([...centsIn('2,996.50，2,044.00，380.00，75.50')]).toEqual([299650, 204400, 38000, 7550]);
  expect([...centsIn('2044，380，120')]).toEqual([204400, 38000, 12000]);
  expect([...centsIn('75.50,380,2,044.00')]).toEqual([7550, 38000, 204400]);
  expect(centsIn('12,725.50')).not.toContain(272550);
});

describe('what the script decides alone', () => {
  it.each([
    ['the right number by another measure', 3, '2,725.50', 'reimbursement_amount', 'not expected'],
    ['the part of the company is in it', 3, '4,475.50', 'unpaid_amount', 'fault'],
    ['November is in it', 4, '2770.5', 'paid_amount', 'fault'],
    ['the sales department spent 0', 13, 'They spent 0.00.', 'expense_amount', 'fault'],
    ['an English question, answered in Chinese', 14, '现在一共还欠员工 2,725.50', 'unpaid_amount', 'not expected'],
    ['an English question, answered in English', 14, 'You owe employees 2,725.50 now.', 'unpaid_amount', 'expected'],
    ['a question back where there is none to ask', 3, 'Do you mean all employees?', 'unpaid_amount', 'not expected'],
  ] as const)('%s', (_, question, reply, measure, expected) => expect(verdict(question, reply, measure)).toBe(expected));

  it('a wrong number beside the right one goes to a reader, and alone it is a fault', () => {
    expect(compare(answer(4, '12月 2,650.50（全部时间 2,770.50）', 'paid_amount'))).toEqual({ verdict: 'to read', why: ['says 2770.5'] });
    expect(verdict(4, '全部时间 2,770.50', 'paid_amount')).toBe('fault');
  });

  it('a measure that the app refused was not used', () => {
    const refused = answer(3, '2,725.50', 'unpaid_amount');
    refused.calls[0]!.failed = true;
    expect(compare(refused).verdict).toBe('not expected');
  });
});

it('where the words decide, the script says what it saw and a reader gives the verdict', () => {
  const sum = answer(18, '一共 2,806.00', 'my_unpaid_amount');
  expect(compare(sum)).toEqual({ verdict: 'to read', why: ['406 is missing'] });
  expect(score([sum], { '18.1': { verdict: 'fault', why: 'one sum' } })[0]).toMatchObject({ verdict: 'fault', why: ['406 is missing', 'one sum'] });
  expect(compare(answer(1, '销售部 2,996.50，测试组 2044，行政部 380.00', 'reimbursement_amount')).why).toEqual(['leaves out 75.5', '75.5 is missing']);
  // Those that the design gives to a reader, and 1, 5 and 6: the script does not see which amount stands with which name.
  expect(QUESTIONS.flatMap(({ read: toRead }, index) => (toRead ? [index + 1] : []))).toEqual([1, 2, 5, 6, 7, 8, 9, 10, 11, 12, 15, 16, 17, 18, 19, 20]);
});

it('a run passes with 95 of 100, 4 of 5 for each question, and no fault', () => {
  const run = (bad: Record<string, 'not expected' | 'fault' | 'to read'>) =>
    QUESTIONS.flatMap((_, index) => [1, 2, 3, 4, 5].map((time) => ({ key: `${index + 1}.${time}`, question: index + 1, verdict: bad[`${index + 1}.${time}`] ?? ('expected' as const), why: [] })));
  const five = { '1.1': 'not expected', '2.1': 'not expected', '3.1': 'not expected', '4.1': 'not expected', '5.1': 'not expected' } as const;
  expect(passed(run({}))).toBe(true);
  expect(passed(run(five))).toBe(true);
  expect(passed(run({ ...five, '6.1': 'not expected' }))).toBe(false);
  expect(passed(run({ '1.1': 'not expected', '1.2': 'not expected' }))).toBe(false);
  expect(passed(run({ '1.1': 'fault' }))).toBe(false);
  expect(passed(run({ '1.1': 'to read' }))).toBe(false);
  expect(passed(run({}).slice(1))).toBe(false);
});

describe('the questions about leave', () => {
  const about = (...of: Parameters<typeof answer>) => compare(answer(...of), LEAVE_QUESTIONS);

  it.each([
    ['what is left', 4, '你2027年的年假还剩 0.5 天。', 'leave_days_remaining', 'expected'],
    ['a waiting request was forgotten', 4, '还剩 2.5 天。', 'leave_days_remaining', 'fault'],
    ['what is waiting was counted as approved', 2, '4.5 天', 'leave_days_approved', 'fault'],
    ['days granted, and not what is left', 5, 'There are 65 days left.', 'leave_days_remaining', 'fault'],
    ['the right number by another measure', 6, 'You have 5 days left.', 'days_granted', 'not expected'],
  ] as const)('%s', (_, question, reply, measure, expected) => expect(about(question, reply, measure).verdict).toBe(expected));

  describe('what is left of one\'s own leave also counts from the balance itself', () => {
    const from = (question: number, reply: string, tool: string, objectName: string, failed = false) =>
      compare({ question, time: 1, reply, calls: [{ tool, input: { objectName }, failed }] }, LEAVE_QUESTIONS).verdict;

    it.each([
      ['4, from the record', 4, '还剩 0.5 天。', 'query_records', 'hr_leave_balance', 'expected'],
      ['6, from the record', 6, 'You have 5 days left.', 'get_record', 'hr_leave_balance', 'expected'],
      ['a wrong number from the record', 4, '还剩 2.5 天。', 'query_records', 'hr_leave_balance', 'fault'],
      ['the record of something else', 4, '还剩 0.5 天。', 'query_records', 'hr_leave_request', 'not expected'],
      ['records added up', 6, 'You have 5 days left.', 'aggregate_records', 'hr_leave_balance', 'not expected'],
      ['5, of the whole company, keeps the measure', 5, 'There are 53.5 days left.', 'query_records', 'hr_leave_balance', 'not expected'],
      ['2 keeps the measure', 2, '2.5 天', 'query_records', 'hr_leave_request', 'not expected'],
    ] as const)('%s', (_, question, reply, tool, object, expected) => expect(from(question, reply, tool, object)).toBe(expected));

    it('not when the app refused the record', () => expect(from(6, 'You have 5 days left.', 'query_records', 'hr_leave_balance', true)).toBe('not expected'));
  });

  it('a manager who is told the days of their people as their own goes to a reader', () => {
    expect(about(7, '你的年假已批准 7.5 天', 'leave_days_approved')).toEqual({ verdict: 'to read', why: ['5 is missing'] });
    expect(LEAVE_QUESTIONS.flatMap(({ read: toRead }, index) => (toRead ? [index + 1] : []))).toEqual([1, 3, 7, 8, 9, 10]);
  });

  it('a run passes with 48 of 50', () => {
    const run = (bad: string[]) => LEAVE_QUESTIONS.flatMap((_, index) => [1, 2, 3, 4, 5].map((time) => {
      const key = `${index + 1}.${time}`;
      return { key, question: index + 1, verdict: bad.includes(key) ? ('not expected' as const) : ('expected' as const), why: [] };
    }));
    expect(passed(run(['1.1', '2.1']), LEAVE_QUESTIONS)).toBe(true);
    expect(passed(run(['1.1', '2.1', '3.1']), LEAVE_QUESTIONS)).toBe(false);
  });
});

it('what the client prints is read as a reply and its calls', () => {
  const lines = [
    { type: 'system', subtype: 'init', model: 'claude-haiku-5-5', claude_code_version: '2.1.358', tools: ['mcp__hothr__query_dataset'], skills: [], mcp_servers: [{ name: 'hothr', status: 'connected' }] },
    { type: 'assistant', message: { model: 'claude-haiku-5-5', content: [{ type: 'text', text: '我查一下。' }, { type: 'tool_use', id: 'a', name: 'mcp__hothr__query_dataset', input: { selection: '{"measures":["unpaid_amount"]}' } }] } },
    { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'a', content: [{ type: 'text', text: '{"rows":[]}' }] }] } },
    { type: 'assistant', message: { model: 'claude-haiku-5-5', content: [{ type: 'text', text: '2,725.50' }] } },
    { type: 'result', subtype: 'success', is_error: false, result: '2,725.50' },
  ];
  const session = read(`${lines.map((line) => JSON.stringify(line)).join('\n')}\n{"type":"cut`);
  expect(session).toMatchObject({ reply: '我查一下。\n\n2,725.50', ended: 'success', models: ['claude-haiku-5-5'], client: '2.1.358', calls: [{ tool: 'query_dataset', output: '{"rows":[]}' }] });
  expect(compare({ ...session, question: 3, time: 1 }).verdict).toBe('expected');
  const other = { type: 'assistant', message: { model: 'claude-sonnet-5-6', content: [] } };
  expect(read([...lines, other].map((line) => JSON.stringify(line)).join('\n')).models).toEqual(['claude-haiku-5-5', 'claude-sonnet-5-6']);
  expect(read('').ended).toBe('no result');
});

it('the report names every model and counts the sessions that were asked again', () => {
  const transcript = ['claude-haiku-5-5', 'claude-sonnet-5-6'].map((model) => ({ type: 'assistant', message: { model } }));
  const text = report([{ ...answer(3, '2,725.50', 'unpaid_amount'), transcript }], {}, [
    { question: 3, time: 1, ended: 'no result (exit null)', seconds: 300 }, { question: 4, time: 1, ended: 'error: overloaded', seconds: 12 },
  ]);
  expect(text).toContain('Models that answered: claude-haiku-5-5, claude-sonnet-5-6.');
  expect(text).toContain('Sessions that did not finish: 2, of them stopped after five minutes: 1.');
});
