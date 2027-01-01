---
"hothr": patch
---

An expense that is submitted twice at the same moment, from two open tabs for example, now lands on one report. The second click is refused with "Expense … is already on an expense report. Nothing was submitted." This holds for **Submit for Reimbursement** and **Submit for a Trip**, with PostgreSQL as the database.

Before, the second click could leave an empty Draft report in My Reports, or send the approver a report with no expense and a total of 0.00. Those reports are not removed by the update: the employee can delete an empty Draft, and an approver can reject an empty report that waits for them.

Three things follow from the same change:

- Somebody who changes or deletes an expense while one of these two buttons is submitting it is told that it is on a report. Before, the change could still go through on the report that was just sent. This does not cover the **Submit** button of a Draft report that already exists.
- Several expenses of one trip that are submitted separately at the same moment all go through. Before, one of them could fail and leave an empty Draft.
- An action or flow of your own that moves an expense straight from one report to another is refused. Clear the expense's report first.
