---
"hothr": minor
---

A rejected expense report or travel request says why on its page, and its approver reads the right amount for the trip.

- **Over the Trip Estimate is right when the approver is asked.** The report being approved is counted from the start. Before, the approval page said No for a report that was over, with a mark that the value had changed. A report that is waiting for approval while this update is installed keeps its old copy.
- **Reason for Rejection** stands on a rejected report and on a rejected travel request. Whoever can open the report or request, finance included, reads the reason. Sending it again empties the field; the old words stay in the history and show as the earlier value on the next approval page. Those rejected before this update do not show it; their reason is still in the **Approvals** tab.
- **Back to Draft** is the button of a rejected report and, new, of a rejected travel request: at the top of the page, or at the bottom on a phone. It is also there for a submitted one whose approval did not open, for example because the server stopped: choose it and submit again.
- **Status can no longer be picked** in the forms and on the page of a report or travel request, by an administrator either. The buttons and the approval set it. An administrator can delete a report or travel request whose approval did not open, and can still set a status through the API. To cancel or close somebody else's trip, the API is the only way left.
