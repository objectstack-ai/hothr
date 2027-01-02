---
"hothr": minor
---

Two typing mistakes in an expense are now refused, and the message says in the person's language what to enter. This holds for a worker's expense, an import, an integration and an assistant too.

- **An Amount of 0.** The smallest amount is 0.01.
- **A Date in the future.** Something paid in advance, such as a hotel, has the day on which it was paid. The server does not know each person's time zone, so it accepts any date that has already begun somewhere in the world: for part of the day, that includes tomorrow's date.

Only a new or changed value is checked. An expense that already has an amount of 0 or a future date can still be changed otherwise and submitted, so look for such expenses in **All Expenses** and have them corrected. An integration that creates expenses ahead of their date has to send the day of payment.
