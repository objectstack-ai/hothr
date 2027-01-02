# Phase 6: joining and leaving

**State: agreed on 2027-01-02.** It is release 0.3 and builds on [phase 2](../02/design.md) and [phase 3](../03/design.md). Nothing in it needs [leave](../04/design.md) to be there.

Jack agreed to the scope on 2027-01-01 at 15:40 UTC, on a decision card: templates, a list per person, a planned last day, finance checks what is unpaid, and a notice before a contract ends. What he chose there is marked **[scope]**. On 2027-01-02, at 00:21 and
00:35 UTC, he added the end of a probation, who still reports to somebody who leaves, leave after the last day, and a notice when data is to be deleted: 「都同意」 and 「都加」. Marked **[comparison]**. Everything else was our proposal. He agreed to it on 2027-01-02, at 03:36 UTC, on a decision card with a summary in Chinese, by choosing 「同意，请假代码做完就做」: its code begins when that of leave is done. Fable read it on 2027-01-02 and named 27 points, then 9 more on the changes; they are worked in, and it read the last changes again.

## What it gives people

- **HR** forgets nothing when somebody joins or leaves, and sees at a glance what is still open.
- **A manager, finance, whoever looks after the computers** gets the few things they have to do, with a day, and a notice.
- **HR and the manager** hear of the end of a contract or a probation while there is still time to decide.
- **HR** enters a last day weeks ahead, and nobody but HR and the administrators sees it before HR says so.
- **The company** is reminded to delete the data of people who left.

It has two parts. The **dates** are in the base package, and always there. The **checklists** are a module, `src/checklist/`, that a customer can switch off. It depends on the base package alone.

**HR**, as a reader of a notice, is whoever holds the HR position, or its permission set, at that moment. Phase 2 advises giving the position for a short time; once it has ended, no notice goes there. The same holds for **the administrators**: whoever has the rights of one at that moment.

# The dates

## New on the employee record

| Field | Rule | Who reads it |
| --- | --- | --- |
| Probation Ends On **[comparison]** | date, optional, not before Joined On | as the end of the contract: the person, their manager, their filer, HR, administrators; not who holds a finance position |
| Planned Last Day **[scope]** | date, optional, not before Joined On; only while Active. One that is over already is accepted: the next run sets *Left* | **HR and administrators only** |
| Keep Data Until **[comparison]** | date; only when Left; filled by the system, changed by HR | HR and administrators |
| Data Reviewed On | date; only when Left; HR enters it | HR and administrators |

**Why nobody else reads the planned last day.** It may be entered before the person has been told. The platform gives a field to a person and not to a person on certain records, so "the manager may read it" would mean "everybody may". Whoever has to know learns it when HR presses *Start*
on the checklist. HR people and administrators read each other's and their own: the planned leaving of one of them is not entered before they know of it. The manual says so.

**Nor does anything else give it away.** *Updated At* and *Updated By* of an employee record are for HR and administrators only from now on: otherwise the person, the manager and finance would see that HR has just changed something that they cannot find. Who may not read one of the three HR fields may not write it either, and the
rule of the record refuses it, as for the reason for leaving.

## Leaving

```
Active ──HR enters Planned Last Day──▶ Active, leaving ──once that day is over──▶ Left
                                           │
                                           └──HR empties it: they stay──▶ Active
```

- **Once the planned last day is over, the system sets the status to *Left***, in the first nightly run in which the company's date is a later one. It takes the date over as *Last Day*, and tells HR. Everybody who reads the record sees *Left* only then. **This changes phase 2**, where HR does it on the day; who forgets it leaves a wrong headcount. HR can still do it by hand, also without a planned day.
- **The account is not switched off by that.** HotHR cannot do it. It is a task of the checklist, for an administrator.
- Back to *Active* empties *Keep Data Until* and *Data Reviewed On*, as it empties *Last Day* today. Private details that had been deleted are made again, empty.

