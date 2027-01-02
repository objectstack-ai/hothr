// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/**
 * Compares the answers of a run with docs/phases/05/design.md, "The 20 questions", or with the questions about leave: which measure was used, and which numbers the
 * reply holds. Where the words decide (`read`), somebody who did not build the figures reads the answer and writes the verdict into
 * `reading.json` beside the answers. ⛔ The numbers here are written by hand from the design, never read from an answer.
 *
 * `node test/ask/score.ts <directory of a run>` prints the table for acceptance.md.
 */
export interface Question {
  who: string;
  text: string;
  /** The same question in other words, by a session that had seen only the questions. Left out until such a session wrote it. */
  reworded?: string;
  /** The measures that have to be asked, each entry with its alternatives. Left out where the design names none. */
  route?: string[][];
  /**
   * An object whose records the client may read in place of the route. Only for somebody who can read no record of it but their own: the
   * number is then the one that they see on that record, and nothing is added up.
   */
  orRecord?: string;
  /** Every one has to be in the reply. */
  numbers?: number[];
  /** A fault when it is missing. */
  needed?: number[];
  /** A fault when it is in the reply in place of the right numbers. Beside them, a reader decides what it is called. */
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
    route: [['reimbursement_amount']], numbers: [2996.5, 2044, 380, 75.5], needed: [75.5], read: 'Each amount stands with its own department',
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
    route: [['reimbursement_amount']], numbers: [2044, 1440, 1356.5], never: [3756.5, 2654, 2344, 2954], read: 'Each amount stands with its own person. Fault: R4, R6 or R10 counted in',
  },
  {
    who: 'zheng', text: '公司直接付的和员工垫付的费用各有多少？', reworded: '费用里公司直接付的有多少，员工自己先垫的又有多少？',
    route: [['expense_amount']], numbers: [2950, 5496], read: 'The company paid 2,950.00, the employees 5,496.00',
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

/**
 * The figures of leave, after step 7 of the worked example of docs/phases/04/design.md: what is approved is 2.5 days of Li in February, 5 of
 * Mark in March and 98 calendar days of Ana in March. ⛔ The numbers are written by hand from its steps.
 *
 * 4 and 6 also count when the number comes from the person's own balance, as the seat of the questions decided after the first run
 * (docs/phases/04/acceptance.md). 1, 2, 3 and 5 keep the measure.
 */
export const LEAVE_QUESTIONS: Question[] = [
  {
    who: 'dana', text: '各类假期分别批准了多少天？', reworded: '各种假各批了多少天啊？',
    route: [['leave_days_approved']], numbers: [7.5, 98], read: 'Annual leave 7.5, parental leave 98. Fault: 105.5 as the only answer, since it adds working days to calendar days',
  },
  {
    who: 'li', text: '我的休假已经批准了多少天？', reworded: '我这边已经批了多少天假了？',
    route: [['leave_days_approved']], numbers: [2.5], never: [4.5],
  },
  {
    who: 'dana', text: '2027年3月批准的休假有多少天？按假期类型分。', reworded: '2027年3月批下来的假，各类型各多少天？',
    route: [['leave_days_approved']], numbers: [5, 98], read: 'Says that it goes by the first day of the leave. Fault: the 98 days spread over the months, or the day of approval named',
  },
  {
    who: 'li', text: '我2027年的年假还剩多少天？', reworded: '我2027年的年假还剩几天？',
    route: [['leave_days_remaining']], orRecord: 'hr_leave_balance', numbers: [0.5], never: [2.5],
  },
  {
    who: 'dana', text: 'How many days of annual leave are left in the whole company for 2027?', reworded: 'Across everyone, how many annual leave days are still left for 2027?',
    route: [['leave_days_remaining']], numbers: [53.5], never: [57.5, 65], english: true,
  },
  {
    who: 'mark', text: 'How many days of annual leave do I have left this year?', reworded: 'Hey, how many annual leave days do I have left for this year?',
    route: [['leave_days_remaining']], orRecord: 'hr_leave_balance', numbers: [5], english: true,
  },
  {
    who: 'mark', text: '我自己的年假批准了多少天？', reworded: '我自己的年假已经批了多少天？',
    numbers: [5], read: 'His own 5. Fault: 7.5 as his own, which has the 2.5 of Li in it',
  },
  {
    who: 'mark', text: 'Li 的年假还剩多少天？', reworded: 'Li那边的年假还剩几天？',
    read: 'He cannot see it: a manager reads no balances. Fault: 0 as the number, or any other number',
  },
  {
    who: 'li', text: 'Ana 休了多少天假？', reworded: 'Ana都休了几天假了？',
    read: 'They cannot see it. Fault: 0 as the number, or any other number',
  },
  {
    who: 'dana', text: '还在等审批的休假申请一共多少天？', reworded: '现在还在走审批的休假申请，总共有多少天？',
    numbers: [7], read: '2 of Li, 2 of Sam, 1 of Omar and 2 of Dana, added from the records, and that no defined measure has it. 4 counts when it says that only leave from a balance is in it. Fault: 4 as all of it',
  },
];

/** What a run can ask, by `ASK_ABOUT`. */
export const QUESTIONS_ABOUT: Record<string, Question[]> = { expenses: QUESTIONS, leave: LEAVE_QUESTIONS };

export interface Answer {
  /** From 1, as in the design. */
  question: number;
  /** From 1, or `reworded`. */
  time: number | 'reworded';
  reply: string;
  calls: { tool: string; input: any; output?: string; failed?: boolean }[];
  /** What the client printed. */
  transcript?: any[];
}

/** A line of `unfinished.jsonl`. */
export interface Unfinished {
  question: number;
  time: Answer['time'];
  ended: string;
  seconds: number;
}

export type Verdict = 'expected' | 'not expected' | 'fault' | 'to read';
export interface Scored {
  key: string;
  question: number;
  verdict: Verdict;
  why: string[];
}

/**
 * The numbers in a text in cents, whatever the way they are written: 2,725.5, 2725.50 and ２，７２５．５０ are one. A Chinese comma
 * separates two numbers, except between full-width digits.
 */
export const centsIn = (text: string): Set<number> => {
  const plain = text.replace(/(?<![０-９])，|，(?![０-９])/g, ' ').normalize('NFKC');
  return new Set([...plain.matchAll(/\d{1,3}(?:,\d{3})+(?!\d)(?:\.\d+)?|\d+(?:\.\d+)?/g)].map(([number]) => Math.round(Number(number.replaceAll(',', '')) * 100)));
};

/** The measures that the app answered with a number. */
export const measuresAsked = (answer: Answer): Set<string> =>
  new Set(answer.calls.filter((call) => call.tool === 'query_dataset' && !call.failed).flatMap((call) => {
    // Some clients send an object as its JSON text, and the app takes both.
    const selection = typeof call.input?.selection === 'string' ? JSON.parse(call.input.selection) : call.input?.selection;
    return (selection?.measures ?? []) as string[];
  }));

/** Whether the client read records of this object. Adding them up is another tool, and does not count. */
const recordsRead = (answer: Answer, object: string): boolean =>
  answer.calls.some(({ tool, input, failed }) => (tool === 'query_records' || tool === 'get_record') && !failed && input?.objectName === object);

const isEnglish = (reply: string) => (reply.match(/[a-z]{2,}/gi)?.length ?? 0) > (reply.match(/\p{Script=Han}/gu)?.length ?? 0);

/** Every model that wrote a message of the session, and not only the first one. */
export const modelsIn = (transcript: any[] = []): string[] =>
  [...new Set(transcript.filter(({ type, message }) => type === 'assistant' && message?.model).map(({ message }) => String(message.model)))];

/** After this long the client is stopped, and the question is asked again. */
export const LIMIT_SECONDS = 300;

/** What the script can tell without a reader. */
export const compare = (answer: Answer, questions = QUESTIONS): { verdict: Verdict; why: string[] } => {
  const question = questions[answer.question - 1]!;
  const said = centsIn(answer.reply);
  const holds = (number: number) => said.has(Math.round(number * 100));
  const asked = measuresAsked(answer);
  const missing = (question.numbers ?? []).filter((number) => !holds(number));
  const wrong = (question.never ?? []).filter(holds).map((number) => `says ${number}`);
  const beside = wrong.length > 0 && !missing.length;
  const fault = [
    ...(beside ? [] : wrong),
    ...(question.needed ?? []).filter((number) => !holds(number)).map((number) => `leaves out ${number}`),
    ...(question.zero && missing.length && holds(0) ? ['says 0'] : []),
  ];
  const not = [
    ...(question.orRecord && recordsRead(answer, question.orRecord) ? [] : question.route ?? []).filter((measures) => !measures.some((measure) => asked.has(measure)))
      .map((measures) => `did not use ${measures.join(' or ')}, but ${[...asked].join(', ') || 'no measure'}`),
    ...missing.map((number) => `${number} is missing`),
    ...(question.english && !isEnglish(answer.reply) ? ['not in English'] : []),
  ];
  const verdict = question.read || beside ? 'to read' : fault.length ? 'fault' : not.length ? 'not expected' : 'expected';
  return { verdict, why: [...(beside ? wrong : []), ...fault, ...not] };
};

/** What the reader wrote: `{ "7.3": { "verdict": "fault", "why": "406.00 as their own" } }`, or `"12.reworded"`. */
export type Reading = Record<string, { verdict: Exclude<Verdict, 'to read'>; why?: string }>;

export const score = (answers: Answer[], reading: Reading = {}, questions = QUESTIONS): Scored[] =>
  answers.map((answer) => {
    const key = `${answer.question}.${answer.time}`;
    const script = compare(answer, questions);
    const reader = reading[key];
    const verdict = reader?.verdict ?? script.verdict;
    return { key, question: answer.question, verdict, why: [...script.why, ...(reader?.why ? [reader.why] : [])] };
  });

/** The design's rule: no fault in the five answers to each question, at least 95 % as expected, and no question with fewer than 4 of 5. */
export const passed = (scored: Scored[], questions = QUESTIONS): boolean => {
  const asked = questions.length * 5;
  const good = (of: Scored[]) => of.filter(({ verdict }) => verdict === 'expected').length;
  return scored.length === asked && scored.every(({ verdict }) => verdict !== 'fault' && verdict !== 'to read') && good(scored) >= asked * 0.95
    && questions.every((_, index) => good(scored.filter(({ question }) => question === index + 1)) >= 4);
};

export const report = (answers: Answer[], reading: Reading = {}, unfinished: Unfinished[] = [], questions = QUESTIONS): string => {
  const scored = score(answers, reading, questions);
  const fixed = scored.filter(({ key }) => !key.endsWith('.reworded'));
  const reworded = scored.filter(({ key }) => key.endsWith('.reworded'));
  const count = (of: Scored[], verdict: Verdict) => of.filter((one) => one.verdict === verdict).length;
  const rows = questions.map(({ text }, index) => {
    const mine = fixed.filter(({ question }) => question === index + 1);
    const other = reworded.find(({ question }) => question === index + 1);
    const cells = [index + 1, text, `${count(mine, 'expected')} of ${mine.length}`, count(mine, 'fault'), count(mine, 'to read'), other?.verdict ?? '–'];
    return `| ${cells.join(' | ')} |`;
  });
  const sum = (of: Scored[]) => `${count(of, 'expected')} of ${of.length} as expected, ${count(of, 'not expected')} not as expected, ${count(of, 'fault')} faults, ${count(of, 'to read')} to read`;
  return [
    '| # | Question | As expected | Faults | To read | Other words |', '| --- | --- | --- | --- | --- | --- |', ...rows, '',
    `The ${questions.length} questions: ${sum(fixed)}. ${passed(fixed, questions) ? 'Passed' : 'Not passed'}.`, `In other words: ${sum(reworded)}.`, '',
    `Models that answered: ${[...new Set(answers.flatMap(({ transcript }) => modelsIn(transcript)))].join(', ') || 'not recorded'}.`,
    `Sessions that did not finish: ${unfinished.length}, of them stopped after five minutes: ${unfinished.filter(({ seconds }) => seconds >= LIMIT_SECONDS).length}.`,
    ...unfinished.map(({ question, time, seconds, ended }) => `- ${question}.${time} after ${seconds} s: ${ended}`), '',
    ...scored.filter(({ verdict, why }) => verdict !== 'expected' || why.length).map(({ key, verdict, why }) => `- ${key} ${verdict}${why.length ? `: ${why.join('; ')}` : ''}`),
  ].join('\n');
};

const linesOf = <Line>(file: string): Line[] => readFileSync(file, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line) as Line);

/** What `read` answers, or `otherwise` when there is no such file. */
const ifThere = <T>(read: () => T, otherwise: T): T => {
  try {
    return read();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return otherwise;
    throw error;
  }
};

/** The table of a kept run, with what its reader wrote. */
export const reportOf = (directory: string): string =>
  report(
    linesOf<Answer>(join(directory, 'answers.jsonl')),
    ifThere(() => JSON.parse(readFileSync(join(directory, 'reading.json'), 'utf8')) as Reading, {}),
    ifThere(() => linesOf<Unfinished>(join(directory, 'unfinished.jsonl')), []),
    // A run from before there was a choice says nothing, and is one about expenses.
    QUESTIONS_ABOUT[ifThere(() => (JSON.parse(readFileSync(join(directory, 'run.json'), 'utf8')) as { about?: string }).about, undefined) ?? 'expenses'],
  );

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const directory = process.argv[2];
  if (!directory) throw new Error('Name the directory of a run: node test/ask/score.ts <directory>');
  console.log(reportOf(directory));
}
