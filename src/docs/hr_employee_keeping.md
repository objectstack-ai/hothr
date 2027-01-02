---
title: Employee Records — For HR and Administrators
description: Giving the HR position, the first list from Excel, accounts, bank accounts, somebody who leaves, deleting and restoring, and what an AI assistant is handed.
order: 2
sources:
  - object:hr_employee
  - object:hr_employee_private
  - object:hr_employee_bank_account
---

# Employee Records — For HR and Administrators

## Who keeps the records

An administrator gives the position **HR** to the people who keep the records. They read and
change everybody's record, private details and bank account. Give it to somebody who
does not also approve or pay expenses: together, the two let one person change an
account and pay to it.

Nobody in HR writes their own bank account or fills in their own user as **Account**. Another
person in HR does, or for **Account** an administrator. With one person in HR, give the
position to somebody else for that moment; they can read everybody's private details
meanwhile.

HotHR counts as HR whoever has the position **HR**, or the permission set **HR** directly. Don't give the set through a
position of your own: that person reads the records, but gets no notice and cannot enter the dates of somebody leaving.

Whoever no longer holds the position reads only their own record from then on.

## The first list, from Excel

1. Create the departments first, under **Setup** → **Business Units**.
2. Make an Excel file with one row for each person and the names of the fields in the first
   row: **Employee Number**, **Name** and **Joined On** are required. **Department**, **Manager**, **Employment
   Type**, **Job Title**, **Contract Ends On**, **Account** and **Filer** are optional. Write a department by its
   name, and a manager, an account or a filer by the email address of the user. A date is a date of Excel, or text
   such as 2025-05-01 or 2025/5/2.
3. In **Employee Records**, choose **Import / Export** → **Import** (on a phone, **More actions** → **Import**), pick the file, and check which column goes
   into which field.
4. Choose **Validate data** before you import. Rows with a mistake are named, by their number in
   the Excel file and with the reason, such as a number that another employee has. The
   preview shows the first ten rows, and you can correct those there. Correct a later row in the file, and pick
   the file again.
5. Import. The rows without a mistake are saved. **Download failed rows** gives you the others.

Validating does not find everything, because a row is judged again when it is saved. These mistakes
are refused only then: a row with an empty **Employee Number** or **Name**, a
row with your own user as **Account**, a row with both an **Account** and a **Filer**, and a row with a
**Filer** who cannot be one (see below). A filer
needs an employee record first, so import the people with an account before the others.

For somebody with an account, the department and manager in the file are replaced by
those of the user. Private details are created empty for each row; bank accounts have an import of
their own, see *Bank accounts*.

## Somebody with an account

**Account** names the user a person signs in as. Filling it lets that person read the record.

- **Set the manager and the department on the user first**: an administrator does so under **Setup** →
  **Users**, with **Set Manager** and under **Business Units**. They replace what HR entered, and HR
  cannot change them on the record while there is an account.
- When an administrator changes them later, the record follows at once. Each night, at 20:00 UTC,
  HotHR compares every active employee with their user and corrects what differs.
- To put another user there, empty **Account** and save, then fill it. The former user
  reads nothing of the record any more, and both get a notice.
- Whoever entered the bank account's number on a record cannot become its **Account**. Delete the
  bank account first, and let somebody else enter it again afterwards.

## Somebody without an account

**Filer** names the one user who files this person's expenses. From then on the filer reads the
employee record, the end of the contract and of the probation included, and neither the private details nor the bank account.

- A filer has an employee record of their own, with their **Account** on it and the **Status** Active.
- Nobody with the HR position can be one: HR enters the person, their manager and the bank account, and could
  otherwise be paid for somebody who does not exist.
- To change the filer, choose another user. The former one reads nothing of the record any more.
- When you fill **Account**, **Filer** is emptied: the person files their own expenses from then on.
- **When a filer leaves the company, name another** for each person they file for. The **Status** Left does not change the
  filer, who reads those records for as long as they can sign in. To find them, filter **All Employees** by **Filer**.
  Or an administrator hands the work of the filer over to somebody, which **Ban User** offers; that moves **Filer** too.

