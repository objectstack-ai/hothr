# HotHR

HR for small and mid-size companies, for the money people spend for work and for their days off: a trip is asked for, the expenses are recorded
and sent, the right person approves them, and the employee is paid back. Leave is asked for, approved and taken off the balance. Behind it all stands one record for everybody who works for you.

HotHR works alone. It needs no CRM, no ERP and no other app.

## What it does

- **Trips.** An employee files a travel request with the purpose, the dates, the itinerary and an estimate. Their manager decides.
  The expense reports of the trip are then added up against the estimate. A report on a trip that was cancelled says so.
- **Expenses.** Everybody records what they spent, attaches the receipt, and says whether they or the company paid. For a receipt
  in another currency, the original amount is kept beside the amount that is paid back. HotHR marks an expense without a receipt, and
  a receipt number that was used before. Neither mark stops anything.
- **Approval.** Selected expenses are sent together as one report. The manager of the employee decides. From a total that you set,
  2,000 to begin with, a Finance Manager decides as well, unless one of them gave the first approval. Two approvals come from two people. Nobody approves their own report, an administrator included.
- **Payment back.** The Expense Accountant sees what is to be paid, to whom and to which bank account, and marks reports as paid, one or
  several at once. The employee gets a notice.
- **Leave.** People ask for days off, and HotHR counts them without weekends and holidays. Their manager decides, or HR when there is none, and sees who of their people is away.
  HR sets the types of leave and grants the days of a year. A medical note is open to the employee, HR and administrators, and not to the manager.
- **Employee records.** One for each person, with or without an account: department, manager, dates, private details and bank account.
  The first list can come from Excel. Each part is open only to those who need it.
- **Workers without an account.** HR names a colleague who files their expenses, and enters their leave. The manager of the worker decides, neither the worker nor the
  colleague can approve, and the worker is the one who is paid.
- **Expense standards.** Your limits for hotels, meals and the like, for everybody to read. They are advice and stop nothing.
- **AI assistants.** An assistant that you connect can prepare an expense from a receipt, check a report before you decide, and answer
  questions such as how much is still owed to employees. It sees only what the person who asks may see.
  An assistant that you sign in through the browser leaves the sending to you, and reads no leave. One that holds your API key reads leave as you do, and has all of your rights.

## Who may do what

An administrator gives each person one or more positions.

| Position | May |
| --- | --- |
| **Employee** | record and send their own expenses and trips, attach receipts, ask for leave, file for the workers they were named for, and decide what is sent to them as a manager |
| **Finance Manager** | read all expenses, reports and travel requests, decide on large reports and on those of people without a manager, export the lists, keep the expense standards |
| **Expense Accountant** | read all expenses, reports and travel requests, mark approved reports as paid, see the bank accounts, export the lists, keep the expense standards |
| **HR** | keep all employee records, private details and bank accounts, and name who files for a worker. Set the types of leave, grant the days, and enter and read the leave of everybody. Sees nobody else's expenses |

Somebody without a position can record and send their own expenses and trips, attach receipts and ask for leave once you have accepted step 2 below, and deletes no expense.
Give **HR** to somebody who neither approves nor pays
expenses: otherwise one person could change a bank account and then pay to it.

## What to do first

1. **Choose the currency**, before the first expense: **Setup** → **Company Settings** → **Language & Region** → **Default currency**.
   All amounts are in this one currency, and changing it later converts nothing.
2. **Let everybody record expenses**: HotHR suggests the permission set *HR User* for all signed-in users. Choose **Grant** on the page of HotHR in the
   marketplace. Until then, only people with a position can use it.
3. **Give the positions**: **Setup** → **Access & Sharing** → **Positions**. Open a position and choose **Members** → **Add members**. Without an Expense Accountant,
   nobody can mark a report as paid.
4. **Set the manager of each person**: **Setup** → **Users & Organization** → **Users**. Open the person and choose **Set Manager**. Without a manager,
   the Finance Managers decide.
