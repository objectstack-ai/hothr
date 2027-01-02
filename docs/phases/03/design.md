# Phase 3: expenses filed for a worker without an account

**State: agreed.** Jack agreed to both designs on 2027-01-01, 12:44 UTC, asked with a one-page summary of each: 「同意」. Fable read it on that day and named 13 points, then 5 more; all are worked in, one of them as a thing left out. The fixes of the last were not read again. It builds on [phase 2](../02/design.md), which comes first.

On 2027-01-01 Jack decided the frame, on a decision card, after Fable had analysed it: filing for somebody else is only for a worker without an account; one person whom HR names does it;
the worker is paid. Those points are marked **[owner]**. Everything else is our proposal, which he agreed to as a whole.

## What it gives people

- **A worker without an account** is paid back what they spent, without learning a program.
- **The person who files for them** enters the worker's receipts beside their own, and sends both in one go.
- **The approver** sees at once whose money it was and who filed it.
- **The expense accountant** pays the worker, and finds the worker's bank account from the report.

## Who files

The employee record gets one field, **Filer**: a user.

- **[owner]** HR fills it, and only for a record without **Account**. One worker has one filer; one filer may have many workers.
- A filer has an employee record of their own, so nobody from outside is one.
- **Who holds the HR position files for nobody**, and sends nothing for a worker either. HR enters the worker, the worker's manager and the bank account; with the filing as well, one person could invent a worker and be paid.
- **[owner]** From then on the filer reads the worker's employee record: everything of phase 2's basic record, such as number, department, manager, job title, status and the end of the contract, unless the filer holds a finance position. That adds a reader to what phase 2 says about the end of a contract; Jack was told so and agreed. Not the private details and not the bank account.
- When **Account** is filled, the field is emptied: the person files their own expenses from then on.

**The filer is the one who is named now.** That is checked when an expense is entered or changed, and each time a report is sent. So after the filer changed, or the worker got an account:

| What the former filer has | What happens |
| --- | --- |
| a report waiting for approval, approved or paid | it goes on as it is, and the worker is paid |
| a draft, a recalled or a rejected report | it can no longer be sent or changed, only deleted: by the former filer, or by an administrator when that person has left. Then the new filer, or the worker, enters the expenses |

Handing drafts over would need a second way to change whose an expense is. It happens rarely and concerns a few expenses.

## Objects

No new object: four fields and one label.

| Object | Field | Rule |
| --- | --- | --- |
| Employee | **Filer**: user | above; shown only while **Account** is empty. In the base package: leave (phase 4) will need the same person |
| Expense | **For**: employee | set when the expense is entered, never changed; shown only when filled |
| Expense Report | **For**: employee | written by *Submit for Reimbursement* alone; shown only when filled |
| Expense Report | **Pay To**: text | the worker's name, or the name of who submits it; copied by *Submit for Reimbursement* and not changed by a later rename. Reports sent before the upgrade get it from who submitted them |
| Expense | *Spent By* is renamed **Recorded By** | it holds the filer. An empty **For** means that they spent it themselves |

- A report also keeps the worker's user, hidden, for the approval below. It is empty as long as the worker has none.
- The name in **For** is shown to everybody who may read the expense or the report, also to an approver who may not open the employee record. Nothing but the name.
- Expenses can still be entered after the worker left. The approver judges the date, as for everybody.
- **Paid By: Employee** means the worker here. When the filer advanced the money out of their own pocket, it is the filer's own expense: they enter it without **For** and are paid themselves.
- An employee record with expenses cannot be deleted.

## Filing

The filer opens **Employee Records**, which opens on their own record, switches to the view **Workers I File For**, then opens the worker, then **New** on the tab *Filed Expenses*. **For** is filled in already. The button is offered to the filer only. No menu entry is added. Everybody has the view, as they have *My Team*; for most it is empty and its text says why. Somebody who files for
nobody meets **For** in no form; the two lists *My Expenses* and *My Reports* get the column.

*Submit for Reimbursement* makes **one report per person**: of four selected expenses, two of Sam, one of Ana and one's own, it makes three reports. The title begins with the worker's name: *"Sam Rivers,
2027-01-12 – 2027-01-13"*. One expense that cannot be sent refuses the whole selection, as today.

*Submit for a Trip* refuses a selection with an expense of a worker: a travel request is the traveller's own.

