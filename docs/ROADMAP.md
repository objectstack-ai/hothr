# Roadmap

What is built, in which order. The rules for the work are in [AGENTS.md](../AGENTS.md).

| | What | State |
| --- | --- | --- |
| 1 | **Travel and expenses**, copied from HotCRM 7.2.0 with its tests | done in the first pull request |
| 2 | **Employee record** in the base package: also for people who have no account; private fields (identity number, address, bank account) with rights of their own; a position for HR that reads no expenses | [designed](phases/02/design.md), built and [accepted](phases/02/acceptance.md) |
| 3 | **Expenses filed for someone else**, such as a worker with no account: neither the one who files nor the one who spent may approve | [designed](phases/03/design.md), built and [accepted](phases/03/acceptance.md) |
| 4 | **Leave**: requests, balances, approval, who is away | [design](phases/04/design.md) agreed on 2027-01-02. Developed on a branch of its own since 2027-01-02, merged after 0.1, which contains 1 to 3 |
| 5 | **Expense figures and asking an AI for them**: ten measures with one definition each, and 20 questions with known answers. Does not wait for 2 to 4 | [design](phases/05/design.md), agreed, and built. A [first run](phases/05/acceptance.md) of the questions did not pass; the acceptance waits for a platform release |
| 6 | **Joining and leaving**: checklists, a planned last day, notices before a contract or a probation ends and when data is to be deleted | [design](phases/06/design.md) agreed on 2027-01-02. Developed once the code of leave is done, merged after 0.2 |

Not planned: payroll, social insurance and income tax, attendance devices, recruiting, performance reviews.

## Open

- Moving the expenses of a customer from HotCRM. The platform cannot rename an object, and attachments and approval history are kept by object name.
