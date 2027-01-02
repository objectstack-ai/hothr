---
title: Expenses — Figures and Asking an AI
description: What each expense figure counts and by which date, whose records it holds, and how to connect an AI assistant that answers with them.
order: 3
# sources: the objects this doc documents. Build ignores unknown frontmatter keys.
sources:
  - object:hr_expense
  - object:hr_expense_report
---

# Expenses — Figures and Asking an AI

For everyone who asks how much was spent, what is still owed, or what was paid
back. HotHR defines ten figures, each in one way, so two people who may see the
same records get the same number. You ask for them in an **AI assistant** that
is connected to HotHR. No page of HotHR shows them yet.

## What each figure counts

Amounts are in your organization's currency. An answer may leave the currency
out, or the assistant may guess it.

### What was spent

These add up **expenses**, by the day the money was spent, whoever paid.

| Figure | Counts |
| --- | --- |
| **Total Expenses** | Approved expenses. Drafts, expenses waiting for approval and rejected ones are not in it. |
| **Travel Expenses** | Approved expenses of the categories Transport and Lodging. Meals on a trip are not in it, because a report need not name the trip it belongs to. |
| **Expenses Waiting for Approval** | The expenses on submitted reports that are not decided yet. |

You can ask for them by department, person, whom they were filed for, category,
who paid, and day, month or year.

### What employees paid themselves and get back

These add up **expense reports**. An amount is the report's **To Pay Back**:
what the company paid itself is never in it.

| Figure | Counts | By which date |
| --- | --- | --- |
| **Reimbursement Amount** | Approved reports, paid back or not. | The day of the last approval |
| **Amount Owed to Employees** | Approved reports that are not marked paid. | None: what is owed now |
| **Amount Paid Back** | Reports that an expense accountant marked paid. | **Paid On**, which the accountant entered |
| **Reports to Pay** | The number of approved reports that are not marked paid. One on which the company paid everything is in it too. | None: as of now |
| **Reports Waiting for Approval** | The number of submitted reports that are not decided yet. | None: as of now |
| **My Reimbursements** | The Reimbursement Amount of your own reports, and of nobody else's. | The day of the last approval |
| **Amount Owed to Me** | The Amount Owed to Employees of your own reports, and of nobody else's. | None: what is owed now |

You can ask for them by department, person, whom they were filed for, and the
dates of submission, approval and payment.

### Why two figures differ

- **Total Expenses and Reimbursement Amount.** The first has what the company
  paid in it, and goes by the day the money was spent. The second has only what
  employees paid, and goes by the day of approval.
- **A month that is over can still grow** in Total Expenses: an expense of
  November that is approved in December counts in November. In Reimbursement
  Amount it counts in December.
- **Over all time**, Reimbursement Amount is Amount Owed to Employees plus
  Amount Paid Back. Within one month it is not, because each goes by its own
  date.

### Months and time zones

The months of approval and submission go by your organization's time zone: an
administrator sets it in **Setup**, under **Company Settings** → **Language &
Region**, as **Default timezone**. It is UTC until somebody changes it. In China
(UTC+8), a report approved before 08:00 on the 1st then counts in the month
before. An assistant can also ask with another time zone. The dates of an
expense and of a payment are not affected.

### Departments

The department is the one the person belongs to **today**. Somebody who moved
takes their earlier expenses along, so the past months of both departments
change. The departments below a department are not added to it. People in no
department are shown as **No department**.

### Expenses filed for a worker

Somebody may file expenses for a worker without an account. In the figures, **Person** and
**Department** are then those of whoever recorded the expense, not of the worker. Split by
**Filed For** to see whose money it was; what people recorded for themselves is
shown as **Own expenses**.

For example, Li in the Office files 500.00 for Ana, who works in the Workshop, and 80.00 for an expense of their own:

| Split | Total Expenses |
| --- | --- |
| By department | Office 580.00. The Workshop has nothing of it. |
| By department and Filed For | Office, Own expenses 80.00; Office, Ana 500.00 |

So the total of a department holds what its people filed for workers of other departments,
and not what others filed for its own workers.

An approver who may not open the worker's employee record sees a code in place of the name.
The name is on the expense and on its report.

An assistant that you signed in through the browser refuses a split by **Filed For** as soon as an expense
of a worker is in it, because it reaches no employee record. One with an API key answers it.

## Whose records a figure holds

A figure is added up from the records that you may open, and from no others.

| You are | A figure holds |
| --- | --- |
| a **Finance Manager**, an **Expense Accountant** or an administrator | the whole company |
| somebody who approves | your own, and the reports that name you as their **Approver** |
| anybody else | your own |

**An approver does not see the total of their department.** A report that
somebody else decided is not in it, such as one from before you became the
manager, one that an administrator handed to another person, or one of a
colleague who reports to somebody else. The answer says that it holds only
records visible to you; it can't say what is missing. Ask finance for the total of a department.

To ask about your own money when you also approve, ask for **My
Reimbursements** or **Amount Owed to Me**. Reimbursement Amount and Amount Owed to
Employees hold the reports of the people you approve as well.

## Connecting an AI assistant

Open the account menu (your name at the foot of the sidebar; on a phone, your
picture at the top right) and choose **Connect an AI Assistant**. Pick the
assistant you use, and follow the steps: the page shows the address to copy and
where to enter it. At the first use the assistant opens HotHR in the browser,
where you sign in, read what it may do, and choose **Authorize**.

An assistant that runs on the internet, such as claude.ai, reaches HotHR only at
a public `https://` address. One that runs on your own computer also reaches a
server in your company's network.

Without `https://`, the sign-in in the browser works at `localhost` and at the IP
address of a server in your own network, such as `http://192.168.1.20:8080`. At a
name, such as `http://hr.example.internal`, only a key works. Either way,
nothing is encrypted on the network then, the key included.

For a script, or an assistant that can't open a browser, choose **New API key** on
the same page. The key is shown once.

**An assistant acts as you**, and never has more rights than you. How you connected it decides what
it reaches:

| | Signed in through the browser | With an API key |
| --- | --- | --- |
| Expenses, expense reports, travel requests and the figures above | what you may see | what you may see |
| Employee records, private details, bank accounts, and how many people work here | nothing, whoever you are | what you may see |
| Recording an expense, drafting a travel request | yes | yes |
| Submitting, and cancelling or closing a trip | no: you press the button in HotHR, such as **Submit for Reimbursement** or **Submit** | it can |
| Approving, and marking a report paid | no | it can, where you may |

**A key has all of your rights, also the right to change things**: whoever
holds it, an assistant too, acts with your rights and in your name. Give a key only to a program that you trust with that, keep
it like a password, and **Revoke** it on the same page once you don't need it. The
same list takes back the access of an assistant.

## Asking

Ask in your own words, in English or Chinese:

- "How much do we still owe employees for expenses?"
- "Reimbursement amount by department in December 2026"
- "What does the company owe me?"

The answer names the figure it used. An answer that says it is not from a
defined metric was added up by the assistant itself, such as for rejected
expenses, which no figure counts.

- **Ask for one department or person by the split**: "by department", and read
  the row. Asked for a single one by its name, an assistant may answer 0
  although there is something.
- **HotHR has no budget and no pay.** An assistant that gives a number for them
  did not get it from HotHR.

### Language

An assistant that does not say which language it wants gets the names of the
figures in English. Add `?locale=` and the language to the address, for example
`https://hr.example.com/api/v1/mcp?locale=zh-CN`: the names of the figures and the line that
names the source are then in that language. It does not translate the values in a
split: the categories, who paid, **No department** and **Own expenses** stay in English.
