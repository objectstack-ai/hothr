---
title: Before You Start — The Working Calendar
description: For administrators. Which days your company works, its holidays and make-up workdays. Without it, no leave in working days can be sent.
order: 0
# sources: the objects this doc documents. Build ignores unknown frontmatter keys.
sources:
  - object:hr_leave_request
---

# Before You Start — The Working Calendar

For administrators. HotHR counts the days of a leave for everybody, without weekends and holidays. So it has to know
which days your company works. It brings no calendar and no holidays of any country: enter yours first.

Only an administrator can do this. HR can't.

## The calendar

1. Open **Setup** → **Company Settings** → **Working Calendars** and choose **New Working Calendar**.
2. Give it a **Code**, such as `company`, and a **Name**. Check the **Time Zone**.
3. Tick **Default**. HotHR counts by the default calendar and by no other.
4. **Maintained From** and **Maintained Through** say for which days the holidays are entered. Leave is counted only within them.
5. Choose **Fill standard week** for Monday to Friday, or enter the working hours of each day, such as `09:00-18:00`. A day left
   empty is a day off. A day with any hours counts as a whole day, also a Saturday morning.

## Holidays and make-up workdays

Open **Setup** → **Company Settings** → **Holidays & Workday Swaps** and choose **New Holiday or Workday Swap** for each day. A holiday is
a **Day Off**. A Saturday that is worked instead is a **Working Day**, with its hours under **Periods**.

For a whole year, import a file with **Import / Export** → **Import**. The columns are named as on the screen, in your language:

| Calendar | Date | Kind | Periods |
| --- | --- | --- | --- |
| Company | 2027-10-01 | Day Off | |
| Company | 2027-10-09 | Working Day | 09:00-18:00 |

## Every year

Enter the holidays of the next year, and only then move **Maintained Through** to its end. Do it early: until then, leave that
reaches into the next year is saved and can't be sent, and the message names the last day of the calendar. With the last day moved first,
the holidays would be counted as days of leave.

A holiday that you enter later changes no leave that was sent. Tell HR: see *A holiday that is announced late* in
[Leave — For HR](./hr_leave_for_hr.md).

## What one calendar can't do

- **Everybody is counted by the same calendar.** If some of your people have other holidays, because they work in another country or
  another state, use leave in HotHR only for those of the default calendar.
- **Part-time weeks are not known.** Somebody who works three days a week and is away for a whole week is charged five days. If HR grants them fewer days
  because they work fewer days, that counts against them twice. Grant such a person the days of a full week, or enter their leave only for
  the days that they work.
- **A type that counts calendar days** needs no calendar.

## The day on which a leave begins

From the first day of a leave on, only HR or an administrator can cancel it. That day begins at midnight in the time zone of your company:
**Setup** → **Company Settings** → **Language & Region** → **Default timezone**. It is UTC until you change it.

## Next

Give the position **HR** to whoever keeps leave, if nobody has it yet. HR then chooses the leave types and grants the days:
[Leave — For HR](./hr_leave_for_hr.md).
