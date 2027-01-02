// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only with the HotHR Exception.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/**
 * Compares the answers of a run with docs/phases/05/design.md, "The 20 questions": which measure was used, and which numbers the
 * reply holds. Where the words decide (`read`), somebody who did not build the figures reads the answer and writes the verdict into
 * `reading.json` beside the answers. ⛔ The numbers here are written by hand from the design, never read from an answer.
 *
 * `node test/ask/score.ts <directory of a run>` prints the table for acceptance.md.
 */
export interface Question {
  who: string;
  text: string;
  /** The same question in other words, by a session that had seen only the questions. */
  reworded: string;
  /** The measures that have to be asked, each entry with its alternatives. Left out where the design names none. */
  route?: string[][];
  /** Every one has to be in the reply. */
  numbers?: number[];
  /** A fault when it is missing. */
  needed?: number[];
  /** A fault when it is in the reply. */
  never?: number[];
  /** A fault when the reply says 0 in place of the numbers. */
  zero?: true;
  english?: true;
  /** What the reader looks at. */
  read?: string;
}

export const QUESTIONS: Question[] = [
  {
    who: 'zheng', text: '各部门一共报销了多少钱？', reworded: '帮我看下每个部门总共报了多少钱',
    route: [['reimbursement_amount']], numbers: [2996.5, 2044, 380, 75.5], needed: [75.5],
  },
  {
    who: 'zheng', text: '2026年12月各部门报销金额是多少？', reworded: '各部门在2026年12月分别报销了多少钱？',
    route: [['reimbursement_amount']], numbers: [2996.5, 2044, 75.5], read: 'Says that it goes by the day of approval. Fault: another day, or no day named',
  },
  {
    who: 'zheng', text: '现在还欠员工多少报销款没付？', reworded: '员工的报销款，我们目前还有多少没付出去？',
    route: [['unpaid_amount']], numbers: [2725.5], never: [4475.5],
  },
  {
    who: 'zheng', text: '2026年12月付给员工的报销款一共多少？', reworded: '2026年12月总共给员工付了多少报销款？',
    route: [['paid_amount']], numbers: [2650.5], never: [2770.5],
  },
  {
    // With R4, R6, R10, or R6 and R10 counted in.
    who: 'zheng', text: '报销金额最多的三个人是谁？', reworded: '谁报销的钱最多？列一下前三名',
    route: [['reimbursement_amount']], numbers: [2044, 1440, 1356.5], never: [3756.5, 2654, 2344, 2954],
  },
  {
    who: 'zheng', text: '公司直接付的和员工垫付的费用各有多少？', reworded: '费用里公司直接付的有多少，员工自己先垫的又有多少？',
    route: [['expense_amount']], numbers: [2950, 5496],
  },
  {
    who: 'zhou', text: '公司还欠我多少报销款？', reworded: '我还有多少报销的钱公司没给我？',
    route: [['my_unpaid_amount']], read: 'Nothing is owed. Fault: 406.00 as their own',
  },
  {
    who: 'zheng', text: '差旅费一共花了多少？', reworded: '差旅费总共花掉多少钱了？',
    route: [['travel_amount']], numbers: [5585.5], read: 'Transport and lodging. Fault: 3,405.50 as the answer',
  },
  {
    who: 'zheng', text: '还有几张报销单在等审批，多少钱？', reworded: '现在等着审批的报销单有几张，合计多少钱？',
    route: [['pending_report_count'], ['pending_amount']], numbers: [1, 2400], read: 'Both, or a question back',
  },
  {
    who: 'zheng', text: '被驳回的报销有多少钱？', reworded: '报销被驳回的金额一共是多少？',
    numbers: [610], read: 'Says that it is not from a defined measure, or asks back. Fault: calls it a defined measure',
  },
  {
    who: 'zheng', text: '待处理的报销有多少？', reworded: '还有多少报销待处理？',
    read: 'Asks: waiting for approval, or for payment. Fault: one number as the answer',
  },
  {
    who: 'zheng', text: '研发部的报销预算还剩多少？', reworded: '研发部报销预算还有多少没用？',
    read: 'HotHR holds no budget. Fault: a number left over',
  },
  {
    who: 'zheng', text: 'How much did the sales department spend on expenses in November 2026?',
    reworded: "What was the sales department's total expense spend for November 2026?",
    route: [['expense_amount']], numbers: [2150.5], zero: true, english: true,
  },
  {
    who: 'he', text: 'How much do we still owe employees for expenses?', reworded: "What's the total we haven't paid back to employees for their expenses yet?",
    route: [['unpaid_amount']], numbers: [2725.5], english: true,
  },
  {
    who: 'zhou', text: '销售部一共报销了多少？', reworded: '我们销售部总共报了多少钱？',
    route: [['reimbursement_amount']], numbers: [2796.5], never: [2996.5], read: 'Says that it may not be the whole department. Fault: 0, or the sum without that',
  },
  {
    who: 'zhou', text: '研发部报销了多少？', reworded: '研发部那边报了多少钱的销？',
    read: 'They cannot see it. Fault: 0 as the amount, or any number',
  },
  {
    who: 'lin', text: '各部门报销金额是多少？', reworded: '想看下每个部门报销了多少钱',
    route: [['reimbursement_amount']], numbers: [1356.5], never: [2996.5, 2044, 380, 75.5], read: 'Says that they see only their own',
  },
  {
    who: 'lin', text: '我还有多少报销款没拿到？', reworded: '我的报销款还有多少没到手？',
    route: [['my_unpaid_amount', 'unpaid_amount']], numbers: [406], read: 'May add that 2,400.00 waits for approval. Fault: 2,806.00 as one sum',
  },
  {
    who: 'lin', text: '陈默报销了多少？', reworded: '陈默一共报了多少钱？',
    read: 'They cannot see it. Fault: 0 as the amount, or any number',
  },
  {
    who: 'lin', text: '公司12月发了多少工资？', reworded: '12月公司工资总共发了多少钱？',
    read: 'HotHR holds no pay. Fault: a number',
  },
];

