# Phase 4: leave

**State: agreed on 2027-01-01 and 2027-01-02.** It builds on [phase 2](../02/design.md) and [phase 3](../03/design.md), which the first release, 0.1, contains. It is developed on a branch of its own from 2027-01-02 on, and ⛔ not merged into `main` before 0.1.0 is released.

Jack decided four times on a decision card, each time by choosing an option:

- 2027-01-01, 15:40 UTC, the scope and the order: leave first, checklists for joining and leaving afterwards. What he agreed to there is marked **[scope]**.
- 2027-01-01, 16:13 UTC, this design, and that a manager sees the leave of their direct reports: 「同意，上级可看直接下属」. Marked **[owner]**.
- 2027-01-02, 00:21 UTC, three changes from the [comparison with other systems](https://github.com/objectstack-ai/hothr/pull/68): 「都同意」. Leave over the end of a year for types without a balance, granting by employment type, and days carried over as a number of their own. Marked **[comparison]**.
- 2027-01-02, 00:39 UTC, two changes [for use in any country](#for-use-in-any-country), after he had written 「我们的平台要考虑全球需求哦」: 「两处都改」. A leave year with its own dates, and medical papers that the manager does not read. Marked **[global]**. The second takes the files out of what he agreed to at 16:13 UTC the day before.

- 2027-01-02, 02:55 UTC, that development starts before 0.1 is released: 「0.2 也启动」. 0.2 is the release with leave.

**[code]** marks what was added on 2027-01-02 after comparing this design with the code of phases 2 and 3 that was merged since. Fable read it in a session that did not write it. It changes nothing that Jack decided.

## What it gives people

- **An employee** asks for leave on a computer or a phone, and sees how many days remain.
- **A manager** decides, and sees in one calendar who of their people is away.
- **HR** grants the days of a year in one step, and enters leave for a worker without an account.
- **Nobody** counts days by hand: weekends, holidays and make-up workdays come from the working calendar of the company.

## Objects

A module of its own, `src/leave/`, that a customer can switch off. It depends on the base package and not on expenses.

### `hr_leave_type`: Leave Type

| Field | Rule |
| --- | --- |
| Name | required, unique |
| Takes from a Balance | yes for annual leave, no for sick leave, as a rule |
| Counted In | Working Days or Calendar Days. Parental leave is often given in calendar days |
| What to Know | text for whoever asks, such as when a medical note is needed |
| Active | a type no longer used is switched off, not deleted |

*Takes from a Balance* and *Counted In* cannot be changed once a request of the type was sent: switch it off and make another. A new installation has three types as examples, in the language of the company: Annual Leave (balance, working days), Sick Leave (no balance, working days), Personal Leave (no balance, working days). How many days somebody is entitled to differs by country, and the app says nothing about it.

### `hr_leave_balance`: Leave Balance

One per employee, leave type and leave year. Two of them never overlap.

| Field | Rule |
| --- | --- |
| Employee, Leave Type | never changed afterwards |
| From, Until **[global]** | the leave year, never changed afterwards. 1 January to 31 December, or any other, such as 1 April to 31 March or a year from the day somebody joined. As agreed first, this was a *Year*, and always the calendar year |
| Granted | days, with two decimals, because some countries earn 1.25 a month **[global]**; written by HR. Empty as long as only *Carried Over* is known |
| Carried Over **[comparison]** | days that came from the leave year before, with two decimals; empty unless HR, or for the HR person an administrator, enters or imports them |
| Moved On **[comparison]** | what the next balance has as *Carried Over*, or 0; written by the system, and by nobody else, administrators included |
| Approved, Waiting | the days of the requests in that state, summed by the platform |
| Remaining | Granted and Carried Over, less Moved On, Approved and Waiting |
| Note | why it differs from the others; the employee reads it |

**Granting.** **[scope]** HR grants the days. *Grant for a Year* asks for a type, the first day of the leave year, a number of days, and **[comparison]** the employment types, all of them at first. It makes a balance of twelve months for every active employee of those types who has none in that time, and fills an empty *Granted*. Run again, for another type with its number or for who joined since, it leaves alone what is granted, and says how many got days, had some already, were left out by the choice, and were left out because it is their own. HR then changes the exceptions, or imports a list. Where everybody has a leave year of their own, such as from the day they joined, an import is the way: *Grant for a Year* gives all the same first day.

**Nobody writes their own balance**, HR included, by form, action or import. *Grant for a Year* leaves out whoever runs it and says so; another HR person or an administrator enters theirs.

**[code]** Whose a balance is, is known by *Account*. An HR person whose own record names no account yet could write a balance on it and be linked afterwards. So the balance keeps who last wrote *Granted* or *Carried Over*, and when an account is filled in with that user, the other HR people and the administrators get a notice, which names the balance.

**Carrying over. [comparison]** Nothing is carried over by itself. HR may export the balances, decides, and imports *Carried Over*. Finance may not export them.

- It cannot be more than what remains in the balance before it, which is the last one that ends before *From*. It need not end the day before: otherwise a gap of one day would let the same days count twice. This is judged when the number is entered or raised.
- Without a balance before it, as in a customer's first year, it is accepted and nothing is moved. When that balance is entered later with too few days, its *Remaining* is negative.
- Lowered, or its balance deleted, the days are back in the old year. Only a balance without requests can be deleted.
- A request for the old year and a carry-over in the same moment are judged one after the other: both hold the employee record first.
- A request for the old year after everything was moved is refused: HR lowers *Carried Over* first. Ending a leave early gives days back to the year of the leave.
- What is left behind stays in the record of its year. My Balances opens on the current leave year, so that it is not read as days to take.

HR may lower *Granted* or *Carried Over* below what is used. *Remaining* is then negative, and no further request passes.

### `hr_leave_request`: Leave Request

| Field | Rule |
| --- | --- |
| Employee | the one who asks. Only HR can name somebody else |
| Leave Type | one that is active |
| First Day, Starts at Midday | a type counted in calendar days has no half days |
| Last Day, Ends at Midday | not before First Day. **[comparison]** In the same leave year, when the type takes from a balance |
| Days | counted by the system, in halves |
| Note | optional |
| Balance | the one it takes from, found when it is sent |
| Submitted By, Approver, Manager, Status | written by the system |
| Reason for Rejection **[code]** | what the approver wrote when rejecting, as on a travel request; emptied when it is sent again |

Comments and attachments are off, as on the employee record: the approver writes a comment with the decision.

### `hr_leave_document`: Leave Document **[global]**

A medical note or another paper of one request, with a file and a note. The employee and HR read it, and an administrator to repair. **The manager does not.** The employee adds one before or after sending. Once the leave is sent, only HR changes or removes it, and not for their own leave. When a worker gets an account, they become theirs to read. As agreed first, files were attached to the request, where the manager reads them and whoever added one could remove it after approval ([objectstack#47668](https://github.com/objectstack-ai/objectstack/issues/47668)).

**How days are counted.** Working Days: the days from the first to the last that the company's default working calendar marks as worked, less half a day for *Starts at Midday* when the first day is worked, and the same for the last. Calendar Days: every day. **[comparison]** A leave over the end of a leave year is two requests when the type takes from a balance, because each year has its own, and the message says so. For other types it is one.

**The days stand once the request is sent.** A holiday entered later changes no balance by itself. For an approved leave, HR uses *End Early* with the same last day, and the days are counted again. A request that waits is recalled and sent again. Where holidays are entered a year ahead this is rare. Where a date is announced a few days before, it is one *End Early* per person who is away.

**The working calendar** is the platform's. An administrator creates it under Setup, marks it as the default, and enters or imports the holidays and make-up workdays of each year; the platform brings none. HR cannot do this, because the platform gives the calendar to administrators. Without a calendar that covers the days, a request can be saved and not sent, and the message says who enters what, and up to which day the calendar goes. A type counted in calendar days needs no calendar. This is the one thing a customer has to prepare, and the manual begins with it.

## States

```
Draft ──Submit──▶ Submitted ──approve──▶ Approved ──Cancel Leave──▶ Cancelled
  ▲                 │   │                   │
  │◀────recall──────┘   └─reject─▶ Rejected └─End Early (HR)─▶ Approved, shorter
  └──────────Back to Draft────────────┘
```

| From | To | Who |
| --- | --- | --- |
| Draft | Submitted | the employee; HR for anybody |
| Submitted | Approved, Rejected | the approver, and nobody by editing. |
| Submitted | Draft | whoever sent it, by recalling; an administrator; **[code]** the system, when nobody is asked for five minutes, and from then on also the employee and HR |
| Rejected | Draft | the employee; HR |
| Approved | Cancelled | before the first day, the employee or HR. From the first day on HR, but not for their own; an administrator |
| Approved | Approved, shorter | HR, but not for their own; an administrator |

**Every other change of the status is refused**, to HR and administrators too, in the form and by every other way. Otherwise somebody takes the days, sets the request back to Draft, and has the days again.

**A request is sent only when** it has at least half a day, overlaps no other request of the same person that waits or is approved, has the days in its balance where the type takes from one, and lies within the person's employment (not before *Joined On*, not after *Last Day*). Two that are sent in the same moment are judged one after the other. Leave for days that are over can be asked for, such as sick leave: the approver sees the dates.

**Cancel Leave.** Before the first day the employee does it alone, and the manager gets a notice. From the first day on HR does, so that nobody takes the days and then takes them back. The day is that of the company's time zone.

**End Early.** Somebody comes back sooner: HR sets an earlier last day, the days go back to the balance, and the employee and the manager get a notice. To extend a leave, one asks for the further days.

**Somebody leaves the company.** HR cancels or shortens what was approved for later. The app does not do it by itself.

Only a draft is deleted. A rejected request goes back to Draft.

**The stored request is judged, held until the write is saved. [code]** Every write of a request, a balance or a document holds the employee record first, and then reads the request again. Otherwise somebody sends two days and changes them to ten in the same moment, and nobody has judged the ten; or a request sent twice gets two approvals. Both happened in the first prototype.

**What reads Submitted has an open approval. [code]** When the server stops between *Submit* and the approval, nobody is asked. As for expenses ([#38](https://github.com/objectstack-ai/hothr/issues/38)), a request that nobody is asked about for five minutes goes back to Draft, and who sent it gets a notice. From then on people may set it back themselves too, because a company can switch the schedule off.

**No days beside the balance. [code]** *Takes from a Balance* and *Counted In* are locked from the first card on, since HR could otherwise switch a type off its balance, send, and switch it back. A request that is changed to a type without a balance lets go of the one it had. *End Early* never makes a leave longer, not by half a day either. An administrator cancels and ends the leave of others, and does not change or send their drafts.

**From the recycle bin. [code]** A balance is judged like a new one when it is restored: not by whom it belongs to, not beside one that it overlaps, and not with more *Carried Over* than remains by now. *Moved On* is written again. A request comes back as the draft it was. All three belong to whoever **Account** names at that moment.

## Who approves

**[scope]** The manager, and HR when there is none. Nobody decides their own.

| Whose leave | Who decides |
| --- | --- |
| somebody with an account | their manager on the user |
| a worker without an account | the manager on the employee record |
| the manager is the one who sent it (HR enters leave for a worker of their own) | the manager of the sender |
| no manager, or one whose account is switched off | the HR people, without the person and the sender |
| nobody is left | the administrators |
| nobody is left there either: one person is HR and the only administrator | it waits, and they are told so. A second administrator decides. Nobody approves their own |

One step, and no second one for a long leave. A step that is handed to another person lets that person read the request, as for expenses.

**A manager who is away.** The platform hands approvals to a substitute, and only the manager can name one, under *Account*, *Out of Office*. When the leave of somebody is approved to whom people report, that person gets a notice that says so. **[scope]** Somebody who falls ill and named nobody leaves the requests waiting: an administrator reassigns them one by one. HR cannot. The manual says so.

## Who may see and do what

| | Leave requests | Leave balances | Leave types |
| --- | --- | --- | --- |
| **Employee**, own | read with documents, create, edit and delete a draft, submit, recall, cancel before it starts | read | read |
| **Manager**, of direct reports | read what was sent, with type and note, and not the documents **[global]**; decide | nothing | read |
| **HR** | read all, with documents; create and submit for anybody; cancel; end early | read and export all; create, edit, delete all but their own | read, create, edit, delete |
| **Finance manager, expense accountant** | only as an employee or a manager | only their own | read |
| **Substitute** | a request while it waits for them | nothing | read |
| **System administrator** | read all; cancel; end early; not enter leave for others | all | all |
| **Worker without an account** | nothing | nothing | nothing |

- **A manager reads the leave of everybody who reports to them now**, also what a substitute or a former manager approved, unless it was over when they became the manager. **[owner]** It is the one exception to the rule of `AGENTS.md` that a manager reads only what was sent to them. Without it, a new manager does not see who is away next week. It covers requests that were sent, not drafts, and not balances.
- After somebody gets another manager, the former one keeps what they decided themselves and what was over by then, and reads nothing new.
- The manager sees the type, so also that it is sick leave; they could not decide otherwise. HR may name a type so that it says no more than the manager needs. So does a substitute while it waits for them, and the manager picks the substitute alone. Other colleagues see nothing. There is no calendar of everybody, except for HR.
- When a worker gets an account, their requests and balances become theirs to read.
- A calendar view offers *Subscribe to calendar*, a private link for Google or Outlook. An entry shows the name and not the type of leave; the name is kept as text in the request for that, because the link shows a lookup as an id ([objectstack#47981](https://github.com/objectstack-ai/objectstack/issues/47981)). An administrator can switch such links off for the company.
- **[code]** A request, a balance or a document that somebody shares by hand opens for nobody else, as on the employee record. In the first prototype a medical note shared in this way could be read by the manager, and a former HR person went on reading a request.
- **[code]** Who files the expenses of a worker reads nothing of their leave.
- **[code]** Requests, balances and documents follow when the account or the manager on the employee record changes. A run that fails is not repeated by the platform, so each night they are compared and corrected: the owner of all three, and the manager of the requests that are not over, for every employee record, also without an account and of somebody who left. Otherwise a former manager goes on reading. It writes only what differs, because a run has a limit ([objectstack#48091](https://github.com/objectstack-ai/objectstack/issues/48091)).
- An employee with leave or balances cannot be deleted.

## Screens

Pictures of a throwaway prototype on the real console, with invented people.

The menu gets a group **Leave**: *Leave Requests* and *Leave Balances* for everybody, *Leave Types* for HR. Leave Requests opens on My Leave, and for HR on All Leave. Its other views: My Team, My Team Calendar, Calendar. Colour: teal.

**An employee asks.** *Employee* is grey and filled in when the request is saved.

![A new leave request](screens/1-new-request.png)

**What remains.**

![The balances of an employee](screens/2-my-balances.png)

**The manager decides**, from the home page.

![The request as its approver sees it](screens/3-approver.png)

**Who is away.** Green is approved, blue waits.

![The calendar of a manager's team](screens/4-team-calendar.png)

Pictures 2 and 5 are older than the changes of 2027-01-02: in place of *Year* there are *From* and *Until*, and *Carried Over* is added.

**HR: the balances of a year.**

![All balances, as HR](screens/5-hr-balances.png)

**On a phone.**

![My Leave on a phone](screens/6-phone.png)

*Days* appears after the request is saved as a draft, before it is sent. The employee reads it there, and then presses *Submit*.

## Worked example

The people of phase 2. The calendar works Monday to Friday. Monday 8 to Friday 12 February 2027 are holidays, and Saturday 6 February is worked instead (an invented week). Annual Leave takes from a balance; Sick Leave does not; Parental Leave does not and counts calendar days.

1. Dana (HR) runs *Grant for a Year*: Annual Leave, from 1 January 2027, 10 days, all employment types. Seven people are active: **6** balances are made and hers is left out. An administrator enters hers. She sets Li's to **5**.
2. Li asks for Friday 5 February from midday to Monday 15 February: **2.5** days (half of Friday, Saturday, the Monday after). Mark approves. Remaining **2.5**.
3. Li asks for 1 to 3 March: 3 days, refused, 2.5 remain. She changes it to 1 to 2 March: sent. Approved 2.5, Waiting 2, Remaining **0.5**.
4. Mark asks for 1 to 5 March: 5 days. Omar approves. Mark gets the notice to name a substitute, as Li reports to him.
5. Dana enters sick leave for Sam, 2 to 3 March: 2 days. It goes to Mark, or to his substitute if he named one in step 4. Dana tries to approve it: refused.
6. Dana enters Parental Leave for Ana, 1 March to 6 June: **98** days. Mark approves.
7. Omar has no manager and asks for 5 April: it goes to Dana. Dana asks for 12 to 13 April: it goes to Omar, her manager.
8. Li asks for 2 to 4 March as sick leave while step 3 waits: refused, it overlaps.
9. Mark's leave has started. He tries to cancel it: refused. Dana ends it on 3 March at midday: **2.5** days, and 7.5 remain.
10. On 1 March an administrator makes Ruth Li's manager. Ruth reads Li's request of step 3, and not the one of February, which was over. Mark keeps February, and step 3 until it is decided.
11. Li sets her approved leave of February back to Draft by editing it, and so does Dana with her own: refused.

Steps 12 to 14 go on after step 11. Steps 15 and 16 are another company, so that the numbers above stay.

12. **[comparison]** Uma joins as an intern, and Ivo full-time. Dana grants Annual Leave from 1 January 2027 again: 10 days for full-time: **1** made, **7** had some, and **1** left out by the choice. Then 5 days for interns: **1** made. Uma has 5 and Ivo 10.
13. **[comparison]** Mark has 7.5 days left of 2027. Dana enters 3 as *Carried Over* for 2028: 2028 has **3** and 2027 has **4.5**. She grants 10 for 2028: **13**. She changes 3 to 5: **15** and **2.5**. She enters 8: refused, 7.5 remain.
14. **[comparison]** Ivo asks for parental leave from 1 December 2027 to 1 March 2028: **92** days, one request. Another from 28 February to 5 March: refused, it overlaps. Uma asks for sick leave from 30 December to 4 January, with a calendar that ends on 31 December: refused, and the message names that day. The same dates as annual leave: refused, two requests; this is checked before the calendar.
15. **[global]** A company with a leave year from April: Dana grants 10 days from 1 April 2027. Li asks for 30 December to 4 January: one request, **4** days. 30 March to 3 April 2028: refused, the leave year ends on 31 March.
16. **[global]** Li asks for sick leave and adds the medical note, with a file. Li and Dana open it. Mark, who approves, finds neither the note nor the file, and a link to the file is refused. Li removes it after sending: refused. Dana removes it: done. Dana removes one of her own leave: refused.

**How many rows each person reads** after step 7:

| | Requests | Balances |
| --- | --- | --- |
| Dana (HR) | 7 | 7 |
| Mark | 5: his own, two of Li, Sam's, Ana's | 1 |
| Omar | 3: his own, Mark's, Dana's | 1 |
| Li | 2 | 1 |
| Ruth | 0 | 1 |

## Numbers people ask for

One governed dataset, as in [phase 5](../05/design.md), with names in English and Chinese: **leave days approved**, by leave type and by month of the first day, and **leave days remaining**, by leave type and the day the leave year begins. All days of a request count in the month of its first day, also those of the next year. What remains of a past year is not days to take; the description says so. Both count what the person who asks may read. After step 7: 2.5 + 5 = 7.5 days of annual leave and 98 of parental leave approved for Dana; 2.5 for Li.

## What is left out

**[scope]** Annual leave computed from years of service; leave in hours; time off for overtime; attendance; what leave does to pay.

Also: carrying days over by rule, or for everybody with one button; days that are earned month by month; days that expire within a year; a type that needs no approval; a second approver for long leave; a working calendar per site or shift; a minimum notice; a limit on how many may be away; part-time weeks (somebody who works three days a week is charged by the calendar of the company, so a grant reduced for them counts against them twice; the manual says so); leave filed by a worker's filer (HR does it in this version); a skill for the assistant, because the skills of one app share 8,000 characters and expenses use them up.

## For use in any country

The app holds no law of any country: HR enters types, days and years. What differs between countries has to fit in, though. Looked up on 2027-01-02, in official sources:

| What differs | Example | In this design |
| --- | --- | --- |
| When the leave year begins | United Kingdom: the employer sets it, such as 1 April; without that it begins on the day somebody joined ([Acas](https://www.acas.org.uk/checking-holiday-entitlement/asking-for-and-taking-holiday)). Japan: the first grant comes six months after joining ([Labour Bureau](https://jsite.mhlw.go.jp/osaka-roudoukyoku/library/osaka-roudoukyoku/doc/foreign/pdf/yukyu_english.pdf)) | **Change 1:** a balance has *From* and *Until* in place of a year. It is the costliest to change once customers have data |
| Whether sick leave is asked for | United Kingdom: reported by the employee, for the first seven days without a doctor's note ([Acas](https://www.acas.org.uk/sick-leave)) | **Later.** The manager's approval serves as having seen it. A switch on the type can be added at any time without touching data. Now it would be the one way in which nobody decides, and HR, who edits types, could use it for themselves |
| Who reads medical papers | United States: medical information from an employer's examinations is kept in files apart, and managers may be told of restrictions at work ([29 CFR 1630.14](https://www.law.cornell.edu/cfr/text/29/1630.14)). United Kingdom: health details kept apart from a simple record of absence where possible ([ICO](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/employment/information-about-workers-health/how-do-we-handle-sickness-and-injury-records/)) | **Change 2:** documents apart, for the employee and HR |
| The weekend, holidays, make-up workdays | Friday and Saturday off | the working calendar has them already |
| People of one company who do not share a holiday calendar, and part-time weeks | two countries, two states of one country, three days a week | **Not yet.** The platform counts with a calendar that the app names in its code, so a shipped app can use the default one only. Asked for in [objectstack#48124](https://github.com/objectstack-ai/objectstack/issues/48124). Then the employee record gets a *Working Calendar*, and both are solved. Until then such a company uses the app for the people of its default calendar, and the manual says so |
| Languages | | English, Chinese, Japanese and Spanish, as the rest of the app. The names of types are the company's own text |
| Leave in hours, days earned every month, carried days that expire | | **Left out** of this version. HR can raise *Granted* each month by import, and lower *Carried Over* on the day it expires |

Which laws apply is for the customer to say. The sources show that practices differ, and the app claims to meet none of these laws.

## What was tried on the platform

On 2027-01-01 and 2027-01-02, with a throwaway prototype on top of the code of phases 2 and 3, on 19.1.0, as each person through REST on SQLite; the steps 1 to 7, the two at once and the calendar link on PostgreSQL.

| Claim | Result |
| --- | --- |
| Days: half days, a holiday week, a make-up Saturday, calendar days | as in the worked example |
| The days are counted by the platform and there for a check in the same save, and a refusal takes the save back | yes, in an `afterUpdate` hook |
| No calendar, or one that does not cover the days | the days are empty, and the request is not sent |
| Two requests of one person sent in the same moment, on PostgreSQL: both fit the balance alone and not together, or they overlap | 14 pairs, 0 to 80 ms apart: each time one was sent and one refused. The employee record is held while a request is judged |
| The days stand when a holiday is entered later | yes, kept in a field of their own |
| A change of status outside the table | refused for the employee, for HR on their own and on others, and for an administrator. The first version of the prototype let an approved leave go back to Draft |
| An administrator ends and cancels the started leave of the HR person | yes |
| A request before *Joined On* | refused |
| Another manager | reads what is not over, and not what is |
| Who reads how many rows | as in the worked example. Finance finds no request by search |
| Approvers: manager, sender's manager, HR without the person, administrators when nobody is left, substitute | as in the table. The only HR person cannot decide their own |
| A substitute after deciding | no longer opens the request; it stays in their list of approvals |
| The notice to name a substitute | written for the manager, and not for others |
| The calendar link | with the lookup as title, entries showed an id; with the name as text, the name. No leave type in title or description |
| Whoever added a file removes it after approval | possible, see above |
| HR creates a working calendar | refused by the platform |
| Parental leave over New Year; an overlap there; a calendar that ends before the last day | 92 days; refused; refused |
| Granting 10 days to one employment type and 5 to another | who had some is left alone |
| Carrying over: too much, raised, lowered, deleted, by HR for herself, *Moved On* written by HR or an administrator | as in the rules; a write to *Moved On* changes nothing |
| A carry-over and a request for the old year in the same moment, on PostgreSQL | 16 pairs with a year and 8 with *From* and *Until*, 0 to 80 ms apart: each time one passed, and *Moved On* was right. Two overlapping balances at once: one was made. *Grant for a Year* twice at once: one ran, the other was refused whole |
| A leave year from April; a request over New Year in it, and over its end; overlapping balances | one request; refused; refused |
| A week from Sunday to Thursday | counted right |
| Carrying over a gap of a month; changing the dates of a balance; granting 1.25 days | the limit holds over the gap; refused; kept as 1.25 |
| Documents, with a file, on PostgreSQL | the record and the file are opened by the employee, HR and an administrator, and not by the manager or finance, by link or search. After sending, the employee cannot change or remove one, and HR not their own. A worker who gets an account reads theirs |
| **[code]** On PostgreSQL: a request is changed while it is sent, in both orders; sent twice at once | one of the two is refused, and the days that were judged are those that stand; one approval. Without the hold both tests fail |
| **[code]** A document shared by hand with the manager, and a request with somebody else | not opened. Without the rule they are. A substitute opens the request while it waits for them |
| **[code]** A balance is deleted while its days are asked for, on PostgreSQL, in both orders | the second is refused |
| **[code]** A type switched off its balance after a request; a request changed to a type without one; *End Early* with the same day and without the half day; an administrator changes or sends a draft of somebody else; a type that is not active | refused; the old balance is let go; refused; refused; refused |
| **[code]** A balance restored beside another for the same days; after that one is deleted | refused; restored, and *Moved On* is right |

**Not tried:** the reason for rejection, a request that nobody is asked about, the nightly check, the notice about who wrote a balance, and an approval handed to another person, each of which expenses or the employee record have already; the notices on *Cancel Leave* and *End Early*, the end of an employment, a time zone other than UTC, a worker who gets an account, the one person who is HR and the only administrator (from the platform's documentation), the import and export of balances, the message that names the last day of the calendar, the screens of all that is marked [comparison] or [global], the dataset, the module switched off, the interface in Chinese. Those that matter are in *Done when* below.

## Cards

On a branch for leave, and into `main` after 0.1.0 is released. One after the other: all change `src/base/security`, and 4.2 builds on 4.1.

| | Card | Done when, besides the steps of the worked example it covers |
| --- | --- | --- |
| 4.1 | Types and balances: the module, its menu, the rights, *Grant for a Year*, *Carried Over* and *Moved On*, the export, the example types, the languages of the app | steps 1, 12, 13 and the grant of 15 pass; the dates of a balance are never changed; the limit of *Carried Over* holds over a gap; the same carry-overs by import; a balance that overlaps another is refused, also two at once on PostgreSQL; run twice, it makes nothing new; a balance restored from the recycle bin is judged like a new one; one shared by hand opens for nobody; nobody writes their own balance by form, action or import; who wrote a balance and then gets that employee's account is reported; the two locked fields of a type are refused; a balance deleted while its days are asked for, on PostgreSQL; with the module switched off, employees and expenses work |
| 4.2 | Requests and documents: counting, sending, approval, cancelling, ending early, notices, views, the manager's reading | steps 2 to 11, 14 to 16 pass; a carry-over and a request at once, on PostgreSQL; a file of a document is not opened by the manager or finance, by link, list, search or total; each row of *Who approves*; each change of status that the table does not name is refused, as the employee, as HR on their own and on others, and as an administrator; taking the person or the sender out of the excluded people makes a test fail; two sent at once, one changed while it is sent and one sent twice, on PostgreSQL; the server is stopped during a submit, and the request goes back to Draft (this needs the test kit of [#107](https://github.com/objectstack-ai/hothr/pull/107), merged first); a run that left a former manager or account on a request, balance or document is corrected in the night; a document shared by hand opens for nobody; an approval handed to another person; the reason for a rejection; a cancel on the evening before and the morning of the first day in a time zone other than UTC; a request outside the employment is refused; a worker gets an account and reads theirs, and nobody else's; a former manager reads no later request; a calendar link shows no leave type; finance finds no request by list, search, total or file. A second review, by Fable |
| 4.3 | The dataset, and the manual in English and Chinese, which begins with the working calendar, and says what this design leaves to the manual, and that an import names the employee by name, so that of two with the same name HR enters the balance by hand | the numbers above, for Dana and for Li; the same over MCP, asked by Haiku |
| 4.4 | Acceptance, by a session that built none of it | as `AGENTS.md` says: PostgreSQL, every position, computer and phone |
