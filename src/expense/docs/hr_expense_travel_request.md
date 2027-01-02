---
title: Travel Requests — Asking Before a Trip
description: Asking before a trip, who approves it, and what happens to the plan once it is approved.
order: 2
# sources: the objects this doc documents. Build ignores unknown frontmatter keys.
sources:
  - object:hr_expense_request
  - object:hr_expense_request_line
---

# Travel Requests — Asking Before a Trip

For everyone who travels for the company, and their managers. A travel
request says where you are going, when, why, and roughly how much it will
cost, before any money is spent. Your manager says yes or no.

A travel request is optional: you can record and submit an expense without
one.

## Filing a request

Open **Travel Requests** in the **HR** app and choose **New**. Four
values are required: the **Purpose**, the **Destination**, the **Start Date**
and **End Date**, and the **Estimated Amount**. **Days** counts both dates.

The **Estimated Amount** is one total for the whole trip, in your
organization's currency, whoever pays for each part. Name the **Customer** if
the trip is for a customer. Write
the plan in **Itinerary** and anything else in **Notes**; attach files in the
**Attachments** tab.

**Source** says how the record arrived: typed by a person, written by an
assistant, or imported. **Review Notes** is where an assistant or a rule writes
what it found, for the approver to read. Neither decides anything.

## Itinerary lines

A trip with several legs is easier to book, and to check, leg by leg. On the
request's page, under **Itinerary Lines**, choose **New** for each leg: its
**Kind** (Flight, Train, Car, Hotel or Other), **From** and **To**, the
**Start Date**, the **End Date** (for a hotel, the day you check out) and any
**Details**, such as a seat or a hotel you prefer. The legs are listed in the
order of the trip.

A leg has no amount: the request's **Estimated Amount** is the one total.
Lines are optional; a request with none is complete.

Once the trip is booked, write the confirmation into the leg's **Booking
Reference**. You or an assistant working for you can write it, also after
approval; your approver only reads it.

## Who approves it

Choose **Submit**. Your **manager** decides, the manager on your user record;
with no manager there, the **Finance Managers**.

One person decides, under **Approvals** on their home page. There is one
step only: finance does not approve a travel request, it checks the money on
the expenses afterwards.

The approver is written into **Approver** when you submit, and the request
appears under **Approvals** on their home page; one sent to the Finance
Managers leaves **Approver** blank and is under the Approvals of each of them. When the step is reassigned to
someone else, that person becomes the **Approver** and can open the request. Only the
traveler submits a request. The approver reads it and cannot change it, and no
longer opens it once it is back in **Draft**. Nobody approves their own, and
nobody sets **Approved** or **Rejected** by hand.

**A one-person organization.** Nobody approves a request they submitted, an
administrator included, so a request needs a second user who can approve it:
your manager, a Finance Manager or an administrator. Until that person
has been added, a submitted request waits in **Submitted** and nobody can
decide it: **Recall** it on its page, and submit it again once they have been added.

```metadata
type: state_machine
object: hr_expense_request
name: expense_request_status_progression
```

- While it waits, the request is locked. You can **Recall** it on its
  page, or from **Approvals** on your home page, in the tab **Submitted by me**; it goes back
  to **Draft**.
- **Rejected** sends it back, with what the approver wrote under **Reason for
  Rejection** on the request. Choose **Back to Draft**, change the plan and submit
  it again. The button is at the top of the page, or at the bottom on a phone.
- Whoever can open the request, finance included, reads the reason. It is emptied
  when the request is sent again; the old words stay in the history, and the next
  approval page shows them as the earlier value.
- **When an approval was interrupted**, for example because the server stopped as you submitted or
  as somebody approved, it does not finish. Within about ten minutes the request goes back to **Draft**
  by itself, and you get a notice: open it and choose **Submit** again. You can also choose **Back to Draft**
  yourself, once five minutes have passed since the last change. Once the approval is open,
  **Recall** is the way back.

## After approval

