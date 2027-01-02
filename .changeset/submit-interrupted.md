---
"hothr": minor
---

An expense report or travel request whose submitting was interrupted no longer waits for nobody.

- **It goes back to Draft by itself, and its owner gets a notice** in their own language, with its number. This happens when the server stops while somebody submits: the record was saved, and nobody was asked to approve it. HotHR looks every five minutes, and leaves alone what changed in the last five. Nothing is approved and nobody is asked by this; the owner chooses Submit again. Reports and requests that are in this state already are moved too, after the update.
- **Back to Draft on a submitted report or request** works once five minutes have passed since its last change, for an administrator too. Until then, and while its approval is open or being decided, it stays as it is, and the message says so. Recall is the way back from an open approval, as before.
- Whoever changes such a report or request is told that nobody has been asked to approve it, and to choose Back to Draft first.
