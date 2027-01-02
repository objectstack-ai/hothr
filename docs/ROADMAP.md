# Roadmap

What is built, in which order. The rules for the work are in [AGENTS.md](../AGENTS.md).

| | What | State |
| --- | --- | --- |
| 1 | **Travel and expenses**, copied from HotCRM 7.2.0 with its tests | built and [accepted](https://github.com/objectstack-ai/hothr/issues/62#issuecomment-8301088489) on 2027-01-02 |
| 2 | **Employee record** in the base package: also for people who have no account; private fields (identity number, address, bank account) with rights of their own; a position for HR that reads no expenses | [designed](phases/02/design.md), built and [accepted](phases/02/acceptance.md) |
| 3 | **Expenses filed for someone else**, such as a worker with no account: neither the one who files nor the one who spent may approve | [designed](phases/03/design.md), built and [accepted](phases/03/acceptance.md) |
| 4 | **Leave**: requests, balances, approval, who is away | [designed](phases/04/design.md), built and [accepted](phases/04/acceptance.md). The [questions to an AI](phases/04/acceptance.md#asked-by-claude-haiku) did not pass in a first run, and are asked again on a later platform release |
| 5 | **Expense figures and asking an AI for them**: ten measures with one definition each, and 20 questions with known answers. Does not wait for 2 to 4 | [design](phases/05/design.md), agreed, and built. A [first run](phases/05/acceptance.md) of the questions did not pass; the acceptance waits for a platform release |
| 6 | **Joining and leaving**: checklists, a planned last day, notices before a contract or a probation ends and when data is to be deleted | [design](phases/06/design.md) agreed on 2027-01-02. Developed once the code of leave is done, merged after 0.2 |

## Releases

**Decided** by the product owner on 2027-01-01 at 15:40 UTC: 0.1 is phases 1 to 3, leave comes next, and the checklists for joining and leaving
after it. The first release waits neither for the acceptance of asking an AI nor for receipts that are locked after approval (objectstack#47668).

**Agreed** by the product owner on 2027-01-02 at 00:21 UTC: the releases below. Where they come from: the
[comparison with other systems](phases/comparison.md), and walking through the app as its users.

| Release | What | Why at this place |
| --- | --- | --- |
| **0.1** | Phases 1 to 3, the expense figures of phase 5, the cards #54 to #59, and what companies in other countries need: the company sets the amount from which finance decides, the original amount and currency of an expense, a manual that begins with the currency. [0.1.0](https://github.com/objectstack-ai/hothr/releases/tag/v0.1.0) was released on 2027-01-02 | Somebody travels and is paid back, and so is a worker without an account. Released when the acceptance of the three phases lists nothing as failed |
| **0.2** | Leave, as agreed in [#63](https://github.com/objectstack-ai/hothr/pull/63), with the three changes of the comparison | Every employee uses it |
| **0.3** | Checklists for joining and leaving, a planned last day, a notice before a contract or a probation ends, who still reports to somebody who leaves, the approved leave after their last day, and a notice when the data of somebody who left is to be deleted | HR uses it, a few times a month. What is about leave shows only where leave is switched on |
| **0.4** | Expenses, second round: an optional tax amount. To be decided in its design: a sign for an expense over a limit, and sending one expense back. Both would reverse an earlier decision | Useful, and nobody is stopped without it. It changes how a report is approved, so it comes when 0.1 has been in use for a while |

**The first release is 0.1**, not 1.0, as the product owner decided on 2027-01-02 at 00:35 UTC. What was agreed as 1.0 to 1.3 is 0.1 to 0.4 here, with the same content and order.

**For companies in any country**: HotHR has to serve companies all over the world, as the product owner said on 2027-01-02 at 00:21 UTC. At 00:35 UTC the product owner decided
that all the additions proposed for this go into 0.1, 0.3 and 0.4. The rules are in the
[comparison](phases/comparison.md#customers-in-any-country).

0.3 and 0.4 each need a design that the product owner agrees to.

**Only when a customer asks:** annual leave by years of service (first in line), carried days that expire, a sign when a medical note is missing, leave in hours, money paid in
advance, mileage and daily allowances, paid reports into accounting software, approved expenses into HotPSA. The department stored on a report comes before a
dashboard ([phase 5](phases/05/design.md)).

**Once the platform can do it:** a working calendar on the employee record, for companies with offices in several countries and for people who work part of the week (objectstack#48124); the
decimals of the company's currency (objectstack#48129).

Not planned: payroll, social insurance and income tax, attendance devices, recruiting, performance reviews.

## Open

- Moving the expenses of a customer from HotCRM. The platform cannot rename an object, and attachments and approval history are kept by object name.
