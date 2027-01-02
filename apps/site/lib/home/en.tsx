import { notice } from '@/.collected/home.json';
import { partsOf } from '@/lib/home/parts';
import { site } from '@/lib/site';

export const en = {
  url: '/',
  docs: '/docs',
  /** The folder of its pictures in docs/images. */
  images: '',
  other: { url: '/zh-Hans', lang: 'zh-Hans', name: '中文' },
  nav: { docs: 'Documentation', roadmap: 'What it covers' },

  title: <>Ask before the trip. Report after it.</>,
  intro: 'HotHR is open-source HR software that starts with travel and expenses, on your own server.',
  /** While the README has its notice. */
  notice,
  run: 'Try it on your computer',
  manual: 'Read the manual',
  hero: 'An expense report of 2,176.00 for a trip, marked as paid, with its four expenses',
  phoneHero: 'The same expense report on a phone',

  trip: {
    title: 'Follow one trip',
    /** Between the two parts of a step. Chinese has none. */
    space: ' ',
    text: 'Emma Clark of the sales team visits a customer for four days. All names are invented.',
    steps: [
      ['Ask first.', 'Emma writes where, when, why and about how much: 2,200.00.'],
      ['Her manager says yes', 'in the Approvals Inbox.'],
      ['Record what was spent,', 'each with its receipt and who paid.'],
      ['Send it all together.', 'Four expenses become one report for the trip.'],
      ['Two people look at it.', 'Her manager, and a Finance Manager, because it is 2,000 or more. The company sets that amount.'],
      ['Finance marks it paid,', 'with date and reference. The trip closes by itself.'],
    ] as [name: string, what: string][],
    money: 'HotHR records the payment. It moves no money.',
    all: 'How a trip works, step by step',
    approved: 'The approved travel request, with its estimate of 2,200.00',
    approvedCaption: 'The request, approved. Its estimate is what the expenses are held against.',
    inbox: 'The report waiting for a decision, as the one who decides sees it',
    inboxCaption: 'The report waits for the one who decides.',
    bill: 'What the trip cost',
    head: ['Expense', 'Paid by', 'Amount'],
    rows: [
      ['Flight', 'Company', '640.00'],
      ['Hotel, 3 nights at 380.00', 'Employee', '1,140.00'],
      ['Meals, 4 days', 'Employee', '300.00'],
      ['Taxis', 'Employee', '96.00'],
    ],
    sums: [
      ['Total', '2,176.00'],
      ['To pay back, without the flight', '1,536.00'],
      ['Difference from the estimate', '-24.00'],
    ],
    expenses: 'The four expenses on the report, each with its category, who paid and the amount',
  },

  positions: {
    title: 'Four positions',
    text: 'A person can hold more than one. Nobody approves a report of their own, whatever they hold.',
    list: [
      ['Employee', 'Records their own expenses and travel requests and sends them. Decides what is sent to them as a manager.'],
      ['Finance Manager', 'Reads every report and travel request, approves the large reports, and keeps the expense standards.'],
      ['Expense Accountant', 'Reads every report and travel request, marks approved reports as paid, and keeps the expense standards.'],
      ['HR', 'Keeps all employee records, private details and bank accounts, and names who files for a worker. Sees nobody else’s expenses.'],
    ] as [name: string, what: string][],
    all: 'Who approves what',
    anchor: 'who-approves-it',
  },

  parts: {
    title: 'What it covers',
    list: partsOf(
      {
        'Travel and expenses': { name: 'Travel and expenses', what: 'Travel requests, expenses with receipts, reports, approval and payment.', page: '/expense/recording' },
        'Employee record': { name: 'Employee record', what: 'Everyone in the company, with or without an account, and private details that only a few can read.', page: '/employee/record' },
        'Expenses filed for someone else': { name: 'Expenses for someone else', what: 'For a worker without an account. Neither the one who files nor the one who spent may approve.', page: '/expense/for-workers' },
        Leave: { name: 'Leave', what: 'Requests, balances, approval, and who is away.' },
        'Expense figures and asking an AI for them': { name: 'Expense figures', what: 'Ten figures about expenses, each with one definition, through an AI assistant that you connect.', page: '/expense/figures' },
        'Joining and leaving': { name: 'Joining and leaving', what: 'Checklists, a planned last day, and notices before a contract or a probation ends.' },
      },
      { here: 'can be used', planned: 'planned' },
    ),
    leftOut: 'Left out on purpose: payroll, social insurance and income tax, attendance devices, recruiting, and performance reviews.',
    full: 'The whole roadmap',
  },

  yours: {
    title: 'On your own server',
    parts: [
      ['Your own database', 'The data is in a PostgreSQL that you run, and the receipts are files on the same server.', 'Install it', '/docs/install'],
      ['Open source', 'The licence is the standard AGPL-3.0, and the source is on GitHub.', 'Read the source', site.github],
      ['Made to be changed', 'Add a field, change a rule or an approval, and check it with the tests that come with it.', 'Change it', '/docs/change'],
    ] as [name: string, what: string, how: string, href: string][],
  },

  footer: { licence: 'HotHR, AGPL-3.0-only', tell: 'Tell us how your company works', platform: 'Built on ObjectStack' },
};

/** A text that one language has and another lacks fails the types. */
export type HomeText = typeof en;