The approval was given for the plan, so once a request is **Approved** its
**Purpose**, **Destination**, dates and **Estimated Amount** no
longer change. The same goes for its legs: from the moment you submit, a leg's
kind, places, dates and details are held, and no leg can be added or removed;
only the **Booking Reference** still takes a value, and not while the request
waits for approval: then every leg is held, its booking reference included,
until the approval is decided. To change the plan, choose **Cancel Trip** and
file a new request.

- **Cancel Trip**: the trip is not happening, or not as planned. The request becomes
  **Cancelled**. Once one of its expense reports is paid, it can no longer be cancelled: choose
  **Close Trip**, also when you broke the trip off. A report that you made before you cancelled
  can still be approved and paid, such as a ticket that is not refunded, also when you recalled
  it and send it again. It says **Trip Cancelled**, see *A cancelled trip* below.
- **Close Trip**: the trip is over, and the request becomes **Closed**. You rarely need it, see
  *Reporting the trip's expenses*.

Both are under the three dots on the request's page, and ask first. **Cancelled** is
final. A **Closed** request still takes a late expense, which sets it back to
**Approved**. Nobody can do that by hand, an administrator included; only an administrator who
takes a wrong payment back opens the request which that payment closed.

**Nobody decides their own trip, administrators included.** An administrator can set the status of somebody else's
request through the API, to repair one whose approval cannot run, but not of their own. Once a request is
sent, nobody gives it to another traveler.

Only a **Draft** request can be deleted. Once it is sent it stays on record,
with its approval and its expense reports: to call off an approved trip,
choose **Cancel Trip**. A rejected request goes back to **Draft** first. An
administrator can delete a submitted request whose approval did not open.

**Cancel Trip** and **Close Trip** are buttons for the traveler only. An administrator
can cancel or close somebody else's trip through the API, and on no page.

## Reporting the trip's expenses

When you send the trip's expenses for reimbursement, choose **Submit for a
Trip** and pick this request (see *Expenses — Submitting for
reimbursement*). The request then reads its spending against the estimate:

- **Reported Amount**: the totals of its expense reports that are submitted,
  approved or paid. A draft or rejected report is counted once it is sent
  again.
- **Difference from Estimate**: reported minus estimated, so above zero is
  over the estimate. **Over the Estimate** is ticked when it is.
- Its **Expense Reports** are listed on its page.

Each of those reports shows its approver the same figures under **Travel
Request**: the trip's estimate, what has been reported for the trip, and
whether that is over the estimate. Being over is a sign for the approver,
not a block: the report can still be approved.

When an expense accountant marks a report paid, the trip's **End Date** has passed and
no other report of the request is still draft, submitted or approved, the request
becomes **Closed** by itself. If you report the ticket before the trip, the
request stays **Approved** once it is paid, for the hotel and the taxi.

- **A late expense.** **Submit for a Trip** also offers your **Closed** requests.
  Choosing one sets it back to **Approved**, and the payment closes it again. A
  cancelled request takes no new report, and is not offered.
- **A cancelled trip.** The reports that were made before the trip was cancelled go on as any
  other, and none is held back. Each says **Trip Cancelled** under **Travel Request**: you read it before you send a recalled
  one again, your approver before they decide, and the expense accountant before they pay. It
  means that none of the trip's reports was paid **when it was cancelled**. One can be paid
  afterwards, and the request stays **Cancelled**.
- **A payment marked by mistake.** When an administrator takes it back, a request that a payment
  closed is **Approved** again, also when another of its reports was paid later: one of them is
  unpaid. The right payment closes it again. A request that somebody closed with **Close Trip**
  stays **Closed**, and so does one that a payment closed before HotHR recorded that.
- **When the end date has passed.** HotHR does not know your time zone, so it waits
  until the day is over everywhere in the world: until 20:00 on the next day in China,
  21:00 in Japan, and 13:00 in Spain, 14:00 in summer.
- **A request that stays Approved.** Only a payment closes a request by itself. If all
  its reports were paid before then, or a late report was rejected or deleted, it
  stays **Approved**. Choose **Close Trip** when nothing more will come.

## Who sees what

You see your own requests, and the ones you are asked to approve. Finance sees
every request in the view **All Travel Requests** and can change none that is not
theirs. Only finance can export the list: see
[Recording and Reports](./hr_expense_recording.md).
