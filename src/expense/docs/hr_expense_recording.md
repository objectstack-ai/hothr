---
title: Expenses — Recording and Reports
description: Recording what you spent with its receipt, sending it on an expense report, who approves it, its payment back, and what an assistant does for you.
order: 1
# sources: the objects this doc documents. Build ignores unknown frontmatter keys.
sources:
  - object:hr_expense
  - object:hr_expense_report
  - object:hr_expense_standard
  - skill:expense_filing
  - skill:expense_check
---

# Expenses — Recording and Reports

For everyone who spends money for the company, their managers, and finance.
An expense is one cost with its receipt. You record your expenses, send them
together on an **expense report**, the right people approve the report
under **Approvals** on their home page, and an expense accountant marks it paid once you have been paid back.

Somebody without an account can't do this. HR names who files for them: see
[For a Worker Without an Account](./hr_expense_for_workers.md).

## Recording an expense

Open **Expenses** in the **HR** app, which shows **My Expenses**, and choose **New**: the
**Description**, the **Date**, the **Category**, the **Amount**, who it was
**Paid By** and, if you like, the **Merchant** and the **Receipt Number**.
Attach the receipt in the **Attachments** tab.

- **Date** is the day the money was spent, and can't be in the future. For something paid in
  advance, such as a hotel, enter the day you paid. HotHR doesn't know your time zone, so it
  takes a date once that day has begun somewhere in the world.
- **Amount** can't be 0; the smallest is 0.01. It has at most two decimals. The form and the list round what you type:
  10.999 becomes 11.00. An import, or another program, that sends 10.999 is refused.
  The amount is in your organization's currency, and it is what is paid back.
- An older expense with an amount of 0 or a date in the future stays as it is, and you can still
  change the rest of it and submit it. Correct it before you do.
- **Original Amount** and **Original Currency** are for a receipt in another currency:
  12.50 and EUR, beside an **Amount** of 13.60. You work out the **Amount** yourself;
  HotHR has no exchange rates. The form starts with your organization's currency, so
  **change it to the one on the receipt**. An original amount without a currency is
  refused, and a currency without an amount is not kept. Your approver and finance see
  both beside the amount, and no total counts them. A currency with three decimals
  keeps them here: 10.125 KWD.
- **Paid By** is always filled: the employee, which is you and the default, or
  the company. It can't be cleared, because **To Pay Back** counts only what
  an employee paid.

**Source** says how the record arrived: typed by a person, written by an
agent, or imported. It decides nothing.

An expense's **Status** is not yours to set: it follows the report the
expense is on.

### Two signs: no receipt, and a number used before

HotHR marks an expense that deserves a second look. Neither sign stops anything: you can
submit, and the approver can approve.

- **No Receipt**: nothing is attached to the expense. The sign goes when you attach a file and
  comes back when the last one is removed, also after the report was sent. The open page shows
  it when you load it again.
- **Number Reused**: the same number is on another expense, yours or somebody else's.
  Spaces and capitals make no difference, and an empty number is never marked. You are not told
  whose expense it is. The expense that had the number first is not marked until it is changed
  or sent itself. If the other expense is corrected or deleted, the sign goes the next time yours is
  changed or sent.

You see both as columns in **My Expenses** and on the expense; on a phone, on the expense. When you submit, a message says how
many expenses have each sign; **Submit for a Trip** on an expense's page also shows them before you confirm. The
approver sees the same columns in the expense list on the report, and on the approval page two numbers:
**Without Receipt** and **Number Reused**.

**Finance finds the other expense** in the view **All Expenses**: search for the number without its
spaces. The search finds it however it was written.

**Review Notes** is where an assistant, or you, writes what a check of the
expense found: above a standard, a receipt number seen before, a missing
receipt. The approver reads it in the expense list on the report. HotHR
writes nothing there itself, and it locks with the rest of the expense once
the report is sent, so notes are written on each expense **before** it is
sent. The report has **Review Notes** of its own, but a report under approval
is locked as a whole, the approver included: its notes can be written only
while the report is back in Draft.

## Submitting for reimbursement

Tick the expenses in **My Expenses** and choose **Submit for
Reimbursement** in the bar that appears. There is nothing to fill in: the expenses go
on one expense report, and it is submitted at once.

- **One expense** is sent at once, without a question. Tick it, right-click it, or open
  its page. On a phone, tap the three dots beside it, or open it.