## Who approves

**[owner]** Neither the filer nor the worker.

| The worker's manager | First step |
| --- | --- |
| is somebody else than the filer | the worker's manager |
| is the filer | the filer's own manager, from their user |
| is empty or switched off, or the filer has no manager either | the finance managers; when there is none besides the two, an administrator |

- The worker's manager is the one on the employee record. For somebody without an account that is the value itself and no copy. The pull request of this design adds this to the rule in `AGENTS.md`: for a worker without an account, the manager on the record decides.
- From 2,000 a finance manager decides as well, as today. *One decision per person* ([#23](https://github.com/objectstack-ai/hothr/issues/23)) applies here too.
- **The worker gets an account while the report waits.** Each finance step leaves the worker out when it opens. If the worker comes to approve all the same, at either step, that approval does not count: the finance managers are asked again, without the worker.
- **A manager whose account is switched off** is passed over on everybody's reports and travel requests, not only on a worker's. Today these wait for that person until an administrator hands it over.
- When nobody is left, as in a company whose only administrator is the filer and that has no finance manager, the report waits. An administrator gives somebody the finance manager position, and the filer recalls the report and sends it again.
- The person who may approve reads the report and its expenses, as today. A rejected report goes back to the filer.

An approver who is not the worker's manager may not know the worker. They know the filer, whose manager they are.

## Who may see and do what

| | The worker's expenses and reports | The worker's employee record |
| --- | --- | --- |
| **Filer** | enters, changes, deletes and sends them while they are a draft; reads them for good, as they are their own records | reads the basic record while they are the filer |
| **Worker** | nothing: no account. Also later, with an account, they do not see what was filed for them | |
| **Worker's manager** | reads what was sent to them | as in phase 2 |
| **HR** | nothing, unless they are the approver | all |
| **Finance manager, expense accountant** | read all | as in phase 2 |
| **Expense accountant** | marks as paid | finds the bank account on the record |

**HR now chooses an approver.** Until this phase, only an administrator decided who approves whose expenses. For a worker without an account, HR enters the manager, and so the approver. What stays possible: HR enters an invented
worker with a real bank account, in league with the filer or with the manager. As long as nobody gets the HR position for a day and files afterwards, two people are needed for it. Every new bank account is told to the finance managers, which is the check
on both. The manual says so, and that the finance manager looks at the list of employees now and then.

## Screens

Pictures of a throwaway prototype on the real console, with invented people. The app and its menu are those of [#35](https://github.com/objectstack-ai/hothr/issues/35); the pictures still show its former label, HotHR, where it now says HR.

**A new expense, opened from Sam's page.**

![The form with the worker filled in](screens/1-new-expense.png)

**Mark's expenses, his own and Sam's, sent together.**

![My Expenses with the column For](screens/2-my-expenses.png)

**Omar decides Sam's report.** Sam's manager is Mark, who filed it, so it went to Mark's manager.

![The report as its approver sees it](screens/3-approver-report.png)

**Ruth: whom to pay.** **Pay To** names the person. She opens the report, then the worker in **For**, and finds the bank account on the record.

![Reports to pay](screens/4-reports-to-pay.png)

## Worked example

The people of phase 2. Sam and Ana have no account; the manager of both is Mark. Mark's manager is Omar, the finance manager. Ruth is the expense accountant. Dana (HR) names Mark for Sam and Li for Ana.

| Expense | Recorded by | For | Date | Amount |
| --- | --- | --- | --- | --- |
| Train to the supplier | Mark | | 2027-01-11 | 64.00 |
| Work gloves | Mark | Sam | 2027-01-12 | 18.50 |
| Bus to the site | Mark | Sam | 2027-01-13 | 42.00 |
| Hotel, three weeks at the site | Li | Ana | 2027-01-08 | 2,300.00 |

1. Mark selects his three expenses and submits once. Two reports: **64.00** for himself and **60.50** for Sam. Both go to Omar: the first because Omar is his manager, the second because he filed it himself as Sam's manager.
2. Li submits Ana's hotel: **2,300.00**. It goes to Mark, Ana's manager, then to Omar, because it is 2,000 or more.
3. Reports to Pay for Ruth, once all are approved: 3 reports, **2,424.50**: 64.00 to Mark, 60.50 to Sam, 2,300.00 to Ana. Nothing to Li.
4. Mark tries to approve Sam's report: refused. Mark tries to enter an expense for Ana: refused, Li is the one. Somebody names Dana for Tom: refused, she holds the HR position.
5. Mark has a draft for Sam of 12.00 and a report of 30.00 waiting. Sam gets an account. The report goes on. The draft can no longer be sent; Mark deletes it and Sam enters it. Mark no longer sees Sam under *Workers I File For*.
6. Dana names Ruth for Ana instead of Li. Li still reads the report of 2,300.00, and can neither enter another one nor open Ana's record.
7. Mark's account is switched off. A new report of Ruth for Ana goes to the finance managers at once.

## What is left out

Filing for somebody who has an account (an assistant for a director, for example); several filers for one worker; travel requests for a worker; paying the filer for a worker's expense; the worker's signature or confirmation; a
notice to the worker, who has no address in the system; cash paid on the spot; handing drafts to another filer. Nor does a worker who gets
an account later see what was filed for them before; they ask the filer or finance.

## What was tried on the platform

On 2027-01-01, with a throwaway prototype in the shipped app on 19.1.0, on top of the one of phase 2, through REST on SQLite, and steps 1 to 3 in the console.

| Claim | Result |
| --- | --- |
| The filer alone enters for the worker; **For** cannot be changed or emptied afterwards | holds |
| One submit of four expenses for three workers and oneself makes four reports, each with its approver | holds: another manager, the filer's manager, the finance managers, one's own manager |
| The filer approves | refused |
| The approver who may not open the employee record reads the name in **For** | yes (`referenceNameVisible`), and the record itself answers "not found" |
| A worker with an account since then, and a finance manager by position, is left out of the finance step | holds |
| The worker approves the first step (handed over) or the finance step (already open when the account came) | does not count; the finance managers are asked again, without the worker |
| A filer who holds the HR position, or has no employee record; a filer on a record with **Account** | refused |
| A manager whose account is switched off, on a worker's and on one's own report | the finance managers are asked |
| After the filer changed or the worker got an account, a draft is not sent and nothing new is entered; the former filer deletes drafts, recalled and rejected reports | holds |
| Deleting a worker who has expenses | refused by the platform |
| **New** on the worker's page fills in **For**, and is not offered to somebody who is not the filer | yes |
| The tests of `main` at `e5428ce` for who approves, the refusals of a submit, handing an approval over and restore | 33 of 33 pass with the changed approval |

**Not tried:** PostgreSQL, a phone, the import of expenses for workers, the assistant's filing skill, *Submit for a Trip* with a worker's expense, an administrator deciding in the end. Each is in *Done when* below.

## Cards

After phase 2 and after #2, #16, #23 and #35 are merged: they change the same files, and 3.2 builds on the approval as #23 leaves it.

| | Card | Done when, besides the steps of the worked example it covers |
| --- | --- | --- |
| 3.1 | Who files: the field on the employee record, its rules, *Workers I File For*, the filer's reading of the record. Shared: `src/base/` | steps 4 (Dana) and 6 (Ana's record) pass; a filled **Account** empties it, and it is refused on a record with one; the filer reads neither private details nor bank account; a former filer reads nothing of the worker |
| 3.2 | Filing and approving: **For** on both objects, one report per person, the approval, the lists, the label *Recorded By*, the filing skill. Shared: `src/expense/actions`, `flows`, `objects`, `views`, `skills`, `translations` | steps 1 to 7 pass; *Done when* of #23 still holds, where "no Finance Manager besides the owner" now reads "besides the owner and the worker"; each row of *Who approves*, an administrator included, never the filer or the worker; taking out either of the two makes a test fail; the worker's approval does not count, at either step; one's own report and one's own travel request pass over a manager who is switched off; a filer who got the HR position after the draft was written cannot send it; the former filer deletes a recalled and a rejected report; *Submit for a Trip* refuses; an import with **For** follows the same rules; the assistant, asked to file "for Sam", names Sam before it sends, tried with Haiku |
| 3.3 | The manual in English and Chinese, for the filer, HR and the accountant | the sentences on fraud and on advanced money are in it |
| 3.4 | Acceptance, by a session that built none of it | as `AGENTS.md` says: PostgreSQL, every position, computer and phone |

3.2 is one card because an expense for a worker that goes to the wrong approver is worse than none.
