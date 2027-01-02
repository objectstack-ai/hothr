# What others do, and what we change

**State: agreed.** The product owner agreed on 2027-01-02 at 00:21 UTC to the releases in the [roadmap](../ROADMAP.md) and to the three changes to leave.
What is marked *to be decided* is decided in the design of its release. Written on 2027-01-01 from the public documentation of other HR and expense systems. The product owner asked on that day
to read what others do, to improve our designs by it, and to write the roadmap.

Read were user manuals and, for some systems, the public reference of their API. Taken from them is what a system does for its users. No code, text, screen or
list of fields is taken over. The links are to the pages that were read. The product owner asked for this comparison, so that it is known what was weighed. That others have something is no reason to build it.

## Result

- **Nothing found here has to go into 0.1.** What 0.1 lacked most is already in the cards #54 to #59. One thing is lost until it is built: the original
  amount of an expense in another currency. Until 0.4 it is readable on the receipt only, which whoever uploaded it can still delete ([objectstack#47668](https://github.com/objectstack-ai/objectstack/issues/47668)).
- **Leave**: three changes to the design agreed on 2027-01-01. They were agreed to on their own.
- **Joining and leaving** gets three points more than planned.
- **Expenses** get a second round after that. Two of its parts would reverse earlier decisions, which are named below.

## Leave

| Question | What others do | Ours | Verdict |
| --- | --- | --- | --- |
| A leave over New Year | [Frappe HR](https://docs.frappe.io/hr/leave-application) asks for two applications when it crosses two allocation periods. [Odoo](https://www.odoo.com/documentation/20.0/developer/reference/standard_modules/hr/time_off_allocation.html) takes each part from the allocation valid on its days | two requests, for every type | keep for types with a balance, **change** for the others (change 1) |
| Giving out the days | Many people at once: [Frappe HR](https://docs.frappe.io/hr/leave-control-panel), filtered by department or employment type, and skipping who has some already; [Odoo](https://www.odoo.com/documentation/19.0/applications/hr/time_off/allocations.html), by company, department or tag; [Feishu](https://www.feishu.cn/hc/zh-CN/articles/857260854587), by an Excel list | *Grant for a Year*, for everybody active | keep, **add** a choice of employment types (change 2) |
| Days left at the end of the year | Carried over up to a limit: [Frappe HR](https://docs.frappe.io/hr/leave-management/help-articles/how-do-i-set-up-carry-forward-and-expiry-of-unused-leave.md), where HR starts it; [Odoo](https://www.odoo.com/documentation/19.0/applications/hr/time_off/accrual_plans.html) and [Personio](https://support.personio.de/hc/en-us/articles/34330701068701-Create-time-off-policies), by rule | HR adds them to next year's number, by hand or by import | **change** (change 3) |
| Carried days that expire | the same three, and [Feishu](https://www.feishu.cn/hc/zh-CN/articles/360036164273) and [WeCom](https://developer.work.weixin.qq.com/document/path/93375) for granted days | none | later |
| The period of a balance | dated periods that need not be a calendar year: [Frappe HR](https://docs.frappe.io/hr/leave-application), [Odoo](https://www.odoo.com/documentation/20.0/developer/reference/standard_modules/hr/time_off_allocation.html) | the calendar year, at first | **changed**: a balance has *From* and *Until*, as [#63](https://github.com/objectstack-ai/hothr/pull/63) says. Agreed by the product owner on 2027-01-02 at 00:39 UTC. It would have been the costliest thing to change later |
| No calendar for the days | [Frappe HR](https://docs.frappe.io/hr/leave-management/help-articles/why-does-my-leave-application-ask-for-a-holiday-list-assignment.md) saves the application and refuses to submit it without a holiday list | the same | keep |
| Who fills the calendar | Holidays come with the product or per country: [Feishu](https://www.feishu.cn/hc/zh-CN/articles/465885747073), [Odoo](https://www.odoo.com/documentation/20.0/developer/reference/standard_modules/hr/time_off.html), [Frappe HR](https://docs.frappe.io/hr/holiday-list) | an administrator enters or imports them | keep. A wish to the platform, not filed yet |
| A holiday entered later | [Odoo](https://www.odoo.com/documentation/20.0/developer/reference/standard_modules/hr/time_off.html) counts the requests again and tells the employee | the days stand, HR corrects | keep. A number that changes by itself after approval surprises more than it helps |
| Annual leave by years of service | [Feishu](https://www.feishu.cn/hc/zh-CN/articles/360036164273), [WeCom](https://developer.work.weixin.qq.com/document/path/93375), [Personio](https://support.personio.de/hc/en-us/articles/34330701068701-Create-time-off-policies), [Odoo](https://www.odoo.com/documentation/19.0/applications/hr/time_off/accrual_plans.html) | HR imports a list | later, first in line |
| A note needed after some days | [Feishu](https://www.feishu.cn/hc/zh-CN/articles/360036164273), [Personio](https://support.personio.de/hc/en-us/articles/34330701068701-Create-time-off-policies), [Zoho People](https://help.zoho.com/portal/en/kb/people/administrator-guide/leave/settings/articles/setting-up-leave-policies-in-zoho-people) | a text on the type | later, as a sign that does not block |
| Cancelling | [Odoo](https://www.odoo.com/documentation/20.0/developer/reference/standard_modules/hr/time_off.html): the employee, until it starts | the same | keep |
| A type that is in use | [Odoo](https://www.odoo.com/documentation/20.0/developer/reference/standard_modules/hr/time_off.html) locks whether it needs a balance and how days are counted | the same | keep |
| Waiting requests | count against what remains: [Odoo](https://www.odoo.com/documentation/20.0/developer/reference/standard_modules/hr/time_off_allocation.html), [Feishu](https://www.feishu.cn/hc/zh-CN/articles/857260854587) | the same | keep |

### Changes to the design of leave

To [#63](https://github.com/objectstack-ai/hothr/pull/63), The design and the cards #64 to #66 take them over and count from then on; this is where they come from. Written before a balance had *From* and *Until*: where a year is named below, the design speaks of the period of a balance. All three were tried on
2027-01-01 on the prototype of phase 4, on 19.1.0 through REST. Not tried: the import, the screens, and the message that names the missing year, which our own
code has to find out because the platform gives the reason only in the log of the server.

**1. The year matters only to a type with a balance.** *Last Day* becomes "not before First Day; in the same calendar year when the type takes from a balance".
Today a parental leave over New Year is two requests and two decisions, although there is no balance that could differ. What follows from it:

- Every day still has to be covered by the working calendar when the type counts working days. Sick leave from December to January can therefore be sent only when
  next year is entered, and the message names the year that is missing. A type that counts calendar days needs no calendar.
- *Leave days approved* counts all days in the month of the first day, also those of the next year. The description of the figure says so.
- When a type with a balance is refused for this reason, the message says that the days of each year are sent as a request of their own.
- To test: an overlap across New Year, and a parental leave from December to March as a step of the worked example.

**2. *Grant for a Year* also asks for employment types**, all of them at first. Interns often get another number or none. Run again for another type with its number.
Who has days granted already is left alone, and the result says how many got days, had them already, and were left out. It rewrites a sentence marked [scope].
For people who work part of the week it is no answer: they are charged by the calendar of the company, so a number reduced for them counts against them twice.
The manual says so. To test: two runs with two numbers, for two types.

**3. Days carried over get a number of their own.** As agreed, HR adds them to next year's *Granted*. Then the old year still shows the same days, a late request
for December takes them a second time, and nobody can tell later which days were carried. Instead, a balance gets two numbers:

| Field | Rule |
| --- | --- |
| Carried Over | days that came from the year before, in halves; empty unless HR, or for the HR person an administrator, enters or imports them |
| Moved On | always what the balance of the same person and leave type for the next year has as *Carried Over*, or 0, also when the older balance is made later; written by the system, and read-only for everybody, administrators included |

*Remaining* becomes Granted plus Carried Over, less Moved On, Approved and Waiting.

- A *Carried Over* above 0 cannot be more than *Remaining* plus *Moved On* of the year before. This is judged when it is entered or raised, not at every save.
- Lowered, or its balance deleted, which only a balance without requests can be, the days are back in the old year. Lowered below what is used in the new year, *Remaining* there is negative, as with *Granted*.
- Without a balance of the year before, as in a customer's first year, it is accepted and nothing is moved. When that balance is made
  later with fewer days than were carried, or its *Granted* is lowered, its *Remaining* is negative, and no further request passes.
- Nobody enters their own, by form or by import, and so nobody changes their own *Moved On* either.
- *Grant for a Year* fills an empty *Granted* on a balance that has only *Carried Over*. *Granted* may therefore be empty.
- A request for the old year and a carry-over in the same moment are judged one after the other, as two requests are: both hold the
  employee record first. Tried on PostgreSQL, 16 pairs, 0 to 80 ms apart: each time one passed, and *Moved On* was right.
- A day of December asked for after everything was moved is refused: HR lowers *Carried Over* first. Ending a leave early gives days back to the year of the leave.
- What is left behind stays in the record of its year. My Balances opens on this year, so that it is not read as days to take.
  *Leave days remaining* is read by year, and its description says that what remains of a past year is not days to take.

Example: Mark has 7.5 days left of 2027. HR enters 3 as *Carried Over* for 2028, with 10 granted: 2028 has 13, 2027 has 4.5. HR changes 3 to 5:
accepted, 2028 has 15 and 2027 has 2.5. HR enters 8: refused.

**Not proposed: a button that carries over for everybody at once.** It would have to settle who was judged while a request still waited, who came back after leaving,
and what a second run does. HR exports the balances of the old year once, and imports the numbers. For that HR needs the right to export balances, which no position has today: it is part of this change.
The button can follow when a customer misses it.

Who and which numbers the tests use is written into the worked example of the design.

## Expenses and travel

| Question | What others do | Ours | Verdict |
| --- | --- | --- | --- |
| Over the company's limit | the system compares, and warns or blocks: [Zoho Expense](https://www.zoho.com/expense/help/managing-policies/category-limits/) calls it a violation, [Business Central](https://learn.microsoft.com/en-us/dynamics365/business-central/expense-management/expense-management-categories-rules) and [SAP Concur](https://learning.sap.com/courses/setting-up-optional-configurations-in-concur-expense-standard-edition/configuring-audit-rules) | standards are read by people and an assistant, never compared | **second round**, to be decided: a sign for limits per expense, without blocking. It would reverse the rule that no standard is compared (2026-11-16: the product is not a policy engine), and covers little: most standards are per night or day, and whom they apply to is in words |
| One wrong expense of ten | [Zoho Expense](https://www.zoho.com/in/expense/help/reports/approving-reports/) rejects that one and approves the rest; [Frappe HR](https://docs.frappe.io/hr/expense-claim) lets the approver lower the amount | the whole report goes back | **second round**, to be decided: send one expense back. It would reverse the decision that a report is judged as a whole. Not lowering an amount: the employee should agree to it |
| Foreign currency | a currency on the expense: [Frappe HR](https://docs.frappe.io/hr/expense-claim), [Business Central](https://learn.microsoft.com/en-us/dynamics365/business-central/expense-management/expense-management-create-expenses) | the employee converts, and the original amount is lost | keep the original amount and currency beside ours. No rates. Agreed for 0.4; see [below](#customers-in-any-country) for 0.1 |
| Duplicates, missing receipts | [Expensify](https://help.expensify.com/articles/new-expensify/reports-and-expenses/Duplicate-Detection) holds a duplicate until somebody decides; a missing receipt is a violation in [Zoho Expense](https://www.zoho.com/expense/kb/expenses/expense-policy-violation/) | agreed, #58 | keep |
| A trip and its estimate | over the estimate tells and does not block: [Business Central](https://learn.microsoft.com/en-us/dynamics365/business-central/expense-management/expense-management-travel-requisitions) | the same | keep |
| Money paid in advance | [Frappe HR](https://docs.frappe.io/hr/employee-advance), [Zoho Expense](https://www.zoho.com/expense/api/v1/employee-advances/), with what is given back | none | when a customer asks: it is a part of its own |
| Mileage and daily allowances | [Odoo](https://www.odoo.com/documentation/master/applications/finance/expenses/log_expenses.html) (mileage), [Business Central](https://learn.microsoft.com/en-us/dynamics365/business-central/expense-management/expense-management-overview) | none | when a customer asks |

## Expenses filed for somebody else

| Question | What others do | Ours | Verdict |
| --- | --- | --- | --- |
| For whom | a delegate acts for a colleague: [SAP Concur](https://learning.sap.com/courses/getting-started-with-concur-expense-professional-edition-for-administrators/configuring-and-maintaining-expense-delegates_c8321183-0c4c-4702-acce-aea315d80358), [Zoho Expense](https://www.zoho.com/en-qa/expense/help/delegation/overview/), where the colleague names them. HR or accounts for anybody: [Frappe HR](https://docs.frappe.io/hr/expense-claim) | one named person for a worker without an account | keep, as agreed. Ours is stricter on purpose: HR does not file, and the filer does not approve |

## Employee record

| Question | What others do | Ours | Verdict |
| --- | --- | --- | --- |
| Somebody without an account | allowed: [Odoo](https://www.odoo.com/documentation/20.0/developer/reference/standard_modules/hr/hr_employee.html), [Frappe HR](https://docs.frappe.io/hr/employee.md) | the same | keep |
| Private data | apart from what colleagues see: [Odoo](https://www.odoo.com/documentation/20.0/developer/reference/standard_modules/hr/hr_employee.html) | three objects with rights of their own | keep |
| A directory of colleagues | [Odoo](https://www.odoo.com/documentation/20.0/developer/reference/standard_modules/hr/hr_employee.html) | none | keep, as agreed |
| End of the probation | a date on the record: [Odoo](https://www.odoo.com/documentation/20.0/developer/reference/standard_modules/hr/hr_version.html), [Personio](https://developer.personio.de/reference/get_v2-persons-person-id-employments.md), [Frappe HR](https://docs.frappe.io/hr/employee.md) (a confirmation date) | none | **joining and leaving**: a date and a notice, because a day that is missed cannot be made up. Read by the same people as the end of a contract |
| A manager leaves | [Frappe HR](https://docs.frappe.io/hr/employee.md) refuses it while somebody active reports to them; [Odoo](https://www.odoo.com/documentation/20.0/developer/reference/standard_modules/hr/hr_employee.html) empties the manager | nothing is said | **joining and leaving**: HR and the administrators are told who still reports to them. Not refused, because HR cannot change the manager of a user |
| Leave after the last day | [Odoo](https://www.odoo.com/documentation/20.0/developer/reference/standard_modules/hr/time_off.html) cancels it | HR has to think of it | **joining and leaving**: an item of the checklist names it |
| Tasks with a person and a day | [Frappe HR](https://docs.frappe.io/hr/employee-separation), from a template | planned | keep the plan |
| What changed from which day | [Odoo](https://www.odoo.com/documentation/20.0/developer/reference/standard_modules/hr/hr_version.html), [BambooHR](https://documentation.bamboohr.com/docs/table-name-fields.md), [Frappe HR](https://docs.frappe.io/hr/employee-transfer) | the change history: who, when, what | later. Until then a closed month by department changes when somebody moves, as the design of [phase 5](05/design.md) says; the department stored on a report comes before a dashboard |

## Customers in any country

**Agreed.** The product owner said on 2027-01-02 at 00:21 UTC that HotHR has to serve companies all over the world, and decided at 00:35 UTC that all the
additions below are made, each in the release that its row names. The comparison above asked what others
do. This asks what stops a company in another country from using HotHR. Leave is checked in its own design ([#63](https://github.com/objectstack-ai/hothr/pull/63)).

It moves the original amount of an expense from 0.4 to 0.1, and adds to 0.1 the other rows marked so.

| What | Today | What goes wrong | Proposal |
| --- | --- | --- | --- |
| The total from which a Finance Manager decides too | 2,000 in whatever currency the company has, fixed in the code | 2,000 yen is a few lunches, so nearly every report goes to finance; 2,000 Kuwaiti dinars is so much that nearly none does | **0.1**: the company sets the amount |
| Decimals of an amount | at most two, for every currency | dinars have [three](https://docs.adyen.com/development-resources/currency-codes), so an employee cannot enter what was spent; yen have none, and 10.50 is accepted | **0.1**: the manual says that currencies with three decimals are not supported yet. The decimals of the company's currency follow with the platform ([objectstack#48129](https://github.com/objectstack-ai/objectstack/issues/48129)): it gives an app no rule for them, and reading its table of settings from ours would be a way around it |
| A receipt in another currency | the employee converts, and only the result is kept | nobody can check the conversion, and what was filed before cannot be completed later | **0.1**, from 0.4: the original amount and currency beside ours. No exchange rates |
| The company's currency | the platform starts without one, and amounts show no sign | everybody reads a number of something | **0.1**: the manual begins with choosing it under Setup |
| The bank account of an employee | holder, bank and branch, number | a payment in the US, the UK, India, Australia or Canada needs [a code of the bank](https://help.revolut.com/en-CL/help/sending-money-to-a-bank-account-or-card/issues-with-transfers/what-recipient-account-details-are-required-for-transfers/) besides; an IBAN fits today | **0.1**: the help text of *Bank and Branch* asks for the code where the country uses one. Fields of their own when payments are exported to a bank |
| Tax on an expense | not kept | a company in the EU [can ask for VAT back](https://taxation-customs.ec.europa.eu/taxation/vat/vat-directive/vat-refunds_en) that it paid in another member state, and the accountant reads it from each receipt again | **0.4**: an optional *Tax Amount*, a part of *Amount* and not added to it, for the accountant only and in no figure. It can wait, because the receipt shows it |
| Data of people who left | HR deletes it by hand; the manual says that the time differs by country | in the EU a company [should set a time after which it erases or reviews data](https://commission.europa.eu/law/law-topic/data-protection/rules-business-and-organisations/principles-gdpr/how-long-can-data-be-kept-and-it-necessary-update-it_en) | **0.3**: the company sets the time, and HR gets a notice when it is over. Nothing is deleted by itself |
| The sample standards | 400 a night, 100 a day | mean nothing in yen | keep: they are samples, and the manual says to replace them |
| Mileage and daily allowances | worked out by hand, entered as an amount | nobody is stopped | when a customer asks, as agreed |
| Several currencies for several companies of a group; more languages than the four | one currency; English, Chinese, Japanese, Spanish | a group needs an organization per company; others read English | when a customer asks |

Fits already: one field for the whole name, an address as free text, *National ID*, *Passport* or *Other* as the document, and no number of a tax or social insurance office.

### Rules for the cards of 0.1

**The amount from which finance decides**

- Kept once per organization and changed by an administrator. The Finance Managers get a notice of each change, with the old and the new amount.
- It starts at 2,000. It cannot be empty. 0 means that every report goes to finance.
- A report takes the amount of the moment it is sent, and keeps it while it waits. Recalled and sent again, it takes the one of then.
- Who decides, and that nobody is asked twice (#23), stays as it is. Every text that says 2,000 says "the amount your company set": the position, the steps of the approval, the manual.
- Kept in a record of its own. One for each organization, which nobody deletes.

**The original amount**

- An original amount without a currency is refused. A currency without an amount is emptied when the expense is saved, because the form fills in the company's
  currency by itself. The currency is one of the list of ISO codes.
- *Amount* stays what is paid back, in the company's currency, typed by the employee. Nothing is computed from the original, and no figure counts it.
- The approver and finance see it beside *Amount*. It is locked with the expense once the report is sent.
- The same for an expense filed for a worker and for an import.
- The platform's currency of a record (`currencyMode: 'record'`), without a stored home amount.

### What was tried

On 2027-01-02, on 19.1.0, with a throwaway change of `7bf22e6`, through REST on SQLite. Not tried: the screens, an import, PostgreSQL.

| Claim | Result |
| --- | --- |
| The approval compares with an amount stored on the report when it is sent | yes: 500 sent at 300 still went to finance after the amount was raised to 100,000 |
| 5,000 when finance decides from 100,000; 1 when it decides from 0 | approved by the manager alone; went to finance |
| An employee changes the company's amount, or the one on their report | refused, both |
| 12.50 EUR beside an amount of the company's currency | saved |
| 12.50 without a currency; with `XX1` | refused, both. The first refusal is written for developers, so a rule of our own has to say it first |
| A currency without an amount | saved, so the rule above is ours to write |
| A hook learns the company's currency | only by reading the platform's own table of settings |
| 10.125 as an amount, in dinars | refused by our rule of two decimals |

## Not compared

DingTalk and Beisen: no page with rules could be opened. Workday: its administrator guide is marked confidential in its footer and was not used. The manual
of BambooHR needs an account; only its API documentation was read.