5. **Replace the sample standards**: **HR** → **Expense Standards**. Open each one and choose **Edit**, or untick **Active**.
6. **Set the total from which finance decides**: **HR** → **HR Settings** → **New HR Setting** → **Finance Decides From**. Until then it is 2,000, in whatever currency.
7. **Create the employee records**, by hand or from Excel: **HR** → **Employee Records**. This is work for the position HR.
   Everybody who asks for leave needs a record with their account on it, and so does a colleague who files for workers without one.
8. **Create the working calendar**, before the first leave: **Setup** → **Company Settings** → **Working Calendars**. Tick **Default**, and enter your holidays under
   **Holidays & Workday Swaps**: HotHR brings none. Without the calendar, no leave in working days can be sent.
9. **Look through the leave types and grant the days**: **HR** → **Leave Types**, then **Leave Balances** → **Grant for a Year**. This is work for the position HR. Nobody in HR
   grants days to themselves: another HR person or an administrator does.
10. **Send one trial report** and see that the approver gets it under **Approvals**. If nobody is asked, read *A server of your own* under *Known limits*.

**To try it you need a second person**, because nobody approves their own. Create a second user, set them as your manager, and sign in as them
in another browser.

Everybody sends their expenses with **Submit for Reimbursement**, and decides under **Approvals** on the home page.

## Sample data

The sample data is six expense standards, in Chinese where the system language is Chinese, and in English otherwise, and three types of leave, in the language of the system. The names of the standards
begin with *Sample:*, and they are not the policy of your company. Replace them before you connect an AI assistant: it reads them as your rules. To remove them all, choose **Purge sample data**
under the three dots on the page of HotHR in the marketplace.

There are no sample people, expenses, reports, trips or days of leave. Without the sample data, every list is empty.

## Credentials

None. HotHR connects to no other service, and asks for no key or password when it is installed.

## Known limits

- **Receipts are not locked.** Whoever attached a receipt can delete or replace it, also after the report was approved or paid. Finance should
  keep a copy outside HotHR.
- **HotHR records a payment and moves no money.** It posts nothing to your accounting either.
- **One currency.** All amounts are paid back in the currency of the company, with at most two decimals. HotHR converts nothing: the employee enters the amount
  in the company's currency. Currencies with three decimals, such as the Kuwaiti dinar, are not supported yet.
- **A server of your own.** An installed app does not start the services it needs. Before you install HotHR, the app that your ObjectStack server runs has to name them
  itself: `requires: ['automation', 'triggers', 'auth', 'ui', 'approvals', 'sharing']`. Without them a report is submitted, and nobody is asked to approve it.
- **The Free plan runs nothing on a schedule.** On a server of your own it does, unless you turned that off. Five checks of HotHR run on a schedule:
  - *An expense report* whose approval was interrupted goes back to **Draft** within about ten minutes, and its owner gets a notice. On the Free plan it stays **Submitted**
    and nobody is asked. Its owner opens it, chooses **Back to Draft** once five minutes have passed, and submits it again.
  - *A travel request* or *a leave request* whose approval was interrupted: the same, with the same way out.
  - *Employee records* are compared each night with the manager and the department of the user. A change of those reaches the record at once without this check. If
    one did not, HR opens the record, changes something and saves: HotHR then takes both from the user again.
  - *Who reads a leave* is compared each night with the manager and the account on the employee record. A change of those reaches the leave at once without this check.
- **Several payments at once.** Before you mark several reports as paid, the window shows how many there are, and not their total.
- **One working calendar for everybody.** People with other holidays, in another country for example, are counted by the same one. Part-time weeks are not known.
- **Leave follows no law by itself.** You enter how many days somebody has, and what is carried over to the next year.
- **Checklists for joining and leaving** are not there yet.
- **Left out on purpose:** payroll, social insurance and income tax, attendance devices, recruiting and performance reviews.

## Languages, manual and licence

- The app speaks English, Simplified Chinese, Japanese and Spanish. The manual is in English and Chinese.
- On a computer, the manual opens with the question mark at the top of a list. It is also at [hothr.ai](https://hothr.ai).
- The source is at [github.com/objectstack-ai/hothr](https://github.com/objectstack-ai/hothr), under the licence AGPL-3.0-only. ObjectStack AI LLC also offers
  commercial terms.