**Who depends on them. [comparison]** A notice names the active people who report to this person, and the workers they file expenses for. Without any, there is none. HR gets it when the planned last day is entered or changed, **the administrators seven days before that day**, or at the next nightly run when it is closer: they
can look the date up, and need not be told before the person is. When HR sets *Left* without a planned day, both get it then. Only an administrator can change the manager of a user, and a leaving is not refused because of it. Once the account is switched off, requests pass over that manager ([phase 3](../03/design.md#who-approves)).

**Leave after the last day. [comparison]** A task of the sample checklist names it, as agreed: HR cancels or shortens it. HotHR does not look for it by itself. Cancelling tells the person and the manager ([phase 4](../04/design.md)), so it is done after *Start*; the explanation of the task says so.

## Notices before a date

| What ends | First notice | Second | To |
| --- | --- | --- | --- |
| Contract **[scope]** | 60 days before; the company sets it, 8 to 90 | 7 days before | HR and the manager |
| Probation **[comparison]** | 30 days before; the company sets it, 8 to 90 | 7 days before | HR and the manager |

- Each is sent once for a date. Another date starts again. A date entered late is told in the next nightly run.
- No notice when a planned last day is entered that is not after the date: it is decided. When the planned day is later than the end of the contract, the notices go on, because somebody would work without a contract.
- A manager who holds a finance position may not read these dates and is not told; HR is. A manager whose account is switched off is not told either.
- 0 switches the first notice off and leaves the second.

## Data of people who left

- The company sets how many months to keep it after the last day. **Empty at first**: the app does not know the law of the country, and the manual says to ask for it and then to set this.
- *Keep Data Until* is filled when somebody becomes *Left*: the last day plus the months, and the last day of a shorter month. HR may change it for one person, for a dispute or for somebody in another country. Emptied, it is filled again by the nightly run with the present number, as it is for
  everybody who had left before the number was set. Changing the number changes no date that is there.
- Once that day is over, HR gets a notice, and again about every three months until it is reviewed. The view **Data to Review** lists everybody whose day is over and who has no *Data Reviewed On*.
- **Nothing is deleted by itself.** HR deletes the private details, the bank account, the checklists and, with the leave module, the leave documents, then enters *Data Reviewed On*. The employee record stays when it has expenses or leave, because they name it; so do these, with the type of a leave and its note. Phase 4 lets nobody delete a leave that was sent, and this phase does not change that.
- **What a deletion does not reach**, which the manual says: the recycle bin (30 days), the recent activity (14 days) and the platform's audit log, where an administrator still reads old values of an address, and backups. The audit log is moved to an archive after 90 days when the server has one, and is otherwise **kept without end**; `docker-compose.yml` sets up none.

One date per person, and not one per kind of data. Countries set different times for different papers, such as years for pay records and months for the rest. Those papers are not in HotHR. HR can delete the bank account earlier, and the sample checklist has a task for it.

## HR Settings

Three numbers, changed by HR or an administrator: *Days Before a Contract Ends* (60), *Days Before a Probation Ends* (30), *Keep Data for (Months)* (empty, 1 to 600). They are fields of the one settings record that [#86](https://github.com/objectstack-ai/hothr/issues/86) makes for each organization in 0.1, in the base package, where nobody deletes it or adds a second. HR reads the amount of #86 there and cannot change it; the rule of the record refuses it, and not a field right, which would also lock out an administrator who holds HR. Finance is told when the amount changes, and not of these three. This opens the record of #86 to HR. One entry in the menu, for HR and administrators.

# The checklists

## Objects

| Object | What it is | Who |
| --- | --- | --- |
| `hr_checklist_template`, with `hr_checklist_template_task` | what is done when somebody joins, or leaves | HR, administrators |
| `hr_checklist` | the list of one person | HR, administrators |
| `hr_checklist_task` | one thing to do | HR and administrators all; everybody else those assigned to them, once the list is started |

**A template** has a name, *For* (Joining or Leaving), a note on when to use it, and *Active*. A company makes as many as it needs, such as one per country, or one for interns. **A task of a template:**

| Field | Rule |
| --- | --- |
| Task, How | what to do, and an explanation |
| Who | *HR, whoever prepares the list*; *Their manager*; *The employee*; *A named person* |
| Person | for *A named person*: a user whose account is switched on. Somebody from outside is allowed, such as the company that looks after the computers |
| Days | from the first or last day, counted in calendar days: -3 is three days before, 0 the day itself, 30 is thirty days after |

**A named person and not a position**, because a task that five people have is done by none of them.

**A checklist** has the employee, *For*, the template, the day (*Joined On*, or *Planned Last Day*, or *Last Day* of somebody who has left already), the number of tasks and of open ones, and its status. One that is not finished per person and kind.

**A task** has Task, How, the employee's name, the day, *Assigned To*, *Who* as in its template, *Due On*, *Status* (Open, Done, Not Needed), a *Note*, and who finished it and when.

**Two templates come with a new installation**, as samples to change, in Chinese for a Chinese company and in English for others, as the sample expense standards. An installation that is there already gets them with the update. They name no law and no country:

| Joining | Who | Days | | Leaving | Who | Days |
| --- | --- | --- | --- | --- | --- | --- |
| Create the account, with manager and department | named | -5 | | Agree who takes over the work | manager | -14 |
| Get desk, computer and keys ready | manager | -3 | | Send in all expenses | employee | -7 |
| Check the identity document, enter private details and bank account | HR | 0 | | Settle the leave that remains, and cancel leave after the last day | HR | -7 |
| Show them around and explain the work | manager | 0 | | Name another filer, and ask an administrator for another manager, for their people | HR | -7 |
| Explain expenses and leave | HR | 3 | | Return computer, keys and cards | manager | 0 |
| Fill in the address and the emergency contact | employee | 5 | | Give the papers that the law asks for | HR | 0 |
| Talk about the first month | manager | 30 | | Switch off the account | named | 1 |
| | | | | Check the expenses: nothing waits, nothing is unpaid | named | 3 |
| | | | | Delete the bank account once all is paid | HR | 30 |

A sample cannot name a person of the company, so *Person* is empty in the three rows marked *named*; then HR gets the task and the explanation says to whom it should go. **[scope]** The expenses are checked by somebody from finance, because HR reads nobody's expenses. HR sees that it is done, and no amount.

## How HR works with it

1. On the employee's page, tab **Checklists**, **New**: choose the template. For a leaving, the planned last day is entered first; without it the list is refused and the message says why.
2. The list is **Preparing**. HR sees every task with its person and its day, and changes, adds or removes some. Nobody else sees anything yet.
   - *The employee* without an account, as nearly everybody who joins: HR, whoever prepares the list, holds the task, and **it passes to the person when *Account* is filled**, with a notice if the list is started. That is an open task with *Who* = *The employee* that is still with whoever prepared the list; one that HR gave to somebody else stays there. A worker who gets no account keeps it with HR, who may enter the address for them.
   - No manager, no named person, or one whose account is switched off: whoever prepares the list.
3. **Start.** The question says that everybody with a task now learns of it. Each of them gets one notice, not one per task; whoever presses the button gets none.
4. People mark their tasks **Done** or **Not Needed**, with a note if they like. A wrong mark is taken back with **Open Again**, by them or HR. They cannot change the task, its day or its person: they ask HR.
5. When no task is open, the list is **Completed** by itself. Opened again, it is under way again.

```
Preparing ──Start──▶ Under Way ◀──▶ Completed
    └──────Cancel───────┴──▶ Cancelled
```

- **The day changes:** another *Joined On*, *Planned Last Day* or *Last Day* moves the due days of all open tasks by as many days, also of those that HR set by hand, and everybody with an open task gets one notice. What is done keeps its day.
- **They stay:** HR empties the planned last day, or sets somebody who had left back to *Active*. A leaving list that is not finished is cancelled; a completed one stays as it is. Tasks that were done are not undone; HR looks through them, such as a card that was handed in.
- **A cancelled list**, by that or by *Cancel*: its open tasks become *Not Needed*, and whoever had one is told, except who did it, as with every notice of a list. **A list that was never started is shown to nobody, and nobody is told.**
- **They are gone:** the status *Left* closes nothing. What is due afterwards goes on. Open tasks never stop a leaving.
- **Somebody with tasks leaves**, on whosever list: when they become *Left*, HR gets a notice with the number of their open tasks and assigns them to others.
- A task added to a list under way is told to its person at once. So is one that is given to somebody else; the former person no longer reads it.
- **Somebody else becomes HR, or the manager:** tasks stay with the person they were given to, until HR gives them to another.
- Should a change not reach a list, the nightly run compares every list under way with its employee. One that is still being prepared is left alone, and *Start* corrects it: the log of runs, which others read, would count it. A completed list does not follow the day; a task that is added to it or restored takes it to the day of now.
- Cancelled is the end: HR makes a new list. HR may delete a list, tasks included; so its data goes when it should.

**Reminders**, one per person and day, however many tasks: in the run on the day before a task is due, and for one that is late every seven days. HR has the view *Late Tasks*.

**The nightly run** is at 20:00 UTC, as today's. That is the small hours in China, evening in Europe and midday in America. "Today", "over" and "before" are those of the company's time zone on that run.

## Who may see and do what

| | Planned Last Day, Keep Data Until | Probation Ends On | Checklists, templates | Tasks | HR Settings |
| --- | --- | --- | --- | --- | --- |
| **Employee** | nothing | read own | nothing | read those assigned to them in a started list; status and note | nothing |
| **Manager**, **filer** | nothing | read, of their people | nothing | the same | nothing |
| **Finance manager, expense accountant** | nothing | nothing, as the end of the contract | nothing | the same | nothing |
| **HR** | read, change | read, change | all | all | read, change the three numbers |
| **System administrator** | read, change | read, change | all | all | read, change |
| **Worker without an account** | nothing | nothing | nothing | nothing | nothing |
| **Somebody from outside** who is named in a task | nothing | nothing | nothing | read those assigned to them in a started list; status and note | nothing |

- **The person who joins or leaves does not see the list about them**, only tasks that are theirs. A manager does not see the tasks of others.
- After *Start*, the activity of a task shows when HR prepared it.
- A task shows the employee's name and day, also to somebody who may not open the record. That is the point of it. HR writes nothing into a task that its person should not know, and no reason for the leaving.
- The former person of a task reads nothing of it. A former HR person reads only the tasks that are still assigned to them.
- No comments and no files on any of these. Nobody exports them. HR's export of employees holds the new dates.

## Screens

Pictures of a throwaway prototype on the real console, with invented people. Labels may change. *Owner* is not in the product's pages.

The menu gets a group **Joining and Leaving**: *Tasks* for everybody, which opens on My Tasks; *Checklists* (opens on those not finished) and *Checklist Templates* for HR. *HR Settings* stands by itself. Somebody with no task finds *Tasks* empty, and its text says why. Employee Records gets two views, offered to HR only: *Leaving* (a planned last day, soonest first) and *Data to Review*. Colour: purple.

**A template.**

![A template with its tasks](screens/1-template.png)

**Li's list before it is started.** Who and when is filled in.

![A prepared checklist](screens/2-checklist-prepared.png)

**What is open, for HR.**

![The checklists](screens/3-checklists.png)

**A manager's tasks.** In the product this view is My Tasks, without the column *Assigned To*. Nora's own task would be with HR, not here: the picture is older than that rule.

![The tasks of a manager](screens/4-my-tasks.png)

**One task.**

![A task with its buttons](screens/5-task.png)

**The employee's page for HR**, with the planned last day and the tab Checklists.

![The employee's page](screens/6-employee.png)

**On a phone.**

![Tasks on a phone](screens/7-phone.png)

## Worked example

The people of phase 2 on 2027-01-15, and Nora: no account yet, manager Mark, joins on 2027-02-01, probation ends on 2027-07-31. HR Settings: 60, 30, and 24 months. In the samples, HR has named an administrator for the two tasks about the account, and Ruth for the expenses. The company is in UTC.

1. In the run of 15 January, Dana and Mark hear that Li's contract ends on 12 February. Ana's (31 March) is told in the run of 30 January, Sam's (30 June) in that of 1 May, the end of Nora's probation on 1 and 24 July. Li and Omar hear nothing.
2. Dana prepares and starts Nora's list: **7** tasks: the administrator 1, due 27 January; Mark 3, due 29 January, 1 February and 3 March; Dana **3** (two of HR, and Nora's own, because she has no account), due 1, 4 and 6 February. On 1 February Nora gets her account, and her task passes to her: Dana 2, Nora 1. The table below is before that.
3. Dana enters 12 February as Li's planned last day. Nobody reports to Li, but Li files for Ana, as in phase 3: Dana reads Ana's name in a notice at once, the administrator in the run of 5 February. Li, Mark, Omar and Ruth find the date nowhere: not on the record, in a filter, in the activity or in the search, nor that anything was changed. The second contract notice, on 5 February, is not sent.
4. Dana prepares Li's list: **9** tasks. Mark still reads 3 tasks. She starts it: Mark 2, Li 1, Ruth 1, Dana 4, the administrator 1. One notice each, and none to Dana.
5. Mark agrees who takes over and marks it Done on 29 January. He tries to move the day of the other task: refused.
6. On 8 February Li's contract is extended to 26 February, and Dana changes the planned last day to the same day. She reads Ana's name again at once, the administrator in the run of 19 February. The **8** open tasks move by 14 days: Li's to 19 February, Ruth's to 1 March, the account to 27 February, the bank account to 28 March. Mark's finished one keeps 29 January.
7. In the run of 27 February Li becomes *Left*, last day 26 February, *Keep Data Until* 26 February **2029**. Headcount for Dana: 8 before (the 7 of phase 2 and Nora), **7** after.
8. All tasks are finished: the list is Completed. Dana opens one again: Under Way.
9. In the run of 27 February 2029 HR hears that the time is over. Li is in *Data to Review* until Dana enters *Data Reviewed On*.
10. Tom had left on 31 October 2026, before the number was set: the nightly run fills 31 October **2028**. In another company with 6 months, a last day of 31 August 2027 gives 29 February 2028.
11. Ana's planned last day is 30 April, a month after the end of her contract: the notice of 30 January is sent all the same.
12. Instead of step 7, Dana empties the planned last day: the list is Cancelled, and Mark, Li, Ruth and the administrator get one notice each, and Dana, who did it, none.

**How many rows each person reads** after step 4:

| | Checklists | Tasks |
| --- | --- | --- |
| Dana, administrator | 2 | 16, of which 7 and 2 are their own |
| Mark | 0 | 5 |
| Li, Ruth | 0 | 1 |
| Omar | 0 | 0 |

## For use in any country

| What differs | Example | In this design |
| --- | --- | --- |
| Papers at the end | China: a certificate when the contract ends, and file and social insurance moved within 15 days ([Labour Contract Law, art. 50](https://www.gov.cn/gongbao/content/2007/content_711013.htm)) | tasks with a day in the company's own template; a template per country |
| How long a probation is, and how early its end must be said | China: up to 6 months, by length of contract (the same law, art. 19). France: 2 to 4 months at first for a permanent contract, and up to a month's notice ([Service Public](https://www.service-public.gouv.fr/particuliers/vosdroits/F1643?lang=en)) | a date per person, and the company sets the days |
| How long data is kept | New Zealand: pay, leave and time records six years, other information about six months ([Employment New Zealand](https://www.employment.govt.nz/ending-employment/on-or-after-last-day-of-employment)). China: the text of an ended contract at least two years (art. 50). EU: a time limit to erase or review ([European Commission](https://commission.europa.eu/law/law-topic/data-protection/rules-business-and-organisations/principles-gdpr/how-long-can-data-be-kept-and-it-necessary-update-it_en)) | the company sets it, empty at first, and HR changes it for one person |
| Weekends and holidays | | calendar days. A task may be due on a Sunday; its reminder comes before. The working calendar of leave is not needed |
| Language | | English, Chinese, Japanese and Spanish. Templates and tasks are the company's own text |

Which law applies is for the customer to say. The app claims to meet none.

## What others do

From public documentation, read on 2027-01-02. Taken from it is what it does for users, no text and no list.

| Question | Others | Ours |
| --- | --- | --- |
| Days of a task | counted from a start day, moved off holidays: [Frappe HR](https://docs.frappe.io/hr/employee-separation.md). Before or after the plan's day: [Odoo](https://www.odoo.com/documentation/19.0/applications/hr/employees/onboarding.html), [Personio](https://support.personio.de/hc/en-us/articles/115002529589-Create-onboarding-and-offboarding-workflows) | before or after the first or last day, and they move with it |
| Who | a role, so all who hold it: Frappe HR. A group, of whom one does it: Personio. Manager, employee, a named user, or asked at the start: Odoo | one person, seen and changed before the start |
| Reminders | seven days before, then weekly: [Personio](https://support.personio.de/hc/en-us/articles/115002586245-Assign-and-manage-on-and-offboarding-templates) | the day before, then weekly |
| The record at the end | HR changes the status by hand: Frappe HR, [Odoo](https://www.odoo.com/documentation/19.0/applications/hr/employees/offboarding.html) | by itself, once the day is over |

## What is left out

Recruiting, electronic signatures and contract files **[scope]**. Also: creating or switching off an account from HR; a list made by itself when somebody is created; tasks that wait for other tasks; a task for a group; several templates at once; a register of equipment; an exit interview; a request by the employee to
leave, with approval; lists for other occasions, such as a move to another department; deleting data by itself, and deleting leave of people who left; HotHR looking for leave after the last day by itself; a time per kind of data; a headcount that leaves out who joins later (the figure says so); figures about tasks; a skill for the assistant.

## What was tried on the platform

On 2027-01-02, with a throwaway prototype on `953dff2`, on 19.1.0, as each person through REST on PostgreSQL, with the nightly runs every two seconds; the screens in Chromium.

| Claim | Result |
| --- | --- |
| Who reads the planned last day | HR and the administrator. For the person, the manager and both finance positions it is absent, a filter on it is refused, and the activity does not show it |
| The person empties it | refused |
| A list that is being prepared | read by HR and the administrator only. Others find neither the list nor its tasks in the activity or the search. A list that was cancelled before *Start* was readable in the prototype, hence the rule above |
| *Updated At* and *Updated By* after HR entered the day | shown to the person, the manager and finance at first. Locked by field rights, they are absent, and sorting by them is refused. The screens were not tried |
| Somebody whose HR position had ended | reads no record, and still got the notice in the prototype, hence the rule on *HR* |
| After *Start* | each person reads their own tasks and no list; one notice each |
| Somebody changes the day or the person of their task, deletes or creates one | refused, all four |
| A second unfinished list of the same kind; a leaving list without a day | refused; refused |
| The day moves, one task having been changed by hand, one done | the open ones move by as many days, the done one stays |
| The planned day is emptied | the list is cancelled, whoever had an open task is told; the open tasks stayed open for good, hence *Not Needed* |
| Last day yesterday; today | *Left* after the run, with the date and *Keep Data Until*; still Active |
| Contract in 40 days, 70 days; 20 days with a planned last day; the manager holds a finance position | told; not told; not told; only HR told. The platform starts such a run once a day for a record, so a repeat on a later day could not show |
| Probation in 5 days | HR and the manager told |
| *Keep Data Until* passed | HR told |
| Two tasks of one person due tomorrow | one reminder |
| The last four tasks done at the same moment | the list is Completed |
| Who files for the person | HR and the administrator read the names |
| An old address after the private details were deleted | still in the audit log, for the administrator; not for HR or the person. The times are from the platform's documentation and code |
| A button of the module on the employee's page | refused by `validate`: "Action 'prepare_checklist' references object 'hr_employee' which is not defined in objects". So a list begins with *New* on the tab |

**Not tried:** that a notice is not repeated on a later day, which rests on the platform remembering it for 90 days; a notice for another date; a last day at the end of a longer month; a task that passes to the person with the account; the administrators' notice; the names of who *reports* to the person (the same step as who files); a task given to somebody else; the seven-day reminders; the second contract notice; a time zone other than UTC; the platform's hand-over of somebody's work with tasks; the module switched off; the samples; the texts and languages of the notices; lists of more than nine tasks; Chinese on the screen. Each is in *Done when* below.

## Cards

They begin when the code of leave is done, its cards 4.1 and 4.2, and do not wait for release 0.2. The option he chose also says that they are built on a branch of their own and not merged before 0.2 is released, because a release publishes the whole app. So each card's pull request is reviewed as `AGENTS.md` says and goes into the branch `phase-6`, which is merged into `main` once 0.2 is out. This is an exception to step 5 of `AGENTS.md`, for this phase only. One after the other, as 6.2 builds on 6.1. ⛔ Not beside 4.1 or 4.2: all change `src/base/security`. What leave still changes afterwards is taken over into that branch.

| | Card | Done when, besides the steps of the worked example it covers |
| --- | --- | --- |
| 6.1 | The dates, in the base package: four fields, the three numbers in the settings, the nightly changes and notices, who depends on them, two views. Shared: `src/base/` | steps 1, 3, 7, 9, 10 and 11 pass; as each position, nobody but HR and administrators finds the planned last day or the two data dates on the record, by filter, sort, group, search, history, export or MCP, nor *Updated At* and *Updated By* of the record, and a list on the screen still opens; none of them can write one of the three fields; taking either lock out makes a test fail; no notice goes to somebody whose HR position has ended; no notice comes twice for one date on three days in a row; the second notice comes at 7 days; another date is told again; the day on which somebody becomes *Left* in a time zone ahead of UTC and in one behind; the dates of people who had left before are filled; the names of who reports to somebody; a planned day of two years ago makes somebody *Left* too; no notice goes to somebody whose rights as administrator have ended; HR cannot change the amount of #86, and an administrator who also holds HR still can; private details are made again for somebody who comes back. A second review, by Fable: it changes who sees what |
| 6.2 | The checklists: the module, its rights, samples in two languages, starting, moving, cancelling, reminders, views. Shared: `src/base/security`, `apps`, `objectstack.composition.ts` | steps 2, 4, 5, 6, 8 and 12 and the table of rows pass; before *Start* nobody else finds a list, a task or its name anywhere, and never one of a list that was cancelled before; cancelling closes the open tasks, each way; a day that is moved and moved back is told both times; a flow that failed is made good by the nightly run; a task given to another moves with its right to read; the handing over of somebody's work takes their tasks along, or HR is told of them; the samples come with an update; one reminder a day, and a late one after 7 days; the last two tasks done at once, and a task added in that moment, on PostgreSQL; 50 tasks; the module switched off: employees, dates and notices work. A second review, by Fable |
| 6.3 | The manual in English and Chinese | what this design leaves to the manual is in it, the limits of a deletion first |
| 6.4 | Acceptance, by a session that built none of it | as `AGENTS.md` says: PostgreSQL, every position, computer and phone |
