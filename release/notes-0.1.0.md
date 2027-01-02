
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

