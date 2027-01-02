---
title: Leave — Who Reads What
description: Who reads a leave, its type and note, a medical paper and a balance, and what changes with another manager.
order: 4
sources:
  - object:hr_leave_request
  - object:hr_leave_balance
  - object:hr_leave_document
---

# Leave — Who Reads What

For everyone.

| | Leave: days, type, note, status | Medical notes and other papers | Balance |
| --- | --- | --- | --- |
| **You**, your own | yes, drafts too | yes | yes |
| **Your manager** | once it was sent | **no** | no |
| **A substitute** your manager named for the time away | only while it waits for them | **no** | no |
| **Somebody it was handed to** by an administrator or the manager | from then on | **no** | no |
| **HR** | everybody's | **everybody's** | everybody's |
| **Administrator** | everybody's | **everybody's** | everybody's |
| **Finance** | no, only as the manager of their own people | **no** | no |
| Your colleagues | no | **no** | no |

- **The type says what kind of leave it is**, so your manager sees that it is sick leave. They don't see the paper, its name or its file, not by a link or by searching either.
- **Your manager reads the Note** of the request. What only HR should know belongs into a paper.
- **A manager reads the leave of the people who report to them directly**, and not of those who report to these.
- **Share** is offered on these records and opens them for nobody: who reads a record follows from this table alone.
- **A worker without an account** reads nothing in HotHR. Ask HR. Whoever files their expenses doesn't see their leave either.

## Another manager, another account

- **You get another manager:** the new one reads your leave that is not over yet, whoever approved it. Leave that was over by then stays with the former one, and so does
  what they decided. They read nothing new.
- **You get an account:** the leave, papers and balances that HR entered for you become yours to read.

Each night HotHR compares everybody's leave with the employee records, and corrects what does not fit.

## What an AI assistant reads

- **Signed in through the browser**, an assistant reads no leave, no paper and no balance, whoever you are.
- **With your API key**, it reads what you may read, and **passes it to the AI service behind it**. For a manager that is the type of leave of their people.
  For HR it is everybody's leave, with the notes and the records of medical papers. Give it a key only if your company allows that service to hold such data.

## Keeping and deleting

HotHR deletes no leave and no paper by itself. HR can remove a paper once it is no longer needed. How long you may or have to keep medical papers differs by country: ask your legal adviser.
