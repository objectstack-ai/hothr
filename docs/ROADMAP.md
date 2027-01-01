# Roadmap

What is built, in which order. The rules for the work are in [AGENTS.md](../AGENTS.md).

| | What | State |
| --- | --- | --- |
| 1 | **Travel and expenses**, copied from HotCRM 7.2.0 with its tests | done in the first pull request |
| 2 | **Employee record** in the base package: also for people who have no account; private fields (identity number, address, bank account) with rights of their own; a position for HR that reads no expenses | needs a design |
| 3 | **Expenses filed for someone else**, such as a worker with no account: neither the one who files nor the one who spent may approve | needs a design |
| 4 | **Leave**, and checklists for joining and leaving | later version |
| 5 | **Expense figures and asking an AI for them**: ten measures with one definition each, and 20 questions with known answers. Does not wait for 2 to 4 | [design](phases/05/design.md), agreed |

## Releases

**Decided** by the product owner on 2027-01-01 at 15:40 UTC, on a decision card, by choosing 「按建议，先做请假」: 1.0 is phases 1 to 3, leave comes next, and the checklists for joining and leaving
after it. 1.0 waits neither for the acceptance of asking an AI nor for receipts that are locked after approval (objectstack#47668).

**Proposed, not agreed:** the numbers 1.1 to 1.3, everything about 1.3, what the table calls proposed in 1.2, and the list below it. Where it comes from: the
[comparison with other systems](phases/comparison.md), and walking through the app as its users.

| Release | What | Why at this place |
| --- | --- | --- |
| **1.0** | Phases 1 to 3, the expense figures of phase 5, and the cards #54 to #59 | Somebody travels and is paid back, and so is a worker without an account. Released when the acceptance of the three phases lists nothing as failed |
| **1.1** | Leave, as agreed in [#63](https://github.com/objectstack-ai/hothr/pull/63). The three changes of the comparison are decided on their own | Every employee uses it |
| **1.2** | Checklists for joining and leaving, a planned last day. Proposed besides: a notice before a contract or a probation ends, who still reports to somebody who leaves, and the approved leave after their last day | HR uses it, a few times a month. The last point shows only where leave is switched on |
| **1.3** | Expenses, second round: the original amount and currency of an expense. To be decided in its design: a sign for an expense over a limit, and sending one expense back. Both would reverse an earlier decision | Useful, and nobody is stopped without it. The original amount is missed first by who travels abroad. The other two change how a report is approved, so they come when 1.0 has been in use for a while |

1.2 and 1.3 each need a design that the product owner agrees to.

**Only when a customer asks:** annual leave by years of service (first in line), carried days that expire, a sign when a medical note is missing, leave in hours, money paid in
advance, mileage and daily allowances, paid reports into accounting software, approved expenses into HotPSA. The department stored on a report comes before a
dashboard ([phase 5](phases/05/design.md)).

Not planned: payroll, social insurance and income tax, attendance devices, recruiting, performance reviews.

## Open

- Whether the one who approves may also mark a report paid. Today both finance positions may mark a report paid, as in HotCRM.
- Moving the expenses of a customer from HotCRM. The platform cannot rename an object, and attachments and approval history are kept by object name.
