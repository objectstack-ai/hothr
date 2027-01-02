---
title: Leave — Asking for It
description: What remains, asking for leave, papers such as a medical note, and taking a request back or cancelling it.
order: 1
sources:
  - object:hr_leave_request
  - object:hr_leave_balance
  - object:hr_leave_document
---

# Leave — Asking for It

For everyone with an account. For a worker without one, HR enters the leave.

## What remains

Open **Leave Balances** in the **HR** app. **My Balances** shows the leave year of today: **Remaining** is what you can still ask for. Days that wait for
approval are taken off already. **Note** says why your number differs from others, if HR wrote something there.

Other years are under **My Balances, All Years**. What remains of a year that is over is not days to take. If your company lets you keep some of them, HR enters them as
**Carried Over** in the next year.

Types that take from no balance, as a rule sick leave, are not in this list.

## Asking

1. Open **Leave Requests** and choose **New Leave Request**.
2. Choose the **Leave Type** and the **First Day** and **Last Day**. For half a day, tick **Starts at Midday** or **Ends at Midday**. **Employee** stays empty: it is you.
3. Save. **Days** now says how many days this takes.
4. Choose **Submit**. Until then nobody else is asked.

Your manager decides, and you get a notice. If it is rejected, **Reason for Rejection** says why: choose **Back to Draft**, change it and submit it again.

**A request is refused when**

- more days are asked for than remain. The message says how many remain;
- it overlaps other leave of yours that waits or is approved;
- it goes over the end of a leave year, and the type takes from a balance. Make two requests, one for each year;
- nothing is granted for that year yet: ask HR;
- the working calendar does not go that far: ask an administrator;
- it lies before the day you joined or after your last day.

You can ask for days that are over, such as sick leave. To stay away longer, ask for the further days in another request.

## A medical note or another paper

On the page of your leave, open the tab **Documents** and choose **New**. Say what it is, and add the file. You can do this before or after you submit.
Once you submitted, only HR changes or removes a paper.

**Your manager does not see the papers.** You, HR and the administrators do. Put nothing into **Note** of the request that only HR should know: your manager reads that note. See
[Leave — Who Reads What](./hr_leave_who_reads.md).

## Taking it back

- **While it waits:** choose **Recall** on its page. It goes back to **Draft**.
- **Approved, before the first day:** choose **Cancel Leave**, under the three dots on its page. The days go back to your balance, and your manager gets a notice.
- **From the first day on:** ask HR. If you come back sooner, HR ends the leave early, and the days that are left go back.

**When nobody was asked**, because the server stopped as you submitted, the request goes back to **Draft** within about ten minutes, and you get a notice. Submit it again.

## With an AI assistant

Leave is open only to an assistant that holds your API key. See [Leave — Figures and Asking an AI](./hr_leave_figures.md) for how to give it one.

- **With your key**, it can prepare a request and tell you how many days you have left. It acts with all of your rights, so it can also send and cancel requests in
  your name. If you want to send them yourself with **Submit**, tell it so.
- **Signed in through the browser**, it reads no leave and prepares no request. Ask for leave in HotHR yourself.
