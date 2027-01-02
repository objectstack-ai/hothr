# Phase 4: acceptance

**Not accepted yet.** This page holds one part so far: the questions asked by an AI client, for [#66](https://github.com/objectstack-ai/hothr/issues/66). The
acceptance itself is [#67](https://github.com/objectstack-ai/hothr/issues/67).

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

### What was not verified

- **The transcripts are not public.** They stay with the session that ran them, so this page cannot be checked against them.
- **The reading was not blind.** One session, which built none of the figures, read all 60 answers, and it knew the expected ones.
- An assistant that was signed in through the browser: it reads no leave until [objectstack#48389](https://github.com/objectstack-ai/objectstack/issues/48389) is decided.
- Other models and clients, and a client that sends a language. The version of PostgreSQL is not in the record.
