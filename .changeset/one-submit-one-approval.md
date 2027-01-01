---
"hothr": patch
---

An expense report or a travel request that is submitted twice at the same moment, by a double click for example, now waits for one approval. The second click is refused with "Expense report … has already been submitted and is waiting for approval. Recall it to change it." Before, the approver was asked twice. This holds with PostgreSQL as the database.

The same rule now covers everything else that two people, or one person in two tabs, do to one report at once: the second action is judged on what the first one left.

- **A Draft report that is submitted while its expense is deleted** is never sent empty. Either the expense stays on the sent report, or the submission is refused because the report has no expense.
- **A change to a report, a travel request or an expense in the moment it is submitted** is refused, and what was sent stays as it was sent. A title or an estimate that changed in that moment could open a second approval.
- **A draft that is deleted in the moment it is submitted** stays, and the answer says so. This holds for an administrator too, who can still delete the submitted report afterwards, to repair.
- **Mark as Paid** pressed twice at once keeps the first date and reference. The second one used to replace them.
- **Two reports of one trip** can be corrected, deleted, submitted and marked as paid at the same moment. Before, one of the two could fail with a message about the database.

Approvals that were opened twice before the update are not removed: recall or reject the one that is left.
