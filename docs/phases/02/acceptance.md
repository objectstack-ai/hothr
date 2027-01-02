# Phase 2: acceptance

**Passed.** Every cell of the table of rights and every step of the worked example gave the result of the [design](https://github.com/objectstack-ai/hothr/blob/06b0b7ec376ae6be12c76996e4593ee0e5a5391b/docs/phases/02/design.md), with the differences
that the product owner or a card decided later. The small faults that were found are listed under *What is not as it should be*; none changes
what somebody sees or can do.

Tried on 2027-01-01 by a session that built nothing of this phase, for [#43](https://github.com/objectstack-ai/hothr/issues/43).
The product owner's acceptance session tried the same commit on its own, with a real MCP client and the repository's tests as well, and
[accepted it](https://github.com/objectstack-ai/hothr/issues/43#issuecomment-8293194582). Its findings are [#80](https://github.com/objectstack-ai/hothr/issues/80) and
[#81](https://github.com/objectstack-ai/hothr/issues/81); the rest of this page is the first session's.

| | |
| --- | --- |
| Commit | `999b5097b0583f8086d6e5b83f5adbc0eb149bc6`, a clean checkout of `main` |
| HotHR, ObjectStack | 0.1.0, 19.1.0 |
| Node.js, pnpm | 22.24.0, 10.33.0 |
| Database | PostgreSQL 16.16, UTF-8, empty at the start |
| Browser | Chromium 159 through Playwright 1.63.0, 1440 × 900, and as an iPhone 13 |

**Installed** with `pnpm install` and `pnpm build`, then `objectstack start` with the built artifact alone, in production mode, with the settings that
`docker-compose.yml` names. The first person to register became the administrator. The README describes only the start for development.

**The clock** of the server and of the browser was moved to 2027-01-15, the day of the worked example, by a small script loaded beside the app.
The app itself was not changed.

## The rows each person reads

The eight people of the design, and somebody who signs in and has no record.

| | Employees | Private details | Bank accounts |
| --- | --- | --- | --- |
| Dana (HR) | 8 | 8, in full | 3, in full |
| Omar (finance manager) | 8 | 1, his own | 0 |
| Ruth (expense accountant) | 8 | 1, her own | 3, in full |
| Mark (manager) | 5 | 1, his own | 0 |
| Li | 1 | 1, masked | 1, masked |
| Administrator | 8 | 8, masked | 3, masked |
| Somebody from outside | 0 | 0 | 0 |

These are the numbers of the design, through REST. In the browser the lists of employees and the tabs of a record showed the same. Over MCP they
were asked after the steps, when Li and Sam no longer reported to Mark: he read 3 employees, the others the numbers above.

## The table of rights

Each cell was tried through the API as each of the seven people: list, one record by its address, total, search, filter, sort, group, export, history,
create, change, delete. What a person meets on the screen was opened in the browser as each of the seven, in English and in Chinese, on a computer
and on a phone.

| Tried | Result |
| --- | --- |
| A record that is not for the reader | in no list, search or total; its address answers "not found" |
| The reason for leaving | sent to HR and the administrator only |
| The end of a contract | not sent to either finance position, on their own record neither; a filter or a group by it is refused. The person, the manager and HR read it |
| Masked numbers | the last four characters, in the history too. Filter, sort and group are refused, and a search for the full number finds nothing |
| An employee's own private details | the address, the phone and the two emergency fields are saved; document type, document number, date of birth, reason for leaving and employee are refused |
| HR | creates, changes and deletes all three; their own bank account, their own **Account** and the deletion of their own record are refused |
| Administrator | creates, changes and deletes employees and private details, except the document number; of a bank account, deletes it and nothing else |
| Everybody else | creates, changes and deletes nothing of these three, apart from those four fields |
| Export | employees: HR only. Private details and bank accounts: nobody |
| Expenses, reports, travel requests | HR reads only their own; the manager the report that was sent to them; finance all |
| A second bank account, moving one to another employee | refused |
| An employee who has a bank account | cannot be deleted |
| Recycle bin | only HR restores a bank account, and not one whose number the person of the record had entered. A restored record belongs to whom **Account** names at that moment |
| A number entered by HR on a record without **Account** | that user cannot be filled in, by HR or the administrator, also after somebody else changed the branch |
| Last Day before joining or missing, contract end before joining | refused. Back to Active empties Last Day |
| One user on two records at the same moment | eight tries, one of the two refused each time |
| The platform's hand-over of somebody's work | names the employee record as failed and leaves it alone |

## Lists and numbers

| | Expected | Result |
| --- | --- | --- |
| Employee Records opens on | Active Employees for HR and finance, My Record for everybody else | the same |
| Active Employees, for HR | 7 | 7 |
| My Team, for Mark | Li, Sam, Ana | 3, these |
| Contracts Ending, for HR | Li, then Ana; only Li once Ana has left | the same |
| Headcount over MCP | 7 for HR, 4 for Mark, 1 for Li | 7, 4, 1; also 7 for finance and the administrator, 0 for somebody from outside |
| By department | Office 3, Workshop 3, Sales 1 | the same |

The headcount was asked after step 7, once Li and Sam had been given back to Mark and Sam had been put in Workshop. The figures for finance, the
administrator and somebody from outside were asked just before that, when Mark's was 2, as it should be with Li and Sam at Omar's.

## The worked example, step by step

Each step was done in the browser, driven by a script, four times: on a computer and on a phone, each in English and in Chinese. The results were the same. The
refusals were also tried through the API.

| Step | Result |
| --- | --- |
| 1. Omar becomes Li's manager | Li's record shows Omar by itself. Mark reads 4 (counted the first time), Omar 8 |
| 2. Dana changes a manager | Li's cannot be changed in the form, and the API refuses it. Sam's is saved. In the four walks Ana stood in for Sam, who had an account by then |
| 3. Sam gets a user | Sam and Omar get one notice each. Sam reads 1, 1 and 1. The record shows Omar and no department |
| 4. Ana with Li's user; Sam's user replaced | both refused, with the reason |
| 5. Li's account number changes | one notice each to Li and Omar, none to Ruth, who reads the new number |
| 6. Dana's own bank account and own **Account** | both refused |
| 7. Li changes the address | saved. Document number, contract end and bank are refused. Ruth sees no contract end |
| 8. Dana no longer holds HR | reads 1, 1 and 0 |

A notice comes in the language that its reader chose under *Language* in the account menu: Omar's came in Chinese, Li's in English. Opened from the
home page it leads to the employee's record.

## Import, nightly check, manual

- **Import:** an Excel file of 20 rows with one wrong number, once in English on a computer and once in Chinese on a phone. *Validate data* named row 14,
  the row in the file, with the reason. 19 were created and 1 was skipped.
- **Export:** HR's Excel file of All Employees held the 8 rows of the list.
- **Nightly check:** Li's manager and department were made wrong in the database. At 20:00 UTC the server's own clock started the check; both were right
  again. This ran with Li given back to Mark after step 1, and Mark read Li's record again.
- **Undo:** a deleted bank account came back with *Undo*. HR opens the recycle bin at the address the manual gives.
- **Manual:** both pages opened in English and Chinese, on a computer and on a phone, where nothing is wider than the screen. On a computer, the
  question mark leads to them.

## Where the app differs from the design by a later decision

| Design | App | Decided in |
| --- | --- | --- |
| The switcher shows every view to everybody; *Contracts Ending* lists 2 for Mark | *Contracts Ending* is offered to HR only; a manager reads the date in *My Team* | [#41](https://github.com/objectstack-ai/hothr/issues/41), correction 2; [#70](https://github.com/objectstack-ai/hothr/pull/70) |
| Nothing on a contract that ends before joining | refused | #41, correction 1 |
| Finance exports "as today", which was nothing | both finance positions export expenses, reports and travel requests | product owner, 2027-01-01, on [#57](https://github.com/objectstack-ai/hothr/issues/57); [#75](https://github.com/objectstack-ai/hothr/pull/75) |

## What is not as it should be

- The edit forms draw a line *Owner*, which the design leaves out. On private details this is [#73](https://github.com/objectstack-ai/hothr/issues/73), which
  waits for [objectstack#48021](https://github.com/objectstack-ai/objectstack/issues/48021); the form of the employee has the line too.
- From the product owner's acceptance: [#81](https://github.com/objectstack-ai/hothr/issues/81) has four small things. An administrator who enters a bank
  account is refused in the platform's words, a change of *Status* asks about a "stage", the column *Status* is cut off at 1280, and the manual does not
  say that bank accounts can be imported. [#80](https://github.com/objectstack-ai/hothr/issues/80): four rules hold, and the two main test files would not
  notice if they were taken out. For the platform: objectstack
  [#48102](https://github.com/objectstack-ai/objectstack/issues/48102), [#48103](https://github.com/objectstack-ai/objectstack/issues/48103) and
  [#48104](https://github.com/objectstack-ai/objectstack/issues/48104).
- HR who deletes their own employee record is refused, as designed, but the sentence speaks of **Account** and not of deleting: [#82](https://github.com/objectstack-ai/hothr/issues/82).

## What was not verified

- The Docker image, `docker-compose.yml` and PostgreSQL 17, which it names.
- An update of an installation that has data; backup and restore.
- A user who is deleted: not tried here; a test of the repository covers what happens to the record.
- An assistant: the MCP tools were called by a script. No AI model and no client application was used.
- Notices by email. Japanese and Spanish on the screen.
- Safari, Firefox and a real phone.
- Somebody who holds HR together with a finance position.
- The nightly check with many employees ([objectstack#48091](https://github.com/objectstack-ai/objectstack/issues/48091)).
- The tests of the repository were not run.
