---
"hothr": minor
---

Three things are now refused in the expense module, for a person, an import and an integration alike, and the message says why in the person's language:

- **An amount with more than two decimals.** 33.33 is saved, 10.999 is not. Only a new or changed amount is checked: an expense that already has more decimals can still be edited and submitted.
- **An expense with no Paid By.** It stays Employee unless Company is chosen, and can no longer be cleared. Before, a cleared one dropped out of To Pay Back. In an import file, give the column a value or leave the column out.
- **A Paid On date in the future**, in Mark as Paid. The server does not know each person's time zone, so it accepts any date that has already begun somewhere in the world: for part of the day, that includes tomorrow's date.