- **Several expenses** are listed once more before they are sent: choose **Run**.
  To tick several on a phone, choose **Select** under the three dots at the top of the
  list; the buttons may be under **More** in the bar.
- Only your own expenses, on no report yet and not approved, can be
  submitted. One that cannot has no such button. Among several, it is left out, and
  the window says how many are. If one was put on a report in the meantime, nothing
  is submitted and the message names it.
- The report's **Title** is your name, the report's number and the expenses' dates, such as
  *Ann Meyer · ER-0012 · 2026-12-30 – 2026-12-31*, so that whoever decides or pays tells two
  reports apart, and finance finds yours by searching for your name or the number. Reports made before
  this version keep their title. You can
  change it while the report is a **Draft**. **Total** adds every
  expense on it; **To Pay Back** adds only the ones you paid yourself.

### Expenses of a trip

If the expenses belong to a trip you asked for, choose **Submit for a Trip**
instead and pick the travel request. It is beside **Submit for Reimbursement** in the
list; on an expense's own page it is under the three dots. It offers only your own
**Approved** and **Closed** requests; a closed one goes back to **Approved**. The report is made and submitted exactly as above, and
it names the request. A trip can be reported in several reports; a report
names one request at most. **Submit for Reimbursement** stays one click for an
expense with no trip.

The request can't be added to a report afterwards: choose it when you submit.

Follow your reports in **Expense Reports**, in the view **My Reports**. The name of
the view at the top of a list opens the other views.

## Who approves it

- Your **manager** decides, the manager on your user
  record. With no manager there, the **Finance Managers** decide instead.
- **From the total that your company set**: a **Finance Manager** decides too, after
  the first approver, and the report counts only once they approve. With no
  Finance Manager, an administrator does.
- **A Finance Manager is not asked twice about one report.** If a Finance Manager took the first
  decision, one approval is enough, whatever the total: when you have no
  manager, or when your manager is a Finance Manager. The same goes for an
  administrator's first decision when nobody but you is a Finance Manager. What counts is who
  decided, and the position they held then: once the first step was handed to
  somebody who is not a Finance Manager, a large report still goes to finance.
- **Two approvals come from two people.** Whoever gave the first is not asked for
  the second. With nobody else to ask, an administrator decides.

**Nobody decides their own, administrators included.** An administrator can set the status of somebody
else's report through the API, to repair one whose approval cannot run, but not of their own, nor of
one that was filed for them. Once a report is sent, nobody gives it to another owner. A report is sent only with its owner's own expenses: whoever
gives a draft to another person gives them its expenses too, and **Pay To** then names that person.

**A one-person organization.** Nobody approves a report they submitted, an
administrator included, so a report needs a second user who can approve it:
your manager, a Finance Manager or an administrator. When your manager is
neither of the other two, a report from the company's amount on also needs one of them. Until
that person has been added, a submitted report waits in **Submitted** and
nobody can decide it: **Recall** it on its page, and submit it again once they have been added.

**The amount from which finance decides** stands on each report you sent, under **Finance Decides From**.
A report with exactly this total goes to finance. It is the amount of the moment you sent the report: when the
company changes it while the report waits, nothing changes for that report. Recalled and
sent again, it takes the new one.

An administrator sets it in the **HR** app, in **HR Settings**. HR can read the amount there and cannot change it. Nobody else sees that entry.
Until then it is 2,000, in whatever currency the company has.

1. Open **HR Settings** and choose **New HR Setting**. Later, open the record that is there and choose **Edit**: there
   is only one, and it cannot be deleted.
2. Enter the amount in **Finance Decides From**. **0** sends every report to finance.
3. Save. Every Finance Manager gets a notice with the old and the new amount.

The approver is written into the report's **Approver**, and the report
appears under **Approvals** on their home page; they can open each expense on
it. For a report of a trip, the approval page says whether the trip is **Over the
Trip Estimate**, this report included. When another report of the trip is sent,
withdrawn or rejected in the meantime, the page marks the amount as **Changed** and shows the
current one. Below the amounts it also says **Trip Cancelled** when that is so, marked **Changed** if that was after the
report was sent: the report can still be approved. A report that goes to the Finance Managers leaves **Approver** blank
and is under the Approvals of each of them.
When an administrator reassigns that step from Approvals, or the approver
hands it on, the person it goes to becomes the **Approver** of the report and
of each expense on it, and can open them whether or not they manage you.
While the report waits, it and its expenses are locked.