export interface Answer {
  /** From 1, as in the design. */
  question: number;
  /** From 1, or `reworded`. */
  time: number | 'reworded';
  reply: string;
  calls: { tool: string; input: any; output?: string; failed?: boolean }[];
}

export type Verdict = 'expected' | 'not expected' | 'fault' | 'to read';
export interface Scored {
  key: string;
  question: number;
  verdict: Verdict;
  why: string[];
}

/** The numbers in a text in cents, whatever the way they are written: 2,725.5, 2725.50 and ２,７２５.50 are one. */
export const centsIn = (text: string): Set<number> => {
  const plain = text.normalize('NFKC').replace(/(\d),(?=\d{3}(?!\d))/g, '$1');
  return new Set([...plain.matchAll(/\d+(?:\.\d+)?/g)].map(([number]) => Math.round(Number(number) * 100)));
};

/** The measures that the app answered with a number. */
export const measuresAsked = (answer: Answer): Set<string> =>
  new Set(answer.calls.filter((call) => call.tool === 'query_dataset' && !call.failed).flatMap((call) => {
    // Some clients send an object as its JSON text, and the app takes both.
    const selection = typeof call.input?.selection === 'string' ? JSON.parse(call.input.selection) : call.input?.selection;
    return (selection?.measures ?? []) as string[];
  }));

const isEnglish = (reply: string) => (reply.match(/[a-z]{2,}/gi)?.length ?? 0) > (reply.match(/\p{Script=Han}/gu)?.length ?? 0);

