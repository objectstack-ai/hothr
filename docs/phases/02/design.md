# Phase 2: the employee record

**State: draft, not agreed.** Fable read it three times on 2027-01-01 and named 17 points, then 10, then 4 more; all are worked in below, and the fixes of the last were tried on the prototype. Until the product owner agrees to it, no card of it enters the queue.

Jack decided four points of this design on 2027-01-01, on a decision card, after Fable had analysed them. They are marked **[owner]**. Everything else
is a proposal.

## What it gives people

- **HR** keeps one record of everyone who works for the company, whether or not they have an account.
- **An employee** sees what the company holds on them, and keeps their own address and phone up to date.
- **The expense accountant** finds the bank account to pay to, without seeing anything else that is private.
- **Later modules** (expenses for someone else, leave) get a person to point at who need not have an account.

## The record and the user

A *user* is a login of the platform. An *employee record* is what the company knows about a person who works for it.

| Case | User | Employee record |
| --- | --- | --- |
| Employee with an account | yes | yes, its **Account** names the user |
| Worker without an account | no | yes, **Account** is empty |
| Somebody from outside who signs in (an auditor, a customer) | yes | no |

- A user is named by at most one employee record. A record names at most one user.
- Creating one does not create the other. HR creates records; only a platform administrator creates users.
- **A worker gets an account later:** HR fills **Account** on the existing record. From then on the person reads their own record. The user's manager and department
  replace those that HR had entered, so an administrator sets them on the user first; the help text of **Account** says so.
- **Nobody fills or empties Account with their own user**, HR included: another HR person or an administrator does. Otherwise HR could unlink themselves, change
  their own bank account, and link again. Where one person is the administrator and the only HR, somebody else is given the HR position for that moment.
- **Account is not filled with the user who entered the bank account's number on that record.** Who entered the number now there is kept, hidden, and a later change of the branch by somebody else does not alter it. The bank account is deleted first and entered by
  somebody else afterwards.
- **A filled Account is never replaced in one step**, by anybody: it is emptied first. The platform can hand all the work of a person who left to a successor, and this rule keeps
  the successor from being handed the record, address included.
- When **Account** changes, all three records below move with it at once: the former user reads none of them any more.
- **Somebody leaves:** HR sets the status to *Left* with the last day. The record stays. The account is switched off separately by an administrator; the
  help text of **Status** says so, because HotHR cannot do it.
- **A user is deleted:** the record stays, with **Account** empty (`deleteBehavior: 'set_null'`).

### Manager and department

Approvals go on reading the platform's manager. For the record:

| The person | Where manager and department are set | On the record |
| --- | --- | --- |
| has an account | on the user, by an administrator | a copy the system writes, which nobody can edit |
| has no account | on the record, by HR | the value itself |

**[owner]** The copy is made when **Account** is filled, and again whenever the user's manager or primary business unit changes. A nightly run compares
every active record with its user and repairs a copy that a failed run left behind.

The rule in `AGENTS.md` said *"No second copy that could disagree"*. The pull request of this design changes it to *"No second copy that a person can edit"*.

Why a copy: a formula follows one reference only, and a list cannot show a column of a user. Without a copy, HR could neither read nor filter by the
department of somebody who has an account.

When **Account** is emptied again, the last copied values stay and HR can edit them.

## Objects

Three objects in the base package, `src/base/`. They are three because the platform gives fields to a person, not to a person *on certain rows*: if the
bank account were a field beside the address, an accountant who may read their own address would read everybody's.

### `hr_employee`: Employee

Harmless enough for finance and for the person's manager, except one field that finance does not read.