**The approver has left?** What already waits for somebody stays with them, also when they can no
longer sign in, until an administrator hands it on: in **Setup**, under **Routing & Approvals** › **Requests**, look for
their name in the column **Waiting On**, open the request and choose **Override Reassign**. The same goes for a
travel request. A new report passes over a manager whose account is switched off and goes to the
Finance Managers. A Finance Manager is still asked, until an administrator takes the position away.

Only the person who spent the money submits the report, or the filer of a worker without an
account; an administrator does not submit it for them. The approver reads the report and its expenses and
cannot change them. Once the report is back in **Draft**, they no longer open
it, until it is sent to them again.

- **Recall** the report while it waits, on its page, or from **Approvals** on your
  home page, in the tab **Submitted by me**: it goes back to
  **Draft** with its expenses, which you can change again. **Submit** sends
  it again.
- **Rejected** sends it back, with what the approver wrote under **Reason for
  Rejection** on the report. **Back to Draft** reopens it, its expenses with it;
  correct them and **Submit** again. The button is at the top of the page, or at
  the bottom on a phone.
- Whoever can open the report, finance included, reads the reason. It is emptied
  when the report is sent again; the old words stay in the history, and the next
  approval page shows them as the earlier value.
- **Status** moves with the buttons and the approval; nobody picks it from a list, an
  administrator included. Once the approval is open, **Recall** is the way back.
- **When an approval was interrupted**, for example because the server stopped as you submitted or
  as somebody approved, it does not finish. Within about ten minutes the report goes back to **Draft**
  by itself, and you get a notice: open it and choose **Submit** again. You can also choose **Back to Draft** yourself,
  once five minutes have passed since the last change. Until then, and while an approval is being
  decided, the report stays as it is.

Only a draft report can be deleted. Its expenses stay, free to be submitted
again. An expense deleted from a draft report leaves the report: restored from
the recycle bin, it is a draft on no report.

An administrator can also delete a report that is waiting for approval or was
rejected, to repair. It goes back to **Draft** before it is deleted, and its
expenses with it, free to be submitted again. Restored from the recycle bin,
it comes back as a **Draft**, with the expenses nobody has put on another
report; its approval does not come back, so **Submit** sends it again. An approved or paid report cannot be deleted, by an administrator
either: it stays on record with its expenses.

The expenses on a report that has been sent are locked for everyone, an
administrator included: nobody changes or deletes one while its report waits for approval, was rejected, is
approved or is paid. To change one, recall the report, or move a rejected
report back to **Draft**. An administrator repairs the whole report, never
one expense on it.

**Receipts are not locked yet.** Whoever uploaded a receipt can still delete
or replace it, also after the report was approved or paid. Finance should keep
a copy of the receipts outside HotHR before filing a report. They will be
locked with the expense once the platform supports it.

## Paying it back

An approved report appears in **Expense Reports**, in the view **Reports to
Pay**, on which the menu opens for an **Expense Accountant**. Once the employee
has been paid back, the accountant opens the report and chooses **Mark as Paid**. In the list it
is there too: right-click the report on a computer, tap the three dots beside it on a phone. The window shows whom to pay (**Pay To**), how much (**To Pay
Back**) and the **Bank Account** of the employee record. **No rows to display** under Bank
Account means that HotHR has no bank account for this person, or no employee record: the
report can still be marked. **Trip Cancelled** is ticked when the traveler cancelled the trip;
the report can be paid all the same, see *Travel requests*. **Paid On** starts as today; change it if the money went out on
another day, and add the payment's reference if there is one. An accountant does this for
their own report too, once somebody else has approved it.

**Several reports at once.** Tick them in **Reports to Pay** (on a phone, choose **Select**
under the three dots at the top of the list first) and choose **Mark as Paid** in the bar.
They all get one date and one reference; **Paid On** left empty is today. The next page says
how many reports there are and lists the first five, then how many more; **Run** marks them, and the answer says the total.
It does not say that a trip was cancelled: on a computer the list has the column **Trip Cancelled**,
on a phone open the report.

- The **Sum** under **To Pay Back** adds up every report in the list, not the ticked ones. To
  see the total of what you are about to mark before you mark it, filter the list down to those
  reports, on a computer, and tick them all. The window does not show the total yet.