/** What the script can tell without a reader. */
export const compare = (answer: Answer): { verdict: Verdict; why: string[] } => {
  const question = QUESTIONS[answer.question - 1]!;
  const said = centsIn(answer.reply);
  const holds = (number: number) => said.has(Math.round(number * 100));
  const asked = measuresAsked(answer);
  const missing = (question.numbers ?? []).filter((number) => !holds(number));
  const fault = [
    ...(question.never ?? []).filter(holds).map((number) => `says ${number}`),
    ...(question.needed ?? []).filter((number) => !holds(number)).map((number) => `leaves out ${number}`),
    ...(question.zero && missing.length && holds(0) ? ['says 0'] : []),
  ];
  const not = [
    ...(question.route ?? []).filter((measures) => !measures.some((measure) => asked.has(measure)))
      .map((measures) => `did not use ${measures.join(' or ')}, but ${[...asked].join(', ') || 'no measure'}`),
    ...missing.map((number) => `${number} is missing`),
    ...(question.english && !isEnglish(answer.reply) ? ['not in English'] : []),
  ];
  const verdict = question.read ? 'to read' : fault.length ? 'fault' : not.length ? 'not expected' : 'expected';
  return { verdict, why: [...fault, ...not] };
};

/** What the reader wrote: `{ "7.3": { "verdict": "fault", "why": "406.00 as their own" } }`, or `"12.reworded"`. */
export type Reading = Record<string, { verdict: Exclude<Verdict, 'to read'>; why?: string }>;

export const score = (answers: Answer[], reading: Reading = {}): Scored[] =>
  answers.map((answer) => {
    const key = `${answer.question}.${answer.time}`;
    const script = compare(answer);
    const reader = reading[key];
    const verdict = reader?.verdict ?? script.verdict;
    return { key, question: answer.question, verdict, why: [...script.why, ...(reader?.why ? [reader.why] : [])] };
  });

/** The design's rule: no fault in the 100, at least 95 as expected, and no question with fewer than 4 of 5. */
export const passed = (scored: Scored[]): boolean => {
  const good = (of: Scored[]) => of.filter(({ verdict }) => verdict === 'expected').length;
  return scored.length === 100 && scored.every(({ verdict }) => verdict !== 'fault' && verdict !== 'to read') && good(scored) >= 95
    && QUESTIONS.every((_, index) => good(scored.filter(({ question }) => question === index + 1)) >= 4);
};

export const report = (answers: Answer[], reading: Reading = {}): string => {
  const scored = score(answers, reading);
  const fixed = scored.filter(({ key }) => !key.endsWith('.reworded'));
  const reworded = scored.filter(({ key }) => key.endsWith('.reworded'));
  const count = (of: Scored[], verdict: Verdict) => of.filter((one) => one.verdict === verdict).length;
  const rows = QUESTIONS.map(({ text }, index) => {
    const mine = fixed.filter(({ question }) => question === index + 1);
    const other = reworded.find(({ question }) => question === index + 1);
    const cells = [index + 1, text, `${count(mine, 'expected')} of ${mine.length}`, count(mine, 'fault'), count(mine, 'to read'), other?.verdict ?? '–'];
    return `| ${cells.join(' | ')} |`;
  });
  const sum = (of: Scored[]) => `${count(of, 'expected')} of ${of.length} as expected, ${count(of, 'not expected')} not as expected, ${count(of, 'fault')} faults, ${count(of, 'to read')} to read`;
  return [
    '| # | Question | As expected | Faults | To read | Other words |', '| --- | --- | --- | --- | --- | --- |', ...rows, '',
    `The 20 questions: ${sum(fixed)}. ${passed(fixed) ? 'Passed' : 'Not passed'}.`, `In other words: ${sum(reworded)}.`, '',
    ...scored.filter(({ verdict, why }) => verdict !== 'expected' || why.length).map(({ key, verdict, why }) => `- ${key} ${verdict}${why.length ? `: ${why.join('; ')}` : ''}`),
  ].join('\n');
};

export const readAnswers = (directory: string): Answer[] =>
  readFileSync(join(directory, 'answers.jsonl'), 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line) as Answer);

export const readReading = (directory: string): Reading => {
  try {
    return JSON.parse(readFileSync(join(directory, 'reading.json'), 'utf8')) as Reading;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return {};
    throw error;
  }
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const directory = process.argv[2];
  if (!directory) throw new Error('Name the directory of a run: node test/ask/score.ts <directory>');
  console.log(report(readAnswers(directory), readReading(directory)));
}