| Field | Type | Rule |
| --- | --- | --- |
| Employee Number | text, 30 | required, unique |
| Name | text, 200 | required |
| Account | reference to a user | optional, unique |
| Department | business unit | optional; locked while there is an account |
| Manager | reference to a user | optional; locked while there is an account |
| Employment Type | Full-time, Part-time, Temporary, Intern | required, starts as Full-time |
| Job Title | text, 100 | optional |
| Joined On | date | required |
| Status | Active, Left | required, starts as Active |
| Contract Ends On | date | optional. **[owner]** The person, their manager and HR read it, finance does not; a manager decides early whether to renew |
| Last Day | date | required when Left, empty while Active; not before Joined On |

### `hr_employee_private`: Private Details

One per employee, made empty together with the employee record, so that the employee has something to fill in.

| Field | Type | Written by |
| --- | --- | --- |
| Employee | employee | HR; never changed afterwards |
| Document Type | National ID, Passport, Other | HR |
| Document Number | text, 50, **masked** | HR |
| Date of Birth | date | HR |
| Home Address | long text | HR and the employee **[owner]** |
| Personal Phone | phone | HR and the employee **[owner]** |
| Emergency Contact, Emergency Phone | text, phone | HR and the employee **[owner]** |
| Reason for Leaving | long text | HR; the employee does not see it |

### `hr_employee_bank_account`: Bank Account

One per employee: the account that expenses are paid back to.

| Field | Type |
| --- | --- |
| Employee | employee, never changed afterwards |
| Account Holder | text, 200, required |
| Bank and Branch | text, 200, required |
| Account Number | text, 50, required, **masked** |

**[owner]** Only HR writes it, and nobody writes their own, HR included: not creating, changing, deleting or restoring. Restoring counts as creating: only HR does it, and not when the person of the record had entered the number. An
administrator without the HR position may delete a bank account and do nothing else with it. In a company with one HR person, somebody else is given the
HR position for the moment it takes to enter that person's account, and can read everybody's private details during it. An administrator cannot enter it without the position.

**[owner]** A notice goes to the employee, when they have a user, and to every finance manager, whenever a bank account is created or deleted, and whenever its holder, bank or number
changes, in the language of its reader. It names the employee, never the number, and opens the employee's record, which both may read. In a company with no finance manager, only the employee is told.

Whenever **Account** changes, the former and the new user are told, bank account or not, because the new one reads the private details from then on. The finance managers are told too
when the record has a bank account.

**Masked** means: whoever may not read the number in full reads its last four characters, in the change history as well, and cannot filter, sort or group by it.

## States

```
Active ──(HR, with a last day)──▶ Left
  ▲                                │
  └──────(HR: they came back)──────┘
```

Coming back keeps the same record and number; the last day is emptied, and the change history keeps the old one. HR sets Left on the day, not ahead: the person, their manager and finance all read the
status at once. Planning a leaving ahead belongs to phase 4.

## Who may see and do what

A person's rights are those of all the positions they hold together. Everybody also has the rights of *Employee* on their own records.

| | Employee record | Private details | Bank account | Expenses |
| --- | --- | --- | --- | --- |
| **Employee**, own | read | read, without the reason for leaving; number masked; edit address, phone, emergency contact | read, number masked | as today |
| **Manager**, of direct reports **[owner]** | read | nothing | nothing | as today: what was sent to them |
| **HR** (new position `hr_specialist`) | read, create, edit, delete: all | the same: all, in full | the same: all, in full, except writing their own | only their own, like any employee |
| **Finance manager** | read all, without the end of the contract | nothing | nothing | as today |
| **Expense accountant** | read all, without the end of the contract | nothing | read all, in full | as today |
| **System administrator** | read, create, edit, delete: all | the same, but the number is masked and cannot be written | read and delete, number masked | as today |
| **Somebody from outside** | nothing | nothing | nothing | nothing |

- *Nothing* means that the record does not appear in lists, search or totals, and its address answers "not found".
- The platform gives a field to a person, not to a person on certain records. So whoever holds a finance position does not read the end of the contract on their own record or on those of
  their reports either, and asks HR. For them *Contracts Ending* answers "You don't have access".