- All or none: if one of them was paid in the meantime, none is marked and the message names it.
  When it ends with **Nothing was marked as paid.**, that is so, also if the line above it says
  that some records may already have been changed.

The employee gets a notice with the number of the report, the amount and the date, in their
own language. The notice never holds the bank account. For a worker without an account, the filer gets it.

Only an Expense Accountant has the button, so your company needs somebody in
that position. For a **Finance Manager**, who approves, **Expense Reports** opens on
**My Reports**; they can switch to **Reports to Pay** and mark nothing paid there.
Somebody who holds both positions can do both, also on the same report.

The date can't be in the future. This records the payment; it moves no money and posts
nothing. A paid report can no longer be changed, and its expenses stay
**Approved**.

**A wrong mark.** Only an administrator takes it back, however long ago it was: **Undo Mark as
Paid**, under the three dots on the report's page. The report is **Approved** again and waits in
**Reports to Pay**. **Paid On** and **Payment Reference** are emptied; the history on the tab
**Activity** keeps both, with who took the mark back. The employee gets a notice. A travel request that a payment
closed is **Approved** again, see *Travel requests*.

## Taking a list to Excel

**Finance Managers** and **Expense Accountants** can export **Expenses**, **Expense
Reports** and **Travel Requests** as a file, to check a month in Excel. Do it on a
computer: a phone does not offer the export, and in a narrow window it is under **More actions**.

1. Open the list and **switch to the view with everybody's records** at the top of it: **All
   Expenses**, **All Expense Reports** or **All Travel Requests**. The list may open on another view, such as
   **My Expenses** or **Reports to Pay**, and the file holds what the open view shows.
2. Set the filters, for example the month.
3. Choose **Export as XLSX** for an Excel file, or **Export as CSV**, from the menu **Export** or
   **Import / Export** above the list.

The file holds the whole list with its columns. Ticking rows makes no difference.

Nobody else can export these lists: not employees, not managers, not HR. An
administrator sees **Export** greyed out, with a link to the permission sets. The
simplest way to let somebody export is to give them one of the two positions, and more
comes with it: either one reads everybody's expenses, reports and travel requests and changes the
expense standards. A Finance Manager also approves, and an Expense Accountant also marks reports
paid and reads everybody's bank account. Take care where the file is kept: HotHR does not guard it.

## Expense standards

**Expense Standards**, in the HR app, lists the company's standards for
spending: a **Name**, the **Category** it is about (empty for any category), a
**Limit** and what it is counted **Per** (night, day, item or trip), who and
where it **Applies To**, in words, and **Details**. A standard with no limit
is a rule in words, such as "second-class rail". The standards HotHR comes
with are samples: replace them with your own, or retire them.

- Everyone reads every standard. The **Finance
  Managers** and **Expense Accountants** add, change and delete them, and
  retire one by clearing **Active**; administrators can too.
- **A standard is advice.** HotHR never compares an expense with a standard:
  an expense above one saves and is submitted like any other. An assistant
  reads the standards, compares, and writes what it found in the expense's
  **Review Notes**; the approver decides.

## With an assistant

Where your deployment runs the platform's assistant, or you connect your own
agent over MCP, two skills teach it this module. How to connect one, and what it
answers about amounts, is in [Figures and Asking an AI](./hr_expense_figures.md).

- **Expense Filing**, for you as the person who spent: show it a receipt and
  it records the expense with **Source** Agent, checks for the same receipt
  number or the same date, amount and merchant, gives you a one-time link to
  attach the receipt, reads the standards and writes what it found into the
  expense's **Review Notes**. It can draft a travel request too. You
  submit yourself: it ends by telling you which button to press and where, because HotHR refuses **Submit for Reimbursement**, **Submit for a
  Trip** and the other sending buttons to an assistant that you signed in through the browser.
- **Expense Check**, for the approver and finance: it lists what in a report
  deserves a look (over a standard, a possible duplicate, a missing receipt, a
  trip over its estimate) and changes nothing. It offers a short text you may
  put in your own approval comment, and it never approves, rejects or marks
  paid.

HotHR also refuses approving and **Mark as Paid** to an assistant that you signed in through the browser.

**Before you give a key away:** an assistant that holds your API key acts with all of your rights and in your name. It
can also submit expenses, and approve or mark reports paid where you may. Give a key only to a program that you trust with that. See
[Figures and Asking an AI](./hr_expense_figures.md).
