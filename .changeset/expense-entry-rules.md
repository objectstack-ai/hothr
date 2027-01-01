---
"hothr": minor
---

Three things are now refused in the expense module, and the message says why in the person's language. The first two hold for an import and an integration too.

- **An amount with more than two decimals.** 33.33 is saved, 10.999 is not. Only a new or changed amount is checked: an expense that already has more decimals can still be submitted, and edited in the list or on its page. Its **Edit** form asks for a corrected amount first, as it did before.
- **An expense with no Paid By.** It stays Employee unless Company is chosen, and can no longer be cleared. Before, a cleared one dropped out of To Pay Back. In an import, an empty Paid By cell makes a new expense the employee's and leaves an existing one as it is. An older expense whose Paid By is empty and that is already on a report stays out of To Pay Back, so look for expenses with an empty Paid By.
- **A Paid On date in the future**, in Mark as Paid. The server does not know each person's time zone, so it accepts any date that has already begun somewhere in the world: for part of the day, that includes tomorrow's date.
