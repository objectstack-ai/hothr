# Roadmap

What is built, in which order. The rules for the work are in [AGENTS.md](../AGENTS.md).

| | What | State |
| --- | --- | --- |
| 1 | **Travel and expenses**, copied from HotCRM 7.2.0 with its tests | done in the first pull request |
| 2 | **Employee record** in the base package: also for people who have no account; private fields (identity number, address, bank account) with rights of their own; a position for HR that reads no expenses | needs a design |
| 3 | **Expenses filed for someone else**, such as a worker with no account: neither the one who files nor the one who spent may approve | needs a design |
| 4 | **Leave**, and checklists for joining and leaving | later version |
| 5 | **Expense figures and asking an AI for them**: nine measures with one definition each, and 20 questions with known answers. Does not wait for 2 to 4 | [design](phases/05/design.md), waits for the product owner |

Not planned: payroll, social insurance and income tax, attendance devices, recruiting, performance reviews.

## Open

- Whether the one who approves may also mark a report paid. Today both finance positions may mark a report paid, as in HotCRM.
- Moving the expenses of a customer from HotCRM. The platform cannot rename an object, and attachments and approval history are kept by object name.
