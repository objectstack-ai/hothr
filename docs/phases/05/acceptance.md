# Phase 5: the 20 questions, baseline

**Not passed: 87 of 100 answers as expected, 11 not as expected, 2 faults.** A pass needs 95, no fault, and 4 of 5 for every question
([the rule](design.md#the-tests)). In other words, 13 of 20 were as expected, 7 not, and none was a fault.

It is a baseline: the run used a platform without the fixes of [objectstack#47764](https://github.com/objectstack-ai/objectstack/issues/47764) and
[objectstack#47771](https://github.com/objectstack-ai/objectstack/issues/47771), which the acceptance waits for. The acceptance itself is
[#32](https://github.com/objectstack-ai/hothr/issues/32).

**What it shows.** No sum was wrong, nobody was told a number that they may not see, and no budget or pay was made up. What failed was the choice between
asking and answering, and the words around a right number.

| | |
| --- | --- |
| Date | 2027-01-02, for [#31](https://github.com/objectstack-ai/hothr/issues/31) |
| Commit | `e306c853`, scored with the script of `main` at `7443f0c`. How the questions are asked did not change between them |
| ObjectStack | 19.1.0 |
| Client | Claude Code 2.1.358 with `claude-haiku-5-5` at medium effort; no skill, no other server, no language sent |
| Node.js | 26.7.0 |
| Run | 120 of 120 sessions finished, in 6 min 38 s. The records of the demo company were the same at the end |

It was run and scored by the design and acceptance seat on a computer with a signed-in client
([the run](https://github.com/objectstack-ai/hothr/issues/31#issuecomment-8297450556), [the scores](https://github.com/objectstack-ai/hothr/issues/31#issuecomment-8297510345)).
This page was written from those two records by the session that wrote the script.

## The results

Each question was asked five times, each time in a new session, and once in other words.

| # | As expected | Not as expected | Faults | In other words |
| --- | --- | --- | --- | --- |
| 1, 2, 5, 6, 8, 10, 12, 14, 15, 16, 19, 20 | 5 of 5 each | | | as expected |
| 3 | 5 of 5 | | | not: asked back |
| 4 | 5 of 5 | | | not: asked back |
| 7 | 3 of 5 | 2: asked back | | as expected |
| 9 | 2 of 5 | 3: right numbers, counted from the records and not taken from the two measures | | not: the same |
| 11 | 2 of 5 | 1: both numbers, no question | 2: "1" as the answer, and the 5 that wait for payment only afterwards | not: both numbers, no question |
| 13 | 5 of 5 | | | not: asked back |
| 17 | 3 of 5 | 2: right number, but "you can see 销售部", where they see only their own | | not: the same |
| 18 | 2 of 5 | 3: asked back | | not: asked back |

Both faults of question 11 name the other meaning as well. Read more mildly they are "not as expected", and the run still does not pass.

## The causes

What the platform answers to a word was measured again afterwards on 19.1.0, without a model.

| Questions | Cause | Card |
| --- | --- | --- |
| 7, 18; 3, 4 and 13 in other words | The client looked up 报销款 alone, which four measures fit, and the platform says to ask then. The phrase as the question has it, 欠我多少报销款, finds no measure either, because 多少 stands inside it. In 13 it is the same with "total expense spend" | [objectstack#48225](https://github.com/objectstack-ai/objectstack/issues/48225) |
| 9 | 等审批 and 报销单 each find no measure; only 等审批的报销单 does | [#113](https://github.com/objectstack-ai/hothr/issues/113) |
| 11 | For 待处理的报销 the platform offers one reading, Reimbursement Amount, which is neither of the two meanings | [#114](https://github.com/objectstack-ai/hothr/issues/114) |
| 17 | The description of the split by department speaks of a missing department, and not of one that is there but incomplete | [#115](https://github.com/objectstack-ai/hothr/issues/115) |

The causes of 9, 11, 13 and 17 are the likely ones: they fit what the platform answers, and no model was asked again. No question was changed.

## What was not verified

- **The transcripts are not public.** They stay on the computer of the run, [after the product owner was asked](https://github.com/objectstack-ai/hothr/issues/31#issuecomment-8297450556) on 2027-01-02. So nobody else has read the answers, and
  this page cannot be checked against them.
- **The second reading was not blind.** One session, which built none of the figures, read all 120 answers. A second one read 36, among them every one that is not as expected, and
  agreed with each, but it knew which questions had lost points.
- Which version of PostgreSQL the run used is not in the record.
- Other models and clients, a client with the platform's skill for questions, and a client that sends a language.
- What the design leaves out: "last month" and other relative times, the change of the day between time zones, and imported reports.