- Rights add up when one person holds several positions. Somebody who holds HR and also finance manager or expense accountant can change a worker's account and also approve or pay to it. The
  description of the HR position advises against it; a very small company may have no choice.
- There is no company directory **[owner]**. Every member can already read the name, email, manager and department of every *user* on the platform; that is the
  platform's, and this design neither widens nor narrows it.
- A manager sees their direct reports only, not the reports of their reports.
- Who stops holding the HR position reads nothing of other people from that moment, the records they created included.
- HR deletes a record only when it was created by mistake, and never their own. Its private details go with it. A record with a bank account cannot be deleted: the bank account is deleted first, which
  sends the notice.
- HR may delete the private details or the bank account alone, as one does some time after somebody left. They stay in the recycle bin for the platform's retention time. HotHR deletes
  nothing by itself: how long to keep what differs by country, and the manual says so.
- No Excel or CSV export of private details or bank accounts for anybody. This spares an accident and does not stop somebody who may read them from copying them.
  HR may export the employee list.
- A record restored from the recycle bin belongs to whoever **Account** names at that moment, not to whom it named when it was deleted.
- Comments are off on the three objects: a comment of HR on the employee's page would be read by the employee, the manager and finance. The **Activity** tab stays. It says who
  changed which field, to those who may read the field.
- No attachments on the three objects in this phase: an employee may edit their own private details, and whoever may edit a record may also remove its files,
  so an employee could remove the signed contract.

## Screens

Pictures of the code handed over with this design, on the real console, with invented people. They show the arrangement; a label may change.

