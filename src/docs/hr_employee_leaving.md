---
title: Contracts, Leaving and Old Data
description: For HR and administrators. What a deletion does not reach, how long to keep the data of somebody who left, and the notices before a contract, a probation or a last day.
order: 3
sources:
  - object:hr_employee
  - object:hr_setting
---

# Contracts, Leaving and Old Data

For HR and administrators.

## What a deletion does not reach

Know this before you tell somebody that their data is gone. When you delete private details, a bank account, a checklist or a medical paper, it is off the screens at once. Old values stay in four places:

| Where | For how long | Who still reads it |
| --- | --- | --- |
| The **recycle bin** | 30 days, unless your server is set otherwise | HR, who can restore it, and administrators |
| The **recent activity** | 14 days | nobody in HotHR, unless the record is restored. It is still in the database |
| The system's **audit log** | **without end**, unless your server has an archive: then it is moved there after 90 days | administrators, with old values such as a former address |
| **Backups** of the server | as long as your company keeps them | whoever looks after the server |

HotHR as it is delivered sets up no archive, so the audit log is kept for good. If your law asks that data is really gone by a certain day, speak with whoever runs the server before you rely on a deletion.

What you gave to an AI service, exported to Excel or sent by email is outside HotHR, and no deletion here reaches it.

## How long to keep data

HotHR knows no law of any country, and **deletes nothing by itself**. How long you must or may keep data after somebody left differs by country, and by kind of paper. Ask your legal adviser, and then:

1. Open **HR Settings** and enter the months in **Keep Data for (Months)**. It is empty at first, and nobody is told anything until you fill it.
2. Everybody who leaves gets a **Keep Data Until**: the last day plus these months. Those who had left before get theirs in the next night, and HR can then get many notices at once.
3. For one person, such as in a dispute, change **Keep Data Until** on their record. Another number in the settings changes no day that is there.

When the day is over, HR gets a notice, and again about every three months until somebody has looked. The view **Data to Review** under **Employee Records** lists them all. For each:

1. Delete what you need no longer: the private details, the bank account, the checklists, and the medical papers.
2. Enter **Data Reviewed On**. The person leaves the list, and no further notice comes.

**The employee record stays** when there are expenses or leave, because these name it. They stay too, with the type of a leave and its note. You don't have to wait for the day: a bank account can go as soon as everything is paid.

## Before a contract or a probation ends

Enter **Contract Ends On** and **Probation Ends On** on the employee record. HR and the manager get a notice twice:

- 60 days before a contract ends and 30 days before a probation does. Change both in **HR Settings**, from 8 to 90 days. 0 switches the first notice off.
- 7 days before, always.

Another date starts again. A date that you enter late is told in the next night. Once a **Planned Last Day** is entered that is not later than the date, no more notices come, because it is decided. A manager who holds a finance position may not read these dates and is not told.

## Who depends on somebody who leaves

When you enter or change a **Planned Last Day**, HR gets a notice at once with the people who report to this person, and the workers whose expenses they file. Without any, there is none. Administrators get it seven days before the day. Then:

- **Name another filer** for each of these workers.
- **Ask an administrator for another manager** for the others.

What else happens on the last day is under *Somebody leaves* in [For HR and Administrators](./hr_employee_keeping.md).
