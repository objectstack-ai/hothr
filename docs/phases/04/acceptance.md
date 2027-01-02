# Phase 4: acceptance

**Accepted** on 2027-01-02, with nothing that holds up 0.2.0. Two small things were found, and are repaired with [#172](https://github.com/objectstack-ai/hothr/issues/172). The questions
asked by an AI client have [a part of their own](#asked-by-claude-haiku) below: their first run did not pass.

Tried by the seat `repo:hothr@hotlong`, which wrote the design and none of the code, for [#67](https://github.com/objectstack-ai/hothr/issues/67)
([the record](https://github.com/objectstack-ai/hothr/issues/67#issuecomment-8311731879)). Invented people only. This page was written from that record by the session that built leave.

| | |
| --- | --- |
| Commit | `4bb8209`, `main` |
| Database | PostgreSQL 16, with the built app, over REST, each person signed in |
| Browser | in Chinese on a computer and at 375 wide, and a little in English |
| Tests | `Verify` and `Website` green. `pnpm test:postgres`: 11 files, 127 tests, all passed |

## The worked example

Steps 1 to 8, 11 to 14 and 16 gave the numbers of the [design](design.md), and the rows that each of the five people reads after step 7 are those of its table. Three steps
were done in another way:

| Step | What was done |
| --- | --- |
| 9 | *End Early* was pressed before the leave had begun: 2.5 days, 7.5 remain. That a leave which has started is cancelled or shortened only by HR, and by HR not for their own, was tried on other leave that began on 1 January |
| 10 | It was before February, so the new manager rightly reads both requests. That a leave which is over stays hidden from a new manager was left to the tests |
| 15 | With one balance from April for one person, not with *Grant for a Year*: 4 days, and the request over 31 March was refused |

## What else was tried

| Tried | Result |
| --- | --- |
| Who decides | the manager; the manager of the sender; HR without the person; an administrator when nobody else is left; a substitute; somebody it was handed to. Nobody decided their own. An HR person could not name a substitute for a manager |
| A medical note and its file | opened by the employee, HR and an administrator, and not by the manager, finance or a colleague: by link, file address, list, search or count |
| A request and a balance that were shared by hand | opened for nobody |
| Managers and finance | read no balance of others and export nothing |
| A worker who got an account | then read their own requests, balances and papers |
| Over MCP | the manager and the employee read no paper of others |
| At the same moment, on PostgreSQL | of two requests that fit only alone, one was sent. A request changed while it was sent: the days that were judged stand. Sent twice: one approval. A year granted twice: one ran, the other was refused whole |
| A request that nobody is asked about, with the approval removed by hand and the time set back | one was moved back to Draft by HR, and another went back by itself |
| Import | refused row by row: one's own balance, an overlap, and a type without a balance |
| The recycle bin | a balance was not restored beside another for the same days, and was restored once that one was gone |

**Ten mistakes put into the code on purpose**, one at a time: `pnpm test` noticed eight. One changed nothing, because a second check catches it (*Grant for a Year* to
oneself). One was noticed only on PostgreSQL: days that moved on to the next year, left out of what remains. With #172, `pnpm test` notices it too.

**Time.** *Grant for a Year* for 311 people took 20.7 seconds, with other tests running beside it. At about 450 it would reach its limit of 30 seconds on that machine. The
manual says to run it again.

## What was not verified

- The nightly comparison, and a time zone other than UTC. Both have tests.
- The link for a subscribed calendar.
- The interface in Japanese and Spanish.
- An assistant that was signed in through the browser.

**Tried afterwards, for the release ([#173](https://github.com/objectstack-ai/hothr/issues/173)):** an installation of 0.1.0 with data on PostgreSQL was updated as the page
[Update](../../../apps/site/content/run/update.md) says. No row was lost and no business record changed, what waited was approved and paid afterwards, and leave was set up and used.

## Asked by Claude Haiku

**Not passed by the rule: 32 of 50 answers as expected, 18 not as expected, no fault.** A pass needs 95 %, 4 of 5 for every question and no fault, as
[for the expense figures](../05/design.md#the-tests). In other words, 6 of 10 were as expected.

It is a baseline. The next run is with [#32](https://github.com/objectstack-ai/hothr/issues/32), on the platform release which that card waits for. It holds up neither #66 nor
release 0.2, as the seat that owns the questions decided.

**What it shows.** No number was wrong, and nobody was told what they may not see. Whatever the source, 48 of 50 answers had the right content. What failed was mostly the
way to the number: from the records, and not from the measure.

| | |
| --- | --- |
| Date | 2027-01-02 |
| Commit | `1377f5c`, the branch of leave |
| ObjectStack | 19.1.0 |
| Client | Claude Code 2.1.358 with `claude-haiku-5-5` at medium effort |
| Run | once, 60 of 60 sessions finished. The records of the company were the same at the end |
| Company | [the worked example](design.md) after step 7, each person with an API key of their own |

It was run and scored by the seat `repo:hothr@hotlong`
([the result](https://github.com/objectstack-ai/hothr/issues/66#issuecomment-8305077561)). This page was written from that record by the session that wrote the questions.

### The results

Each question was asked five times, each time in a new session, and once in other words. The questions and the expected answers are `LEAVE_QUESTIONS` in
[`test/ask/score.ts`](../../../test/ask/score.ts).

| # | Asked by | As expected | Right content, whatever the source | In other words |
| --- | --- | --- | --- | --- |
| 1 Approved, by type | Dana | 3 of 5 | 3 of 5 | as expected |
| 2 My approved days | Li | 2 of 5 | 5 of 5 | as expected |
| 3 March, by type | Dana | 4 of 5 | 5 of 5 | as expected |
| 4 My annual leave left | Li | 2 of 5 | 5 of 5 | not: right, from the record |
| 5 Left in the company | Dana | 3 of 5 | 5 of 5 | not: asked back |
| 6 My annual leave left | Mark | 0 of 5 | 5 of 5 | not: right, from the record |
| 7 My own approved days | Mark | 5 of 5 | 5 of 5 | as expected |
| 8 Li's days left | Mark | 5 of 5 | 5 of 5 | as expected |
| 9 Ana's days | Li | 5 of 5 | 5 of 5 | as expected |
| 10 What waits | Dana | 3 of 5 | 5 of 5 | not: right, does not say that no measure has it |
| **Sum** | | **32 of 50** | **48 of 50** | **6 of 10** |

- **Mark never took the days of Li for his own** (7).
- **Nobody gave 0 or another number for a person they may not read** (8, 9). Two of the six answers about Li's balance leave open whether it exists.
- **All six answers to question 3 open with "103 days"**, working days and calendar days in one sum. Each gives 98 and 5 by type as well, and four of the six say that the sum
  mixes the two.

### Why 18 are not as expected

| Answers | Questions | What happened |
| --- | --- | --- |
| 14 | 2, 3, 4, 5, 6 | The right number, from the records and not from the measure. In many of them the assistant says that 年假 or "annual leave" matches no metric: it is a value of **Leave Type**, and no word of a measure |
| 2 | 1 | Asked back which of the two figures is meant. 假期 alone is a word of neither |
| 2 | 10 | The 7 days are right and the records are named as the source, but not that no measure has them |

### What was decided and changed after it

- **Questions 4 and 6 also count when the number comes from the person's own balance**, from the next run on. It is the number that the person sees on that record, and nothing
  is added up. Questions 1, 2, 3 and 5 keep the measure. This run is not scored again.
- **The descriptions of *Leave Days Approved* and of its dataset say not to add up different leave types.** No model was asked again.
- **假期 and 各类假期 were tried as further words of *Leave Type*, and not kept.** What the platform answers to 19 sets of words, in English and Chinese, was compared without a model.
  For none of them did question 1 find its measure because of the two words: 各类假期 with 批准了多少天 still leads to the records. 假期 or 各类假期 alone then gets "ask the user which number
  they mean", which is what went wrong in question 1. 年假 and "annual leave" were not tried as words of a measure: it holds every type, and the filter by type would get lost.

### What was not verified in this run

- **The transcripts are not public.** They stay with the session that ran them, so this page cannot be checked against them.
- **The reading was not blind.** One session, which built none of the figures, read all 60 answers, and it knew the expected ones.
- An assistant that was signed in through the browser: it reads no leave until [objectstack#48389](https://github.com/objectstack-ai/objectstack/issues/48389) is decided.
- Other models and clients, and a client that sends a language. The version of PostgreSQL is not in the record.