**[owner]** One app, labelled *HR* (人事), and one menu entry per object; its lists are views, which a person switches at the top of the list ([#35](https://github.com/objectstack-ai/hothr/issues/35) does this for what is there already). The menu has five entries, the same for everybody:

| Group | Entry | Opens on |
| --- | --- | --- |
| Travel and Expenses | Expenses, Expense Reports, Travel Requests, Expense Standards | as #35 says; the app opens on Expenses |
| | Employee Records | HR, finance manager, expense accountant: Active Employees. Everybody else: My Record |

This phase adds *Employee Records*, with the views All Employees, Active Employees, My Team, My Record and Contracts Ending (active employees whose contract ends within 90 days or has ended, soonest first).

- **Bank accounts and private details have no entry.** People reach them as tabs of the employee's page.
- **Approvals have no entry**: the home page has them, for everybody. **The manual has none**: the question mark at the top of every page opens *All documentation*.
- The switcher shows every view to everybody; a view lists only what its reader may see. Its text when empty says why, such as "Nobody reports to you".
- **Colours**: people blue (employee, private details, bank account), finance green, travel requests orange.

**HR: active employees.** The department and manager of 1001 to 1005 are copies, those of 1006 and 1007 were entered by HR.

![HR's list of employees](screens/1-hr-employees.png)

**The views of one entry.**

![The switcher with the views of Employees](screens/8-views-of-employees.png)

**HR: one employee.** The bank account and the private details are tabs of the employee's page.

![The page of an employee as HR sees it](screens/2-hr-employee-page.png)

**An employee: their own record.** The document number shows four characters.

![An employee's own record](screens/3-employee-own-record.png)

**An employee changes their address.** What only HR writes is grey. *Owner* and *Other* are not in the product's form.

![An employee edits their private details](screens/4-employee-edits-address.png)

**The expense accountant: the account to pay to.** The number is in full. The tab Private Details is grey and empty.

![The bank account as the accountant sees it](screens/5-accountant-bank-account.png)

**A manager: My Team.**

![The direct reports of a manager](screens/6-manager-team.png)

**HR: contracts ending.**

![Contracts that end](screens/7-hr-contracts-ending.png)

A tab that its reader may see nothing in says "No related records found", which can be read as "there is none". The console draws that text and the app cannot change it; the
manual explains it, and the wish is filed with the platform ([objectstack#47768](https://github.com/objectstack-ai/objectstack/issues/47768)).

## Worked example

The people of the pictures. Omar is the finance manager, Ruth the expense accountant, Dana is HR, Mark leads the workshop. Today is 2027-01-15.

| No. | Name | Account | Department | Manager | Status | Private details | Contract ends | Bank account |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1001 | Omar | yes | Office | none | Active | empty | | none |
| 1002 | Dana | yes | Office | Omar | Active | empty | | none |
| 1003 | Mark | yes | Workshop | Omar | Active | empty | | none |
| 1004 | Li | yes | Sales | Mark | Active | filled | 2027-02-12 | …4567 |
| 1005 | Ruth | yes | Office | Omar | Active | empty | | none |
| 1006 | Sam | no | Workshop | Mark | Active | filled | 2027-06-30 | …4567 |
| 1007 | Ana | no | Workshop | Mark | Active | filled | 2027-03-31 | …4567 |
| 1008 | Tom | no | Workshop | Mark | Left 2026-10-31 | empty | | none |

**How many rows each person reads:**

| | Employees | Private details | Bank accounts |
| --- | --- | --- | --- |
| Dana (HR) | 8 | 8, in full | 3, in full |
| Omar (finance manager) | 8 | 1, his own | 0 |
| Ruth (expense accountant) | 8 | 1, her own | 3, in full |
| Mark (manager) | 5: himself, Li, Sam, Ana, Tom | 1, his own | 0 |
| Li | 1 | 1, masked | 1, masked |
| Administrator | 8 | 8, masked | 3, masked |

**Lists and totals:** Active Employees 7. By department: Office 3, Workshop 3, Sales 1. My Team for Mark: 3 (Li, Sam, Ana). Contracts Ending for Dana and for Mark: 2, Li then Ana; Sam's
ends after 166 days. Ana is set to Left: 1, Li.

**What happens, step by step:**

1. An administrator makes Omar Li's manager. Li's record shows Omar without anybody touching it. Mark now reads 4 employees, Omar still 8.
2. Dana tries to change Li's manager on the record: refused. She changes Sam's: saved.
3. Sam gets a user whose manager is Omar. Dana fills **Account** with it. Sam and Omar each get a notice, because Sam's record has a bank account. Sam signs in and reads 1, 1 and 1. The record shows Omar, and the department of the user, which
   is empty if the administrator set none.
4. Dana fills **Account** of Ana's record with Li's user: refused, because Li's record names it. She replaces Sam's user on Sam's record by another one: refused, she must empty it first.
5. Dana changes Li's account number. Li and Omar each get one notice. Ruth gets none and reads the new number.
6. Dana enters her own bank account: refused. She empties **Account** of her own record: refused.
7. Li changes the home address: saved. Li changes the document number, the contract end or the bank: refused. Ruth opens Li's record: it shows no contract end.
8. Dana no longer holds the HR position. She reads 1 employee record and 1 private details, her own.

## Numbers people ask for

One governed dataset on `hr_employee`, used by reports and by the assistant alike, with names in English and Chinese: **headcount** (active employees), by department and by
employment type. It counts what the person who asks may read: 7 for HR, 4 for Mark (himself and three reports), 1 for Li. So its title ends with "that you can see".

An assistant connected to HotHR reads what its user reads. Used by HR, it reads document and account numbers in full and passes them to whatever AI service HR connected. The manual says so.

## What is left out

Payroll data, tax and insurance numbers; gender, nationality, marital status; more than one bank account; a company directory; an organisation chart; contracts and other files; reminders
by mail before a contract ends; a second person approving a change of bank account; employees asking HR for a change inside the app; checklists for joining and leaving (phase 4);
creating or switching off users; deleting data after a time.

## What was tried on the platform

On 2027-01-01, with a throwaway prototype in the shipped app on 19.1.0, as each person, through REST on SQLite; the screens in the console, where Li also changed the address and saved.

| Claim | Result |
| --- | --- |
| The table of rights, each position, and employee together with each finance position | holds |
| A record that HR creates for somebody without an account belongs to HR, by the platform's default | true, so HR would still read it after leaving the position. A hook sets the owner to **Account**, empty included; then a former HR person reads nothing |
| Masked numbers in reads, history, filters, sorting, group by, recycle bin | holds, for the administrator as well |
| Somebody without access finds a private record through search, comments or group by | no |
| Linking or unlinking oneself; replacing a filled Account; filling it with the user who entered the bank account; restoring one's own bank account, also through an administrator; an administrator creating or changing one; moving a bank account to another employee; HR deleting their own bank account | refused by hooks |
| The platform's hand-over of a former employee's work | reports the employee record as failed each time and leaves it alone. The manual tells the administrator that this one line is right |
| Restore after **Account** changed | the platform keeps the old owner; an `afterRestore` hook corrects it |
| A deleted user | **Account** and the copies are emptied, the record stays |
| A change of the user's manager or business unit starts a flow that updates the record | yes |
| A failed flow run is tried again | no, hence the nightly run |
| A change of bank account notifies the employee and the finance managers | yes, on create, change and delete |
| A change of **Account** notifies the former and the new user, and finance when there is a bank account | yes |
| Deleting an employee who has a bank account | refused by the platform (`deleteBehavior: 'restrict'`) |
| Finance asks for the end of a contract: on a record, by a filter, in the change history | the field is absent, the filter is refused (403), the history does not show it |
| A formula follows two references | refused at `validate` |

**Not tried:** PostgreSQL, import from Excel, a phone, the nightly run, the dataset, MCP. Each is in *Done when* below.

## Cards

Cut when the product owner has agreed. They come after [#35](https://github.com/objectstack-ai/hothr/issues/35), which makes the one app. Most of the code of 2.1 and 2.2 is written and tested on SQLite, on the branch of [#40](https://github.com/objectstack-ai/hothr/pull/40); its description lists what is missing. The cards complete it, they do not start again. **One after the other**: all change `src/base/index.ts` and `src/base/translations/*`.

| | Card | Done when, besides the rows of the worked example it covers |
| --- | --- | --- |
| 2.1 | The employee record: the HR position and all rights on the record, the rules on **Account**, manager and department copied when it is filled or the user changes, the entry *Employee Records* and its views. Uses the PostgreSQL test kit of #2, or brings it when this card is first | as each position, *Employee Records* opens on the view that *Screens* names; Contracts Ending lists Li, then Ana, and Ana no longer once she has left; steps 1, 2, 4 and 8 pass as far as the employee record goes, and the second half of step 6; the hand-over leaves the record alone; a deleted user empties it; two people who fill the same user on two records at the same moment: one is refused, on PostgreSQL |
| 2.2 | Private details and bank account: masks, self-service, restore, and the notices; the empty private details made with each employee, and for the employees that are already there | steps 3, 5, 6, 7 and 8 pass in full; HR enters their own bank account on a record without **Account**: nobody can fill it with their user, also after somebody else changed the branch; an administrator can only delete a bank account, and cannot restore one; a record with a bank account cannot be deleted; **Account** of a record without a bank account changes, and both users are told; a test expects that the employee may edit exactly four fields of the private details and that exactly one is hidden, so that a field added later fails it; restore after **Account** changed |
| 2.3 | The nightly run; headcount dataset; import of employees from Excel; the manual in English and Chinese | the nightly run repairs a copy that was made wrong on purpose; headcount answers 7, 4 and 1; an import of 20 rows with one wrong number reports that row; the same questions over MCP answer what the person may read |
| 2.4 | Acceptance, by a session that built none of it | as `AGENTS.md` says: PostgreSQL, every position, computer and phone |
