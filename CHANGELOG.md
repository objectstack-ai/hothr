# hothr

## 0.2.0

HotHR now knows **leave**. People ask for days off, their manager decides, and both see what remains and who is away. The expenses, trips and employee records of 0.1.0 work as before.

**This is a preview version.** HotHR is still being developed. Try it, but do not run your business on it yet: nobody promises that your data survives an update.

### What is new

- **Asking for leave.** Everybody with an account and an employee record asks under **Leave Requests**. HotHR counts the days without weekends and holidays, and refuses what does not fit, with the reason: too few days left, or leave that overlaps.
- **Deciding.** The manager decides on the home page. Without a manager, HR does. Nobody decides their own leave, an administrator included.
- **Who is away.** Managers have a calendar of the people who report to them, and HR has one of everybody.
- **Balances.** HR grants the days of a leave year to everybody at once, and enters what is carried over from the year before. A leave year can begin on any day.
- **Workers without an account.** HR enters their leave, and their manager decides.
- **Medical notes** are read by the employee, HR and administrators, and not by the manager or finance. The manager does see the type of leave.
- **Two figures for an AI assistant**, the days approved and the days remaining. Leave is open only to an assistant that holds your API key, and the key has all of your rights. One that you signed in through the browser reads no leave ([objectstack#48389](https://github.com/objectstack-ai/objectstack/issues/48389)).
- **A manual for leave**, in English and Chinese.

### After the update

[Update](https://github.com/objectstack-ai/hothr/blob/main/apps/site/content/run/update.md) as always, with a backup first. Your expenses, trips, approvals and employee records need nothing. Leave appears in the menu of everybody, and can be used once this is done:

1. **An administrator creates the [working calendar](https://github.com/objectstack-ai/hothr/blob/main/src/leave/docs/hr_leave_calendar.md)**, in **Setup**: mark it as the default, and enter the holidays. HotHR brings none of any country. Without the calendar, no leave in working days can be sent.
2. **Look at the time zone** under **Setup** → **Company Settings** → **Language & Region**. It decides when a leave begins: from then on, only HR or an administrator cancels it.
3. **Everybody who asks for leave needs an employee record** with their account on it, and days are granted only to people who have a record. If you have used only the expenses so far, give somebody the position **HR**; they [create the records](https://github.com/objectstack-ai/hothr/blob/main/src/docs/hr_employee_keeping.md), also from Excel.
4. **HR looks through the [leave types](https://github.com/objectstack-ai/hothr/blob/main/src/leave/docs/hr_leave_for_hr.md)**. Three examples are there: Annual Leave, Sick Leave and Personal Leave. Change them, or untick **Active**. Whether a type takes from a balance and how it is counted can't be changed once somebody sent a request of it.
5. **HR grants the days** with **Grant for a Year** under **Leave Balances**, then enters what is carried over. Days that were taken this year before the update have to be subtracted, or entered as leave. Nobody in HR writes their own balance: with only one HR person, an administrator enters theirs.
6. **Check that everybody has the right manager.** From now on the manager also reads the leave of these people.

### Known limits

- **One calendar for everybody.** People with other holidays, in another country for example, are counted by the same calendar. Part-time weeks are not known either.
- **Nothing is carried over by itself**, and carried days don't expire by themselves. HotHR knows no law of any country: how many days somebody is entitled to is for you to enter.
- **Grant for a Year** took about 20 seconds for 311 people. If it is cut off in a larger company, run it again: whoever has days keeps them.
- **Receipts are not locked.** Whoever attached one can delete or replace it, also after the approval. Finance should keep a copy outside HotHR ([objectstack#47668](https://github.com/objectstack-ai/objectstack/issues/47668)).
- **The ObjectStack cloud does not work yet.** Use a server of your own ([objectstack#48423](https://github.com/objectstack-ai/objectstack/issues/48423)).
- **Installed as a package into an ObjectStack server that runs already**, HotHR doesn't start the services it needs. Unless that server has them, nobody is asked to approve. [Installed on its own](https://github.com/objectstack-ai/hothr/blob/main/apps/site/content/run/install.md), HotHR has them all.
- **One currency, with at most two decimals.** An employee converts a foreign receipt by hand. Currencies with three decimals, such as the Kuwaiti dinar, are not supported. In yen, which has none, 10.50 is accepted all the same ([objectstack#48129](https://github.com/objectstack-ai/objectstack/issues/48129)).
- **Several payments at once.** The window shows how many reports there are, and not their total ([#105](https://github.com/objectstack-ai/hothr/issues/105)).
- **The Japanese and Spanish screens** are complete, and were not part of the acceptance.
- **Checklists for joining and leaving** come [later](https://github.com/objectstack-ai/hothr/blob/main/docs/ROADMAP.md). Payroll, social insurance, income tax, attendance devices, recruiting and performance reviews are left out on purpose.

### Every single change

What stands above holds where a later change altered an earlier one.

### Minor Changes

- 4bb8209: Leave has figures and a manual.
  
  - **Two new figures** for an assistant that holds the person's API key, and for dashboards: **Leave Days Approved**, by type and by month, and **Leave Days Remaining**, by type and leave year. Everybody gets the numbers of the leave and balances that they may read: an employee their own, HR and administrators those of the whole company. An assistant that was signed in through the browser does not read leave. A manager gets the approved days of their people and their own together, and the remaining days only of themselves.
  - **The HotHR Leave Manual**, in English and Chinese, under **Documentation**. It begins with the working calendar, which an administrator has to create before the first leave is sent. Then it explains asking, deciding and who is away, the work of HR such as granting a year and importing balances, and who reads what of a leave, medical notes included.
- 4bb8209: People ask for leave, their manager decides, and both see who is away. **Leave Requests** is in the group **Leave** of the menu.
  
  - **An employee** chooses a type and the days, saves, reads how many days it takes, and chooses **Submit**. Weekends and holidays are not counted. What does not fit is refused with the reason: too few days left, an overlap with another leave, days outside the employment, or two leave years in one request.
  - **The manager** approves or rejects on the home page, and reads what was written when a request was rejected. Without a manager, or with one whose account is switched off, HR decides. Nobody decides their own leave or what they sent for somebody else. Under **My Team Calendar** managers see who of their direct reports is away.
  - **HR** enters leave for anybody, also for workers without an account, and sees all leave in **Calendar**. **End Early** gives the days back when somebody returns sooner, and counts an approved leave again after a holiday was entered. Once a leave has started, only HR or an administrator cancels it, and nobody in HR their own.
  - **Notices**: the manager is told when an approved leave is cancelled or ended early, and so is the employee when somebody else did it. Somebody with direct reports is asked to name a substitute when their leave is approved.
  - **An assistant** that holds somebody's API key can prepare a request, and can also send and cancel it in that person's name. One that was signed in through the browser reads no leave and prepares no request.
  - **Medical notes and other papers** are open to the employee, HR and administrators, ⛔ not to the manager or finance.
  
  **Before you start**, an administrator creates the working calendar of the company under Setup, marks it as the default and enters the holidays and make-up workdays of the year. Without it no leave in working days can be sent.
  
  **Two checks run by themselves.** When the server stops while a request is sent, the request goes back to Draft after five minutes, and whoever sent it gets a notice. Each night the app corrects who may read a leave after a manager or an account changed.
- 4bb8209: HR keeps the kinds of leave and grants the days of a year. The menu has a new group, **Leave**.
  
  - **Leave Types**, for HR: whether a type takes from a balance, and whether it counts working days or calendar days. Three examples are there from the start: Annual Leave, Sick Leave and Personal Leave. Change or delete them as your company needs. Both settings are fixed once somebody sent a request of the type.
  - **Grant for a Year**, on **Leave Balances**: choose the type, the first day of the leave year, the number of days and the employment types. Everybody active who has no days yet gets them, and a message says how many did, had some already or were left out. Run it again when somebody joins. A leave year can begin on any day, such as 1 April.
  - **Carried Over**: days from the leave year before, entered or imported by HR. It cannot be more than what remains there, and the days are taken off there.
  - **Nobody writes their own balance**, HR included: another HR person or an administrator does. If somebody entered a balance and later gets the account of that employee, the other HR people and the administrators get a notice.
  - **Who reads what**: everybody their own balances, HR and administrators all of them. Managers do not see the balances of their people, and finance sees only their own. HR can export the balances.
  
  **If you have only one HR person**, an administrator enters that person's days.

### Patch Changes

- 4bb8209: An AI assistant that reads **Leave Days Approved** is now told not to add up different types of leave, because some count working days and others calendar days. The figure does not change.
- a5d69a1: Above **My Leave**, **My Balances** and **My Balances, All Years**, the filter now names the person, and no longer shows an id. The exported list of balances has a further column, **Owner**: the user account of the employee. In an import it changes nothing.

## 0.1.0

HotHR is HR software for small and mid-size companies. This first version is about the money that people spend for work, and about one record for everybody who works for you. It runs on your own server with PostgreSQL, on ObjectStack 19.1.0, and needs no CRM, no ERP and no other app.

**This is a preview version.** HotHR is still being developed. Try it, but do not run your business on it yet: nobody promises that your data survives an update.

### What it does

- **Trips.** An employee asks before the trip, with an estimate. Their manager decides, and the expenses are then held against the estimate.
- **Expenses.** Everybody records what they spent, with the receipt, and sends it as one report. An expense without a receipt, or with a receipt number used before, is marked and not stopped.
- **Approval.** The manager decides. From a total that you set, a Finance Manager decides too. Nobody approves their own, an administrator included.
- **Payment back.** The Expense Accountant sees whom to pay, how much and to which bank account, and marks reports as paid. HotHR moves no money.
- **Employee records**, for people with and without an account, by hand or from Excel. Private details and bank accounts are open only to those who need them.
- **Workers without an account.** A colleague whom HR names files their expenses. Neither of the two approves, and the worker is the one who is paid.
- **Figures and AI assistants.** Ten expense figures with one definition each. An assistant that you connect never sees more than the person who connected it. Signed in through the browser, it works with expenses, reports, trips and these figures, and reaches no employee record, private details, bank account or headcount ([objectstack#48389](https://github.com/objectstack-ai/objectstack/issues/48389)). With an API key, it reads and does what the owner of the key may.

The app speaks English, Simplified Chinese, Japanese and Spanish. The manual is in English and Chinese.

### What to set up

1. [Install it](https://github.com/objectstack-ai/hothr/blob/main/apps/site/content/run/install.md). **Choose the currency there, before the first expense:** changing it later converts nothing.
2. Give the positions: **Employee**, **Finance Manager**, **Expense Accountant**, **HR**. Without an Expense Accountant nobody can mark a report as paid. Give HR to somebody who neither approves nor pays expenses.
3. Set the manager of each person. Without one, the Finance Managers decide.
4. Set the total from which finance decides, in **HR Settings**. Until you do, it is 2,000 in your currency.
5. Replace the six sample standards with your own, or untick **Active**.
6. Set up the [nightly backup](https://github.com/objectstack-ai/hothr/blob/main/apps/site/content/run/backup.md), and copy it to another machine.

### Known limits

- **Receipts are not locked.** Whoever attached one can delete or replace it, also after the approval. Finance should keep a copy outside HotHR ([objectstack#47668](https://github.com/objectstack-ai/objectstack/issues/47668)).
- **The ObjectStack cloud does not work yet.** Expenses and trips are saved there, and sending them is refused ([objectstack#48213](https://github.com/objectstack-ai/objectstack/issues/48213)). Use a server of your own.
- **Installed as a package into an ObjectStack server that runs already**, HotHR doesn't start the services it needs. Unless that server has them, nobody is asked to approve ([objectstack#48202](https://github.com/objectstack-ai/objectstack/issues/48202)). Installed as under *Install it*, HotHR has them all.
- **One currency, with at most two decimals.** An employee converts a foreign receipt by hand. Currencies with three decimals, such as the Kuwaiti dinar, are not supported. In yen, which has none, 10.50 is accepted all the same ([objectstack#48129](https://github.com/objectstack-ai/objectstack/issues/48129)).
- **Several payments at once.** The window shows how many reports there are, and not their total ([#105](https://github.com/objectstack-ai/hothr/issues/105)).
- **The Japanese and Spanish screens** are complete, and were not part of the acceptance.
- **Leave**, and checklists for joining and leaving, come [later](https://github.com/objectstack-ai/hothr/blob/main/docs/ROADMAP.md). Payroll, social insurance, income tax, attendance devices, recruiting and performance reviews are left out on purpose.

### Every single change

What follows was written while HotHR was being built. *Before* and *this update* in it speak to whoever tried HotHR then; a new installation needs none of its steps. Where a later change altered an earlier one, what stands above holds.

### Minor Changes

- 4f0e428: Approving and paying are two jobs now, and a Finance Manager is not asked twice about one report. **Give somebody the Expense Accountant position**: without it, nobody has the button **Mark as Paid**.
  
  - **Only an Expense Accountant marks a report paid**, their own too once somebody else has approved it. A Finance Manager no longer can. Their **Expense Reports** opens on My Reports, and Reports to Pay is behind the name of the view. Somebody who should do both holds both positions.
  - **A report of 2,000 or more needs one approval when a Finance Manager gave the first one**: because the employee has no manager, or the manager is a Finance Manager. The same goes for an administrator who decides first, when nobody but the employee is a Finance Manager. In every other case a Finance Manager still decides after the manager, or an administrator when there is none.
  - What counts is who decided, and the positions they held at that moment, with the dates of the position.
- 2077397: HR names who files the expenses of a worker without an account: the new field **Filer** on the employee record.
  
  - **Who can be a filer:** somebody with an active employee record of their own, with their account on it. Nobody with the HR position, because HR also enters the worker, their manager and the bank account.
  - **What the filer sees:** the worker's employee record, the end of the contract included, in the new list **Workers I File For**. Never the private details or the bank account. The headcount that an AI assistant answers with counts these workers for them too.
  - **When it ends:** the former filer reads nothing of the worker once HR names somebody else. When the worker gets an account, the field empties. When a filer leaves the company, name another, or an administrator hands the work of the filer over: the status *Left* alone does not change it.
  - **Import from Excel** takes the filer by email address.
- 999b509: The employee record gets what HR needs to start with it.
  
  - **Import from Excel.** HR opens **Employee Records**, chooses **Import / Export** → **Import**, and checks the file with **Validate data** first: rows with a mistake are named with their number and the reason, and the others are saved. A row without an employee number or a name is refused only on import.
  - **How many people work here.** An AI assistant that is connected to HotHR answers with one defined figure, *Headcount that you can see*, by department and by employment type. It counts the employees with the status Active that the person who asks may see, also those who join later: everybody for HR, finance and administrators, themselves and their direct reports for a manager.
  - **A nightly check**, at 20:00 UTC, corrects the department and manager of an employee that differ from those of their user. It needs no setup.
  - **A manual**, in English and Chinese, under *All documentation*: one page for everybody and one for HR and administrators. It says what an assistant that HR connects passes on to its AI service: read that before HR connects one.
- 7c38e4f: HotHR keeps an employee record for everybody who works for the company, with or without an account. HR keeps them under **Employee Records**, in lists of active employees, all employees and contracts that end within 90 days, and can export the list of employees to Excel.
  
  - **A new position, HR.** An administrator gives it to the people who keep the records. They are best not the people who approve or pay expenses.
  - **Who sees what.** People see their own record. A manager sees the record of each direct report, and finance sees all of them: number, name, department, manager, job title, dates and status. Finance does not see when a contract ends, not on their own record either. The address, the identity document and the emergency contact are seen by the person and HR; the bank account by the person, HR and the expense accountant. An administrator can open both, with the document and account numbers masked. Sharing one of these records by hand opens it for nobody, and nobody can export private details or bank accounts.
  - **What people change themselves:** their home address, personal phone and emergency contact. HR changes the rest, and an administrator all of it but the document number. Nobody in HR changes their own bank account.
  - **A notice for every change of a bank account**, its deletion and its restore included, goes to the person and the finance managers, in each reader's language and without the number.
  - **Department and manager of somebody with an account** are set on the user, as before, and the employee record follows. When the account of a record changes, the former and the new user are told.
  
  Nothing changes in existing expenses. After the update, give the HR position to somebody; there are no employee records until they enter them.
- e5428ce: Three things are now refused in the expense module, and the message says why in the person's language. The first two hold for an import and an integration too.
  
  - **An amount with more than two decimals.** 33.33 is saved, 10.999 is not. Only a new or changed amount is checked: an expense that already has more decimals can still be submitted, and edited in the list or on its page. Its **Edit** form asks for a corrected amount first, as it did before.
  - **An expense with no Paid By.** It stays Employee unless Company is chosen, and can no longer be cleared. Before, a cleared one dropped out of To Pay Back. In an import, an empty Paid By cell makes a new expense the employee's and leaves an existing one as it is. An older expense whose Paid By is empty and that is already on a report stays out of To Pay Back, so look for expenses with an empty Paid By.
  - **A Paid On date in the future**, in Mark as Paid. The server does not know each person's time zone, so it accepts any date that has already begun somewhere in the world: for part of the day, that includes tomorrow's date.
- edc1dc0: HotHR defines ten expense figures, among them the reimbursement amount, the amount still owed to employees and the travel expenses. An AI client that is connected to HotHR finds them in English and Chinese, and every person gets only what they may already see. A new page of the manual says what each figure counts and by which date, and how to connect an AI client. The category **Travel** is now called **Transport** (交通, Transporte), on expenses and on expense standards, because it holds tickets and local transport only. Nothing that was recorded changes.
- a4149c7: An expense can hold what a receipt in another currency says: **Original Amount** and **Original Currency**, such as 12.50 EUR, beside **Amount**. Both are optional.
  
  - **Amount** is still in your organization's currency, and it is what is paid back. The employee works it out; HotHR has no exchange rates, and no total or figure counts the original amount.
  - The approver and finance see both beside the amount, and finance's export holds them. They are locked with the expense once its report is sent.
  - An original amount without a currency is refused. A new expense starts with your organization's currency in **Original Currency**: change it to the one on the receipt. Without an original amount it is not kept.
  - An import can bring both, and the assistant that files expenses now sends both instead of saying that other currencies are not supported.
  
  Existing expenses do not change.
- a099a26: Two typing mistakes in an expense are now refused, and the message says in the person's language what to enter. This holds for a worker's expense, an import, an integration and an assistant too.
  
  - **An Amount of 0.** The smallest amount is 0.01.
  - **A Date in the future.** Something paid in advance, such as a hotel, has the day on which it was paid. The server does not know each person's time zone, so it accepts any date that has already begun somewhere in the world: for part of the day, that includes tomorrow's date.
  
  Only a new or changed value is checked. An expense that already has an amount of 0 or a future date can still be changed otherwise and submitted, so look for such expenses in **All Expenses** and have them corrected. An integration that creates expenses ahead of their date has to send the day of payment.
- 4c3ca68: The expense figures now say whose money it was when somebody files for a worker without an account.
  
  - **A new split, Filed For**, for both sets of figures: the worker, or **Own expenses** for what people recorded for themselves.
  - **Person** and **Department** are those of whoever recorded the expense, and the figures now say so. The total of a department holds what its people filed for workers of other departments, and not what others filed for its own workers. No number changes.
  - An approver who may not open the worker's employee record sees a code in place of the name in this split. The name is on the expense and the report.
  
  The manual has an example, under *Expenses filed for a worker*.
- b9064a3: **Your company sets the amount from which a Finance Manager decides on an expense report.** Until now it was 2,000 in whatever currency. An administrator finds **HR Settings** in the menu of the **HR** app and enters it under **Finance Decides From**; 0 sends every report to finance. As long as nobody sets it, 2,000 holds.
  
  A report shows the amount it was sent with and keeps it while it waits. Recalled and sent again, it takes the one of then. Every Finance Manager gets a notice of a change, with the old and the new amount.
  
  There is one such record, which only administrators see and change, and which nobody deletes.
- e6a3832: Finance can take a month to Excel. **Finance Managers** and **Expense Accountants** can now export the lists of expenses, expense reports and travel requests as a file. Nobody else can: not employees, managers, HR or administrators. There is nothing to set up. They switch the list to **All Expenses**, **All Expense Reports** or **All Travel Requests** first, on a computer: the file holds what the open view shows.
  
  To let somebody else export, give them one of the two positions, and mind what comes with it: either one reads everybody's expenses, reports and travel requests and changes the expense standards. A Finance Manager also approves, and an Expense Accountant also marks reports paid and reads everybody's bank account.
- bf75718: A trip closes only after its end date, and still takes a late expense.
  
  - **A ticket paid before the trip no longer closes it.** A travel request closes by itself when its last open report is paid and its end date has passed, so the hotel and the taxi count against the same estimate. HotHR does not know the traveler's time zone: the end date has passed at 12:00 UTC on the day after it, which is 20:00 in China, 21:00 in Japan and 13:00 in Spain (14:00 in summer).
  - **Submit for a Trip also offers the traveler's Closed requests.** Choosing one sets it back to Approved, and the next payment closes it again. Nobody can do that by hand, an administrator included, and a Cancelled request stays final. Trips that closed too early before this update take their later expenses the same way.
  - A request stays Approved when all its reports were paid before its end date, or when a late report is rejected or deleted. Its traveler closes it with the button; nothing closes it overnight.
  - **Close is now Close Trip**, says what closing does and asks first.
  - Only an administrator can create a travel request as Closed, through the API or an import.
- 64aadf0: HotHR is one app, called HR. Expenses, Expense Reports, Travel Requests and Expense Standards are in its menu, in the group Travel and Expenses, and the app *Expenses* is gone. Expenses and Travel Requests open on your own. Expense Reports opens on your own reports too, and for an Expense Accountant on Reports to Pay. Expense Standards is the company's one list. The other lists are behind the name of the view at the top of the list.
  
  What waits for your approval is under Approvals on the home page. The manual is no longer in the menu: on a computer, open it with the question mark at the top of a list, under All documentation. On a phone there is no question mark, so the manual opens only at its address, `/_console/docs`.
- c5bdae8: Mark as Paid shows whom to pay and to which bank account, takes several reports at once, tells the employee, and can be taken back.
  
  - **The window of Mark as Paid shows the payee, the amount to pay back and the bank account of the employee record**, or that there is none. Paid On starts as today. Who reads a bank account stays as it was: an Expense Accountant sees the number in full, and nobody sees it who did not before.
  - **Several reports at once.** In Reports to Pay, tick them and choose Mark as Paid in the bar: one date and one reference for all. If one of them cannot be marked, none is, and the message names it. The window says how many reports there are; it does not show their total yet, and the answer says it. Paid On left empty is today in your company's time zone.
  - **The employee gets a notice** when a report is paid, with its number, the amount and the date, in their own language, and never with the bank account.
  - **An administrator can take a wrong mark back** with Undo Mark as Paid on the report. The report is Approved again, its date and reference are emptied and stay in the history, and the employee is told. A travel request that a payment closed is Approved again; one that was closed by hand stays Closed, and so does one that closed before this update.
- 6e34dcf: An expense without a receipt is marked, and so is a receipt number used before.
  
  - **No Receipt** and **Number Reused** are columns in My Expenses, All Expenses and the expense list on a report. The approval page shows how many expenses of the report have each sign.
  - Neither sign stops a submission or an approval. The employee reads both in the message after submitting.
  - Spaces and capitals in a receipt number make no difference. An employee learns only that the number is on another expense, never whose. Finance searches All Expenses for the number without its spaces and finds both.
  - The search of expenses now looks in the description, the merchant and the receipt number.
  - Expenses from before this update show **No Receipt**, also with a receipt attached, and no **Number Reused**, until they are next changed or sent, or a file is attached or removed. Those on a report that was sent already keep it until then.
- 7fe6a78: A rejected expense report or travel request says why on its page, and its approver reads the right amount for the trip.
  
  - **Over the Trip Estimate is right when the approver is asked.** The report being approved is counted from the start. Before, the approval page said No for a report that was over, with a mark that the value had changed. A report that is waiting for approval while this update is installed keeps its old copy.
  - **Reason for Rejection** stands on a rejected report and on a rejected travel request. Whoever can open the report or request, finance included, reads the reason. Sending it again empties the field; the old words stay in the history and show as the earlier value on the next approval page. Those rejected before this update do not show it; their reason is still in the **Approvals** tab.
  - **Back to Draft** is the button of a rejected report and, new, of a rejected travel request: at the top of the page, or at the bottom on a phone. It is also there for a submitted one whose approval did not open, for example because the server stopped: choose it and submit again.
  - **Status can no longer be picked** in the forms and on the page of a report or travel request, by an administrator either. The buttons and the approval set it. An administrator can delete a report or travel request whose approval did not open, and can still set a status through the API. To cancel or close somebody else's trip, the API is the only way left.
- 59e6ae1: An expense report or travel request whose approval was interrupted no longer waits for nobody.
  
  - **It goes back to Draft by itself, and its owner gets a notice** in their own language, with its number. This happens when the server stops while somebody submits, so that nobody is asked to approve, or while somebody approves, so that the approval does not go on. HotHR looks every five minutes, and leaves alone what changed in the last five. This approves nothing and asks nobody; the owner chooses Submit again. Reports and requests that are in this state already are moved too, after the update.
  - **Back to Draft on a submitted report or request** works once five minutes have passed since its last change, for an administrator too. Until then, and while its approval is open or being decided, it stays as it is, and the message says so. Recall is the way back from an open approval, as before.
  - Whoever changes such a report or request is told that its approval is not under way, and to choose Back to Draft first.
  - For administrators: this runs as scheduled work, which is on by default. On a server with `OS_AUTOMATION_SCHEDULED_WORK_ENABLED=false` nothing moves by itself; the owner or an administrator chooses Back to Draft.
- 54a89f7: One expense is submitted from the list, also on a phone, and a report says whose it is.
  
  - **Submit for Reimbursement** and **Submit for a Trip** are offered on one ticked expense, on a right click, and under the three dots beside it on a phone. Before, one ticked expense offered only Edit and Delete. One expense is sent at once, without a question; **Recall** takes it back while it waits for approval. An expense that is approved or on a report offers neither.
  - **A report's title begins with the submitter's name**, as in *Ann Meyer · 2026-12-30 – 2026-12-31*, so an approver tells two people's reports apart on Home and in the notices, and finance finds a report by the name. Somebody without a name goes by their email address. The title is written once: it does not follow a later change of name, and the submitter can change it while the report is a draft. Reports made before this update keep the dates alone; to find those by person, filter by **Submitted By**.
  - **My Expenses**, **My Reports** and **My Travel Requests** tell a new employee how to begin while they are empty.
  - Finance exports expenses, expense reports and travel requests **as Excel** (xlsx) or CSV.
- e9ff32e: Travel and expenses: people record what they spent, send it on a report, their manager and finance approve it, and the expense accountant marks it paid. Travel requests, expense standards, a manual and four languages come with it. Give people the Employee, Finance Manager or Expense Accountant position, and set each person's manager.
- 9be5841: Expense reports and travel requests: only the person who spent the money or travels submits them, and nobody approves their own. The approver reads what was sent to them and does not edit it, a trip's Booking Reference included; once it is back in Draft they do not open it. Every expense follows its report, and an expense deleted from a draft report is restored on no report. Paid On and Payment Reference are filled in by Mark as Paid only.
- b13a5bf: Workers without an account are paid back what they spent: the **Filer** whom HR names on the employee record files their expenses.
  
  - **Filing.** The filer finds the worker under **Employee Records**, in the list **Workers I File For**, and enters the expense on the worker's page under **Filed Expenses**. It says who it is **For**, which cannot be changed later. *Submit for Reimbursement* then makes one report per person, so the filer can send their own expenses and several workers' at once. A travel request takes only the filer's own expenses. An import can name the worker too.
  - **Who may.** The filer is checked again each time they enter or send something: named on the record now, with the status Active on their own record, and without the HR position.
  - **Approval.** The worker's manager decides. If that is the filer, the filer's manager does; if there is none, the Finance Managers. Neither the filer nor the worker ever decides, also when the worker gets an account in the meantime.
  - **Payment.** Reports to Pay has the new column **Pay To**, the name of who is paid. Mark as Paid shows the worker's name and the worker's bank account. The worker has no inbox, so the filer gets the notice that the report was paid, or that the mark was taken back, with the worker's name in it.
  - **If the filer changes**, what was sent goes on. The former filer can only delete the drafts they still have.
  - **AI assistant.** The Expense Filing skill files for a worker, and names each worker and amount before the filer sends. *My Reimbursements* and *Amount Owed to Me* leave out what somebody filed for a worker.
  
  Also new for everybody: a manager whose account is switched off is no longer asked to approve expense reports and travel requests. They go to the Finance Managers.
  
  On an expense, **Spent By** is now **Recorded By**. Reports approved before the update show no Pay To in the list until they are paid: Mark as Paid names whoever submitted them.

### Patch Changes

- 2a9f0c1: An assistant that you signed in through the browser does not submit a travel request or an expense report by itself, and does not cancel or close a trip: HotHR refuses it and names the button with which the person does it, **Submit**, **Cancel Trip** or **Close Trip**. The person's own work in HotHR does not change, and neither does an API key, which has all of its owner's rights. The manual says so where it explains how to connect an assistant.
- c2cb1dc: The manual says what an AI assistant reaches, and that it depends on how you connected it. **Signed in through the browser**, it works with expenses, reports, trips and the expense figures, and reaches no employee record, no private details, no bank account and no headcount, whoever its person is. It can't enter an expense for a worker without an account, or split the figures by **Filed For** when a worker is among them, and it doesn't send, approve or mark as paid. **With an API key**, it reads and does what the owner of the key may, approving and marking reports paid included, so give a key of HR or finance only to a program that you trust with that. Nothing in the app changed.
- 0ebd5bf: The help under **Booking Reference**, on a leg of a travel request, now says who writes it: the traveler, or an assistant acting for them. It used to name whoever books as well, but a colleague who books for the traveler cannot write it. Who can write it does not change, and an administrator still can, to correct one. The help is corrected in all four languages.
- d8e0fa5: On a busy server, a recalled expense report no longer stays **Submitted** because the step that sets it back to Draft was cut off after a quarter of a second. Such a step now has two seconds, by the setting `OS_SANDBOX_HOOK_TIMEOUT_MS=2000`.
  
  - **Installed by the installation page?** Add the line `OS_SANDBOX_HOOK_TIMEOUT_MS=2000` to `/opt/hothr/app/.env` and run `sudo systemctl restart hothr`. The page [Update](https://github.com/objectstack-ai/hothr/blob/main/apps/site/content/run/update.md) has the command.
  - **With `docker-compose.yml` or the `Dockerfile`?** The setting is there after `docker compose up -d --build`, or after you build the image again.
  - **Installed from the marketplace?** The app cannot bring this setting along: whoever runs the server sets it.
- b662db9: In Chinese, four messages on the screen and the manual page about recording expenses now call a position **岗位**, as the rest of the app does. Before,
  they said **职位**.
- b1915fc: The manual for administrators now begins with the company's currency: where to choose it (**Setup** → **Company Settings** → **Language & Region**), and why to do so before the first expense. Without it amounts show no sign, and changing it later converts nothing. Currencies with three decimals, such as the Kuwaiti dinar, are not supported yet.
  
  On an employee's bank account, the help text of **Bank and Branch** now asks for the code of the bank where the country uses one, such as a routing number in the US, a sort code in the UK or an IFSC in India. An IBAN goes into **Account Number**.
- 7408412: Small repairs of the employee record.
  
  - **Your own record:** who tries to delete or restore it is told that nobody does so, and who can. The sentence spoke of **Account** before.
  - **Bank accounts:** **New**, **Import** and **Edit** are offered to HR only, who alone may use them. **Export**, which is refused to everybody, is offered to nobody, and the same holds for private details.
  - **Status** no longer asks to confirm the change of a "stage". **Active Employees** leaves the column out, as everybody in it is active.
  - **The manual** says how HR imports many bank accounts from Excel, and that one refused row takes others with it.
- 4c3ca68: The description of the split by department, which an AI assistant reads, now says what the amount beside a department holds: everybody for finance, and for anybody else only the reports they may see. For somebody who approves nothing these are their own, so the amount is not the total of the department. No number changes.
- 4c3ca68: An AI assistant understands more everyday words for the expense figures. "Waiting for approval" (等审批, 等待审批) now leads to **Reports Waiting for Approval** and **Expenses Waiting for Approval**, and the assistant is told to ask which one you mean. 欠我 and 没到账 lead to **Amount Owed to Me**. "Pending" or "open" (待处理, 未处理) leads to what waits for approval and to what waits for payment, and no longer to **Reimbursement Amount** alone.
- 5accc61: An assistant that files expenses now ends by telling the employee which button to press and where. Before, it tried to submit by itself, which HotHR refuses, and could report an error. The names of the buttons are given in all four languages.
- cdfe1d3: A long expense report no longer holds up the others who submit at the same time. Its expenses are put on the report in one step, and follow its status in one step, so submitting 100 expenses takes less than half the time it took. Each expense still has its own history.
- a79c5c5: The manual now says what happens to approvals when somebody leaves. What already waits for them stays with them, also when their account is switched off, until an administrator uses **Override Reassign** in **Setup**, under **Routing & Approvals** › **Requests**.
- ebf950a: The user manual now calls the tab for receipts and other attachments by the name shown on the record page: **Attachments** in English, **附件** in
  Chinese. Before, it said **Files** and **文件**. This corrects the pages on recording expenses and on travel requests; the app itself does not change.
- 7443f0c: The manual page about the company's currency says what to do when the field is locked: the currency was set on the server at the installation, and is
  corrected there. The Chinese pages about the employee record now call a position **岗位**, as the screens do. The app itself does not change.
- 6afe233: The manual has a new page, **For a Worker Without an Account**, in English and Chinese: how the filer files, who decides, how the accountant pays the worker, and what HR and the finance managers watch so that nobody is paid for a worker who does not exist.
- 0a025a0: The manual page on recording expenses and reports no longer has its last section, about upgrading from approving each expense on its own. HotHR never worked that way, so there is nothing to upgrade from. Both the English and the Chinese page are shorter; nothing in the app itself changes.
- d2659e8: An expense that is submitted twice at the same moment, from two open tabs for example, now lands on one report. The second click is refused with "Expense … is already on an expense report. Nothing was submitted." This holds for **Submit for Reimbursement** and **Submit for a Trip**, with PostgreSQL as the database.
  
  Before, the second click could leave an empty Draft report in My Reports, or send the approver a report with no expense and a total of 0.00. Those reports are not removed by the update: the employee can delete an empty Draft, and an approver can reject an empty report that waits for them.
  
  Three things follow from the same change:
  
  - Somebody who changes or deletes an expense while one of these two buttons is submitting it is told that it is on a report.
  - Several expenses of one trip that are submitted separately at the same moment all go through. Before, one of them could fail and leave an empty Draft.
  - An action or flow of your own that moves an expense straight from one report to another is refused. Clear the expense's report first.
- 0f31ea9: An expense report or a travel request that is submitted twice at the same moment, by a double click for example, now waits for one approval. The second click is refused with "Expense report … has already been submitted and is waiting for approval. Recall it to change it." Before, the approver was asked twice. This holds with PostgreSQL as the database.
  
  The same rule now covers what two people, or one person in two tabs, do to one report or travel request at once: the second action is judged on what the first one left.
  
  - **A Draft report that is submitted while its expense is deleted** is never sent empty. Either the expense stays on the sent report, or the submission is refused because the report has no expense.
  - **A change that arrives just after the submission** is refused when it is to a field of the report or the travel request, such as its title or its estimate, or to an expense on the report.
  - **A draft that is deleted in the moment it is submitted** stays, and the answer says so. This holds for an administrator too, who can still delete the submitted report afterwards, to repair.
  - **Mark as Paid** pressed twice at once keeps the first date and reference. The second one used to replace them.
  - **Two reports of one trip** can be corrected, deleted, submitted and marked as paid at the same moment. Before, one of the two could fail with a message about the database.
  
  Approvals that were opened twice before the update are not removed: recall or reject the one that is left.
- 4965a8b: Behind a web server on the same machine, such as Caddy or nginx, each person has their own sign-in limit. Until now the whole company shared one: when everybody signed in on the first morning, the fourth colleague within ten seconds read "Too many requests", with the right password too.
  
  - The limit itself is the same: three attempts in ten seconds from one address.
  - The web server has to pass on the address of the person in `X-Forwarded-For`. Caddy does so by itself; nginx needs `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`.
  - A web server on **another** machine is not trusted, and everybody behind it still shares one limit.
- e9ccfca: The manual now says that receipts are not locked yet. Once a report has been sent, nobody can change or delete the expenses on it, but whoever uploaded a receipt can still delete or replace it, even after the report was approved or paid. Ask your finance team to keep a copy of the receipts outside HotHR before they file a report. Nothing in the app itself changes; the receipts will be locked with the expense once the platform supports it. The page on recording expenses and reports says so in English and Chinese.
- d29f982: With `docker-compose.yml`, receipts and other attachments now stay when the app container is replaced, by an update for example. Before, they were deleted with it. Set `OS_BASE_URL` in `.env` to the address people open HotHR at, because sign-in is refused at any other. Without it, the address is `http://localhost:8080`.
  
  The database is now named `hothr` instead of `myapp`. If you tried HotHR with this file already, do this to keep your data. **Keep this order: step 4 deletes every attachment that you did not save in step 2.**
  
  1. Stop the app, so that nobody adds anything: `docker compose stop app`
  2. Save the attachments: `docker compose cp app:/srv/app/.objectstack/data/uploads - > ../uploads.tar`. If the answer is `Could not find the file`, there are none: go on, and leave out step 5.
  3. Rename the database: `docker compose exec db psql -U objectstack -d postgres -c "ALTER DATABASE myapp RENAME TO hothr"`
  4. Update the files and run `docker compose up -d --build`.
  5. Put the attachments back: `docker compose exec -T app tar -xf - -C /srv/app/.objectstack/data < ../uploads.tar`
- 2a2b1b5: Two expense reports of one person are told apart, and an approver sees sooner that a trip was cancelled.
  
  - **The title of an expense report carries its number**, as in *Li Na · ER-0012 · 2027-01-01*. Two reports of one person with the same dates had the same title in the list of approvals, in the notice and in the window of **Mark as Paid** for several. Reports made before this update keep their title.
  - **Trip Cancelled** stands below the amounts, on the page of the report and on the approval page. Before, it was under **Travel Request**, further down.
  - While nobody has set an amount, the empty page of **HR Settings** names the button to choose as the screen does, **New HR Setting**, in all four languages. In Spanish, one record is now called *Ajuste de Recursos Humanos*.
- 1a003ba: Who decides on expense reports and travel requests:
  
  - **Two approvals come from two people.** Whoever gave the first approval of a large expense report is not asked for the second; when nobody else is a Finance Manager, an administrator decides.
  - **Nobody decides their own, administrators included.** An administrator sets a decision by hand only on somebody else's report or trip, and not on a report that was filed for them.
  - **Only a draft is given to another person.** A report or trip that was sent keeps its owner.
  - **A report is sent with its owner's expenses only.** A draft that is given to another person needs its expenses given to them too, and **Pay To** then names that person.
  
  These rules hold for a report from its next submission on: recall one that waits during the update, and submit it again.
- 23e4a5f: HotHR is under the standard AGPL-3.0-only licence, without additional permissions. The HotHR Exception, which allowed a company to run a changed HotHR without offering its source to the people who use it, is gone. The app itself does not change.
- 217b50d: **Cancel Trip** is refused once an expense report of the trip is paid, and the message names **Close Trip**. So no traveler cancels a trip that money was already paid for. A trip without a paid report is cancelled as before, and a trip that was cancelled before this version stays as it is.
  
  A leg that is added, changed or removed in the moment a travel request is submitted is either part of what the approver gets, or refused.
  
  The message of **Submit for a Trip** says that a closed travel request can be reported against, too, and the manual says what **Cancel Trip** and **Close Trip** set a request to.
- 09f684e: An expense report on a cancelled trip now says **Trip Cancelled**: on its page, on the approval page, in the window of **Mark as Paid**, and on a computer in the list **Reports to Pay**. Nothing is refused, because a cancelled trip can have real costs, such as a ticket that is not refunded: a report that was made before the trip was cancelled is sent, approved and paid as before, also one that was recalled and is sent again. The sign means that none of the trip's reports was paid when it was cancelled. A new report still cannot name a cancelled trip.
  
  Reports whose trip was cancelled before this update do not show it until they are sent again.
- cdfe1d3: The list of travel requests under **Submit for a Trip** shows in each line whether the trip is Approved or Closed, and its start date. The destination is under **Browse all records**.
- 5db4d0d: Corrections in the manual, in English and Chinese. *Recording and Reports* now says which assistant HotHR refuses the sending buttons to: one that you signed in through the browser. An assistant that holds your API key acts with all of your rights and can submit expenses, so give a key only to a program that you trust with that. *For a Worker Without an Account* says more briefly what finance should watch. In the Chinese pages, **Source** of an expense filed by an assistant has the name that the screen shows, 智能体, a manager is 上级 in the section on Excel too, and 本人的费用 is named among the values that stay in English.
- 52d52b5: Clearer words around the expenses of a worker without an account.
  
  - When one **Submit for Reimbursement** makes several reports, because the expenses belong to several people, the answer says how many, and that each person has their own.
  - When HR fills an empty **Account** on an employee record, the notice says that an account was added. It said before that the account had changed.
  - On a phone, the window of **Mark as Paid** gives the account number and the account holder the room they need. The bank and branch are on a line of their own below.
