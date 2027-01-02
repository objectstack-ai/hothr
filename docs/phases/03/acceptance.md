# Phase 3: acceptance

**Passed.** Every row of *Who approves*, the table of rights and every step of the worked example gave the result of the [design](design.md). Nobody was paid for somebody else, and nobody saw or did more than the design says. Five small things on the screen are [#128](https://github.com/objectstack-ai/hothr/issues/128).

Tried on 2027-01-02 by the product owner's acceptance session, which built nothing of this phase, for [#47](https://github.com/objectstack-ai/hothr/issues/47).

| | |
| --- | --- |
| Commit | `6afe233`, a clean checkout of `main` |
| HotHR, ObjectStack | 0.1.0, 19.1.0 |
| Database | PostgreSQL 16, empty at the start; and a trial installation with data, updated from `999b509` |
| Browser | Chromium, 1280 and 375 wide, in English and Chinese |
| Tests | `pnpm verify`: 477 passed. `pnpm test:postgres`: 93 passed |

## The worked example

| Step | Result |
| --- | --- |
| 1 | two reports, 64.00 for Mark and 60.50 for Sam, both to Omar |
| 2 | 2,300.00 to Mark, then to Omar |
| 3 | 3 reports to pay, 2,424.50: Mark, Sam, Ana. Nothing to Li |
| 4 | Mark approves Sam's report, Mark enters for Ana, Dana as filer for Tom: each refused |
| 5 | the report of 30.00 goes on and is paid to Sam; the draft is neither sent nor changed, and Mark deletes it; Sam enters 12.00 and sees nothing else |
| 6 | Li reads the report of 2,300.00, enters nothing more, and Ana's record answers "not found" |
| 7 | the new report goes to the finance managers at once |

## Who approves

| Tried | Asked |
| --- | --- |
| The worker's manager is somebody else | that manager |
| The manager is the filer | the filer's own manager |
| The manager is the filer, who has none | the finance managers |
| The manager is the filer and the only other finance manager is free | the other one, never the filer |
| No manager; a manager who is switched off, on a worker's report, one's own and a travel request | the finance managers |
| No finance manager besides the filer | an administrator, once, also from 2,000 |
| The only administrator is the filer, and there is no finance manager | nobody; after somebody got the position, recalled and sent again, that person |
| The worker got an account and is a finance manager | left out of the finance step |
| The finance step was handed to the worker, who then got the account and approved | does not count; the others are asked again |

## Who may see and do what

Tried over REST and MCP as the filer, a former filer, the worker with an account, the manager, both finance positions, HR, an administrator and somebody without a record.

- HR and somebody without a record read no expense and no report. The worker with an account reads only their own.
- The filer reads the basic record of the worker, and neither private details nor bank account. The expense accountant who files reads no contract end.
- **For** is never changed, emptied or added later. A report is not created by hand, for nobody and with no other **Pay To**. An import and the assistant's door follow the same rules.
- A former filer deletes a draft, a recalled and a rejected report, and sends none of them. Somebody who got the HR position since then sends nothing for the worker, and still their own.
- *Submit for a Trip* refuses a worker's expense. Of two submits of one selection at the same moment, one is refused, and there is one report for each person.
- **Mark as Paid** shows the worker's name and bank account, and the filer gets the notice with the worker's name and the amount.

**Ten mistakes put into the code on purpose** (the worker not left out, the filer asked as manager, the worker's approval counted, a manager who is switched off, anybody enters, **For** changed, HR files, HR named as filer, a trip, the filer kept beside an account) each made a test fail.

## What differs from the design

A report that was sent before this phase has an empty **Pay To** until it moves next; the design says that it gets the name. Nobody has such reports except a trial installation, as nothing was released before.

## What was not verified

- The assistant asked to file "for Sam", with Haiku. What its tools refuse was tried, not what a model says.
- Japanese and Spanish on the screen; an attached receipt on a worker's expense; several reports paid at once.
- A phone: the forms, lists and the payment were used at that width; approving was only looked at.
- Speed.