## Bank accounts

Only HR creates and changes them, one by one on the page of the employee. An administrator can delete one.

To enter many at once, import them from Excel. The list of all bank accounts is in no menu; HR opens it by its address,
`/_console/apps/app.objectstack.hothr/hr_employee_bank_account`, and chooses **Import**. (**Import** on the page of an
employee gives every row to that employee, who can have only one.)

- The file has the columns **Employee**, **Account Holder**, **Bank and Branch** and **Account Number**. Write the
  employee by name. If two have the same name, enter theirs by hand.
- Format **Account Number** as text in Excel before you type: as a number it loses zeros at the
  front and the last digits of a long one.
- **Validate data** names an employee it does not find and one who has a bank account already. It does not find
  a row for your own record, which is refused on saving.
- **One row that is refused on saving takes others with it**, in a short file all of them, and they are reported with a
  sentence about fields that you may not edit. Take out the row for your own record and those Validate data named, and
  import again.

Every change, deletion and restore is told to the employee and to all Finance Managers, without the
number.

## Somebody leaves

Enter the **Planned Last Day** as soon as you know it. Only HR and administrators can read it, also their own and each other's.
Once HR starts a checklist for the leaving, everybody with a task on it reads the day in their task.
In the night after that day the status becomes **Left** by itself. If the person stays, empty it.

Administrators of the organization, and everybody with the permission set **Viewer**, can read the system's log of
notices and of automatic steps. They see there that somebody is leaving, and about when; whose contract or probation
ends, and when; for whom a checklist was started, and who has tasks on it. Who should not know this must not get either.

If somebody cannot be set to **Left** at night, HR gets one notice for that planned day. Open the record, and set it yourself.

Or set **Status** to **Left** yourself on the day, with the **Last Day**. The employee, their manager, their filer and finance
see that at once, so don't set it ahead. The record stays. If they come back, set it to
**Active** again.

**Left does not switch off the account.** An administrator does that on the user.

**It does not hand on approvals either.** What already waits for somebody stays with them, also when they can no longer sign
in, until an administrator uses **Override Reassign**: in **Setup**, under **Routing & Approvals** › **Requests**. Tell the
administrator when somebody who approves leaves.

When an administrator hands the work of somebody who left to another person, the result names their
own employee record as failed. That is right: the record stays with the person it is
about. Any other failed line that names **Filer** is for you: the successor cannot be a filer, so name somebody else.

## Deleting and restoring

Delete a record only when it was created by mistake. Its private details go with it. A record
with a bank account cannot be deleted: delete the bank account first.

HotHR deletes nothing by itself. How long you have to keep the data of somebody who
left, and when you must delete it, differs by country. How HR is told when the time is over, **and what a deletion does not
reach**, is in [Contracts, Leaving and Old Data](./hr_employee_leaving.md). You can
delete the private details or the bank account alone.

What is deleted stays in the recycle bin for a time, 30 days unless your server is set otherwise.
Right after deleting, choose **Undo**. Later, HR opens the recycle bin by its address, because
it is in no menu: `/_console/apps/app.objectstack.hothr/component/data/recycle-bin`. A bank account is listed there by the
name of the bank, not of the employee.

## What an AI assistant is handed

It depends on how the assistant was connected, under **Connect an AI Assistant** in the account menu:

- **Signed in through the browser**, it reaches no employee record, no private details and no bank account, neither
  to read nor to change, also when HR or an administrator connected it.
- **With a key from that page**, it reads what the owner of the key reads. With a key of HR that is every document
  number and account number in full, and it **passes them to the AI service behind it**. Give it one only if your company
  allows that service to hold such data. With a key of anybody else the numbers stay masked, except account
  numbers for an Expense Accountant.

An assistant with a key can also change what you can change. Ask it to show you a change before it saves it.
