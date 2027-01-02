---
"hothr": minor
---

An expense report or travel request whose approval was interrupted no longer waits for nobody.

- **It goes back to Draft by itself, and its owner gets a notice** in their own language, with its number. This happens when the server stops while somebody submits, so that nobody is asked to approve, or while somebody approves, so that the approval does not go on. HotHR looks every five minutes, and leaves alone what changed in the last five. This approves nothing and asks nobody; the owner chooses Submit again. Reports and requests that are in this state already are moved too, after the update.
- **Back to Draft on a submitted report or request** works once five minutes have passed since its last change, for an administrator too. Until then, and while its approval is open or being decided, it stays as it is, and the message says so. Recall is the way back from an open approval, as before.
- Whoever changes such a report or request is told that its approval is not under way, and to choose Back to Draft first.
- For administrators: this runs as scheduled work, which is on by default. On a server with `OS_AUTOMATION_SCHEDULED_WORK_ENABLED=false` nothing moves by itself; the owner or an administrator chooses Back to Draft.
