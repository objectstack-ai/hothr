---
title: Leave — For HR
description: Leave types, granting the days of a year, days carried over, importing balances, leave for workers without an account, and ending a leave early.
order: 3
sources:
  - object:hr_leave_type
  - object:hr_leave_balance
  - object:hr_leave_request
---

# Leave — For HR

An administrator enters the [working calendar](./hr_leave_calendar.md) first. Then it is your turn.

HotHR knows no law of any country. How many days somebody is entitled to, which types there are, and what happens to days that are left at the end of a year, is for
you to decide and enter.

## Leave types

Open **Leave Types**. Three examples are there: Annual Leave, Sick Leave and Personal Leave. Change them, switch them off or add your own, such as parental leave.

- **Takes from a Balance**: yes when days are granted and used up, as with annual leave. With no, people ask for as many days as they need.
- **Counted In**: **Working Days** leaves out weekends and holidays. **Calendar Days** counts every day, as is usual for parental leave, and has no half days.
- **What to Know** is shown to whoever asks, such as when you need a medical note.
- **The name is read by the manager and by a substitute.** Name a type so that it says no more than they need to know.

*Takes from a Balance* and *Counted In* can't be changed once somebody sent a request of the type. Switch the type off and make another.

## Granting the days of a year

1. Open **Leave Balances** and choose **Grant for a Year**.
2. Choose the type, the first day of the leave year under **From**, the **Days**, and the employment types, such as 10 days for full-time and another run with 5 for interns. A leave year
   lasts twelve months and can begin on any day, such as 1 April.
3. **Confirm**, and wait: for 200 people it takes some seconds, and up to half a minute.

A message says how many people got days, had some already, were left out by the employment type, or were left out because it is you. Then change the exceptions one by one.

**You can run it again at any time**: when somebody joined, or when a run was cut off. Whoever has days already keeps them.

**Nobody writes their own balance.** Another HR person or an administrator enters yours. If somebody entered a balance and later turns out to be that employee, because the **Account** was
filled in afterwards, the other HR people and the administrators get a notice.

## Importing balances

An import is the way when everybody has a leave year of their own, such as from the day they joined, and for a first list from another system.

1. Make an Excel file with the columns **Employee**, **Leave Type**, **From**, **Until**, **Granted**, **Carried Over** and **Note**, named as on your screen.
2. In **Leave Balances**, choose **Import / Export** → **Import**, pick the file and choose **Validate data** first.

- **An import names the employee by name.** When two people have the same name, **Validate data** names the row, and it isn't
  imported: enter their balances by hand.
- To change balances that are there, choose **Update existing** under **When a row matches an existing record**, and match on **Employee**, **Leave Type** and **From**. That way you can
  raise **Granted** every month, or lower **Carried Over** on the day it expires.
- A row for yourself is refused, and the others are saved.

**Export** is for HR and administrators. Finance can't export balances.

## Days from the year before

Nothing is carried over by itself. Enter the days as **Carried Over** in the balance of the new year, by hand or by import. They are taken off the old year at once, where you see them
under **Moved On**.

- It can't be more than what remains in the old year.
- With **Carried Over** entered first, **Granted** is empty until you run *Grant for a Year*.
- Somebody asks for a day of the old year after everything was moved: lower **Carried Over** first.

Employee, type and dates of a balance never change. Made by mistake, delete it and enter another; that works as long as nobody asked for leave from it.

## Leave for somebody else

Choose **New Leave Request**, name the **Employee**, save and **Submit**. This is how a worker without an account gets leave: their manager decides, or your own manager when the worker reports to
you. Tell the worker: HotHR can't.

## Changing approved leave

Both are under the three dots on the page of the leave.

- **Cancel Leave**: the whole leave, also after it began.
- **End Early**: somebody comes back sooner. Enter the new **Last Day**; the days go back, and the employee and the manager get a notice. At least half a day has to be left, otherwise cancel.
- To make a leave longer, enter a further request.
- Your own leave, once it has begun, is changed by another HR person or an administrator.

**A holiday that is announced late** changes no leave that was sent. For each approved leave over that day, choose **End Early** and keep the same last day: the days are counted
again. A request that still waits is recalled and sent again.

**Somebody leaves the company.** Cancel or shorten the leave that is approved for later. HotHR does not do it by itself. Leave after the **Last Day** on the employee record can't be sent any more.

An employee with leave or a balance can't be deleted.
