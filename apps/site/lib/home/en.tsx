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

  title: <>HR software that follows your rules.</>,
  intro: 'Open source, and made for your coding agent to change. Tell it the new rule: it writes a few lines that you can read, they are checked before they run, and the platform holds everybody to them.',
  /** While the README has its notice. */
  notice,
  run: 'Try it on your computer',
  manual: 'See what a change takes',
  hero: 'An expense report of 2,176.00 for a trip, marked as paid, with its four expenses',
  phoneHero: 'The same expense report on a phone',

  ask: { you: 'You say', quote: 'Add a project number to expenses. Make it required from 1,000 up.', agent: 'Your coding agent writes' },

  change: {
    title: 'Say what you want changed',
    text: 'Most HR software asks you to work its way. In HotHR a rule is a few lines that you can read, and that your coding agent can write.',
    steps: [
      ['Your agent writes it', 'With its name in four languages and a column in the list that finance reads, the whole change above took 11 lines. You read them before you keep them.'],
      ['It is checked before it runs', 'We misspelt a field on purpose. The check refused it within five seconds and named the right word.'],
      ['It holds everywhere', 'An expense of 1,200 without a project number is refused on the screen, through the API and from an AI assistant. The rule was written once.'],
    ] as [name: string, what: string][],
    code: 'project_number: Field.text({\n  label: \'Project Number\',\n  requiredWhen: P`record.amount >= 1000`,\n})',
    refused: 'unknown field `amout` on `hr_expense` — did you mean `amount`?',
    screen: 'The expense form: with an amount of 1,200 the new field Project Number is required',
    limit: 'The check finds what is written wrong. Whether it is what you meant, you still look at in the running app.',
    how: 'Make your first change',
  },

  rules: {
    title: 'The same rules for everyone, AI included',
    text: 'HotHR runs on ObjectStack, an open-source platform. It checks permissions on every call, whether a person, a program or an assistant makes it.',
    list: [
      ['Nobody approves their own', 'Not a manager, not finance, and not an administrator.'],
      ['Your assistant can do no more than you', 'Connect Claude or another assistant over MCP. It sees only what your account may see. When it signs in through the browser, sending, approving and marking as paid stay with a person.'],
      ['Private stays private', 'Identity documents and bank accounts have permissions of their own. A manager does not see them.'],
    ] as [name: string, what: string][],
    all: 'Who may do what',
    anchor: 'who-approves-it',
  },

  trip: {
    title: 'Start with trips and expenses',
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

  parts: {
    title: 'What it covers',
    list: partsOf(
      {
        'Travel and expenses': { name: 'Travel and expenses', what: 'Travel requests, expenses with receipts, reports, approval and payment.', page: '/expense/recording' },
        'Employee record': { name: 'Employee record', what: 'Everyone in the company, with or without an account, and private details that only a few can read.', page: '/employee/record' },
        'Expenses filed for someone else': { name: 'Expenses for someone else', what: 'For a worker without an account. Neither the one who files nor the one who spent may approve.', page: '/expense/for-workers' },
        Leave: { name: 'Leave', what: 'Requests, balances, approval, and who is away.', page: '/leave/asking' },
        'Expense figures and asking an AI for them': { name: 'Expense figures', what: 'Ten figures about expenses, each with one definition, through an AI assistant that you connect.', page: '/expense/figures' },
        'Joining and leaving': { name: 'Joining and leaving', what: 'Checklists, a planned last day, and notices before a contract or a probation ends.' },
      },
      { here: 'can be used', next: 'in the next version', planned: 'planned' },
    ),
    leftOut: 'Left out on purpose: payroll, social insurance and income tax, attendance devices, recruiting, and performance reviews.',
    full: 'The whole roadmap',
  },

  yours: {
    title: 'Yours, and it stays yours',
    parts: [
      ['Your server, your data', 'The data is in a PostgreSQL database that you run. Receipts are files on the same server.', 'Install it', '/docs/install'],
      ['No price per person', 'HotHR is open source under AGPL-3.0. Run it and change it for as many people as you like. Others use your changed version over a network? Then you offer them its source.', 'Read the source', site.github],
      ['Your changes come along', 'They are in Git beside ours. We updated a changed HotHR: the new field, its rule and the data were kept. Where you and we changed the same rule, look again; the tests that come with it help you find the place.', 'Change it', '/docs/change'],
    ] as [name: string, what: string, how: string, href: string][],
  },

  end: { title: 'Try it with a rule of your own.', text: 'Four commands, and it runs on your own computer. Do you build for customers? Start with a rule of theirs.' },

  footer: { licence: 'HotHR, AGPL-3.0-only', tell: 'Tell us how your company works', platform: 'Built on ObjectStack' },
};

/** A text that one language has and another lacks fails the types. */
export type HomeText = typeof en;
