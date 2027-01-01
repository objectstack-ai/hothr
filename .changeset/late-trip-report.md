---
"hothr": minor
---

A trip closes only after its end date, and still takes a late expense.

- **A ticket paid before the trip no longer closes it.** A travel request closes by itself when its last open report is paid and its end date has passed, so the hotel and the taxi count against the same estimate. HotHR does not know the traveler's time zone: the end date has passed at 12:00 UTC on the day after it, which is 20:00 in China, 21:00 in Japan and 13:00 in Spain (14:00 in summer).
- **Submit for a Trip also offers the traveler's Closed requests.** Choosing one sets it back to Approved, and the next payment closes it again. Nobody can do that by hand, an administrator included, and a Cancelled request stays final. Trips that closed too early before this update take their later expenses the same way.
- A request stays Approved when all its reports were paid before its end date, or when a late report is rejected or deleted. Its traveler closes it with the button; nothing closes it overnight.
- **Close is now Close Trip**, says what closing does and asks first.
- Only an administrator can create a travel request as Closed, through the API or an import.
