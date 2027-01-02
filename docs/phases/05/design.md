# Phase 5: expense figures, and asking an AI for them

State: **agreed.** The product owner (Jack, 2027-01-01) was given the four decisions below with their recommendations and answered 「同意」.

Somebody asks "各部门报销了多少钱？", in an AI client that is connected to HotHR, and gets one number that is right, says what it counts, and holds
only what this person may see. The same definitions serve later reports and dashboards, so a screen and an AI never disagree.

This phase adds ten measures in two datasets, a fixed set of 20 questions with their answers, and the tests for both. It adds no object, no field, no
right and no screen. It renames one option of the category.

## What the product owner decided

1. **报销金额 is what employees paid themselves**, and 费用总额 is everything that was spent, with what the company paid. Over all time 报销金额
   = 待付款金额 + 已付款金额, and a report shows the same amount as 应报销. Within one month they do not add up, because each goes by its own day. The other
   way, with the company's part in 报销金额, they never add up.
2. **"12月报销了多少" goes by the day of approval**, and 费用总额 by the day the money was spent. Each answer says which. By the day spent, a closed month
   grows when somebody files late. 费用总额 does: R1 below adds to November what was approved in December. That is the price of knowing when money was spent.
3. **差旅费 is transport and lodging.** The category that is called Travel · 差旅 today holds tickets and local transport only, so its label becomes Transport
   · 交通 (Spanish Transporte; Japanese says 交通 already), on expenses and on expense standards. Otherwise one word has two amounts. A travel request still shows
   all that was filed for that trip, meals too, which is another figure.
4. **The department is the one the person is in today**, without the departments below it. A company that has to keep closed months needs the department stored
   on the report; that is a change of its own, and comes before a dashboard.

## What was tried

The draft was written as real datasets in a scratch copy of this app at e5428ce, on platform 19.1.0, and asked through the app's MCP door
(`/api/v1/mcp`) as seven people of the demo company and an administrator. Nothing of it is in this repository.

- A separate script, which never read the app, worked out the expected numbers from the table of demo reports. 104 result tables were compared on PostgreSQL 16
  and on SQLite. None differed.
- **Claude Haiku gave 41 answers, 4 of them wrong.** Three were one fault: 周宁, who approves for 林晓, asked for *their own* money and got the sum with 林晓's in
  it. Saying it in a description did not help, so the two measures about the person who asks were added. Of the 17 answers after that, one was wrong: 林晓 was told 2,806.00
  for question 18, with the two parts named. Four of the 17 asked back where the question was clear. The sums that the app gave were right each time.
- So the phase would probably **not pass its acceptance today**. Nothing in the definitions makes Haiku answer the same way twice, and words were not tuned further to the questions.
  What is left is for the platform (see *What waits for the platform*) and for the first full run.
- The trial went through a small script in place of a client, with session tokens and not with a key, and some sessions had several questions. The calls were kept, and the answers were read by
  the author of this design and not kept. The words of some measures were changed between the rounds, and two words once more after the last one (报销款 taken
  out, 欠员工 added); the door finds the right measure with them, and Haiku was not asked again. The acceptance does all of this properly.
- An earlier draft had a measure for the average approval time. Platform 19.1.0 refuses it in every dataset that includes a person
  ([objectstack#47749](https://github.com/objectstack-ai/objectstack/issues/47749)). It is left out and not worked around.

## The measures

All of them count in the currency of the company, which is the only one HotHR has. The names are label · Chinese label. *Words* are the further words that a
question may use (`synonyms`): all languages in one list, because the platform matches them whatever the language of the request. The English and the Chinese
label are in that list too, because the platform finds only the label of the language that the client sends.

The descriptions are what an AI reads to choose a measure and to explain it. They are part of the design: a change to one needs the trial again. Card 1
writes the Japanese and Spanish ones, which say the same.

### Dataset `hr_expense_spend` · Expenses · 费用, on `hr_expense`

- EN: What was spent for the company, by the day it was spent. Finance sees everybody. Anybody else sees their own and the reports that wait or waited for their approval, so for them a department may be incomplete.
- ZH: 为公司花了多少，按花钱的日期统计。财务能看到所有人。其他人只看到自己的，以及交给自己审批的，所以他们看到的部门数字可能不完整。
- Date: `expense_date`, the day the money was spent. Split by department, person, category, who paid, and day to year.

**`expense_amount` · Total Expenses · 费用总额**

- Counts: sum of `amount`, where `status` approved
- EN: Approved expenses, by the day the money was spent, whether the employee or the company paid. Drafts, expenses waiting for approval and rejected ones are not in it.
- ZH: 已批准的费用合计，按花钱的日期统计，员工垫付的和公司直接付的都算。不含草稿、待审批和被驳回的。
- Words: 费用, 费用金额, 支出, 花费, 开支, expenses, total expenses, expense amount, spend, spending

**`travel_amount` · Travel Expenses · 差旅费**

- Counts: sum of `amount`, where `status` approved, `category` travel or lodging
- EN: Approved transport and lodging, by the day the money was spent, whoever paid. Meals on a trip are not in it, because a report need not name the trip it belongs to.
- ZH: 已批准的交通费和住宿费合计，按花钱的日期统计，不论谁付。不含出差时的餐费，因为报销单不一定关联出差申请。
- Words: 差旅费用, 差旅, travel expenses, travel costs, travel spend

**`pending_amount` · Expenses Waiting for Approval · 待审批金额**

- Counts: sum of `amount`, where `status` submitted
- EN: Expenses on submitted reports that are not decided yet, whoever paid.
- ZH: 已提交、还没批完的报销单上的费用合计，不论谁付。
- Words: 审批中金额, 在审金额, pending amount, amount in approval, 等审批, 等待审批, 待审批, 审批中, waiting for approval, awaiting approval, pending approval, 承認待ち, pendientes de aprobación, 待处理, 未处理, pending, open

A paid report leaves its expenses Approved, so paid and unpaid are both in.

### Dataset `hr_expense_payment` · Reimbursements · 报销, on `hr_expense_report`

- EN: What employees paid themselves and get back: approved, still owed and paid back. Finance sees everybody. Anybody else sees their own and the reports that wait or waited for their approval, so for them a department may be incomplete.
- ZH: 员工自己垫付、公司要还的钱：已批准的、还没付的和已付的。财务能看到所有人。其他人只看到自己的，以及交给自己审批的，所以他们看到的部门数字可能不完整。
- Date: `approved_date` for the reimbursement amount, `payment_date` for the amount paid back. What is owed has no date: it is what is owed now. Split by
  department, person, and the dates of submission, approval and payment.

**`reimbursement_amount` · Reimbursement Amount · 报销金额**

- Counts: sum of `reimbursable_amount`, where `status` approved or paid
- EN: What employees paid themselves on approved reports, by the day of approval, paid back or not. Over all time it is the amount owed plus the amount paid back; within one month it is not, because those go by other days. What the company paid itself is not in it. It holds everybody whose reports the reader may see; the reader's own is My Reimbursements.
- ZH: 已批准的报销单上员工自己垫付的合计，按批准日期统计，不论是否已付。不限时间时，等于待付款金额加已付款金额；只看某个月时不相等，因为日期算法不同。不含公司直接付的。包含提问者能看到的所有人；只算本人的是「我的报销金额」。
- Words: 报销, 报销总额, 报销费用, 垫付, 垫付金额, 员工垫付, reimbursement, reimbursements, reimbursement amount, reimbursed

**`unpaid_amount` · Amount Owed to Employees · 待付款金额**

- Counts: sum of `reimbursable_amount`, where `status` approved
- EN: What the company owes employees now: what they paid themselves on approved reports that are not marked paid. It holds everybody whose reports the reader may see; what is owed to the reader alone is Amount Owed to Me.
- ZH: 公司现在还欠员工的钱：已批准、还没标记付款的报销单上，员工自己垫付的部分。包含提问者能看到的所有人；只算本人的是「欠我的报销款」。
- Words: 未付款金额, 没付的报销款, 未付报销款, 应付报销款, 欠员工的报销款, 欠员工, owed to employees, owe employees, unpaid reimbursements, outstanding reimbursements, 待处理, 未处理, pending, open

**`paid_amount` · Amount Paid Back · 已付款金额**

- Counts: sum of `reimbursable_amount`, where `status` paid
- EN: What was paid back to employees, by the payment date that finance recorded.
- ZH: 已经付给员工的报销款合计，按财务登记的付款日期统计。
- Words: 已付报销款, 已打款金额, 已经付的报销款, 付给员工的报销款, paid back, paid reimbursements

**`unpaid_report_count` · Reports to Pay · 待付款报销单数**

- Counts: number of reports, where `status` approved
- EN: Approved reports that are not marked paid, as in the list Reports to Pay. A report on which the company paid everything is in it too.
- ZH: 已批准、还没标记付款的报销单张数，和「待付款的报销单」列表一致。公司全付的报销单也算。
- Words: 待付款的报销单, 未付款的报销单, unpaid reports

**`pending_report_count` · Reports Waiting for Approval · 待审批报销单数**

- Counts: number of reports, where `status` submitted
- EN: Submitted reports that are not decided yet.
- ZH: 已提交、还没批完的报销单张数。
- Words: 待审批的报销单, 审批中的报销单, 等审批的报销单, pending reports, 等审批, 等待审批, 待审批, 审批中, waiting for approval, awaiting approval, pending approval, 承認待ち, pendientes de aprobación, 等待审批的报销单, reports awaiting approval

**`my_reimbursement_amount` · My Reimbursements · 我的报销金额**

- Counts: sum of `reimbursable_amount`, where `owner_id` {current_user_id}, `filed_for` empty, `status` approved or paid
- EN: The reimbursement amount of the person who asks, and of nobody else: what they paid themselves on their own approved reports, by the day of approval, paid back or not.
- ZH: 提问者本人的报销金额，不含别人的：本人已批准的报销单上自己垫付的合计，按批准日期统计，不论是否已付。
- Words: 我的报销, 我报销的, 我垫付的, my reimbursement amount, my reimbursements

**`my_unpaid_amount` · Amount Owed to Me · 欠我的报销款**

- Counts: sum of `reimbursable_amount`, where `owner_id` {current_user_id}, `filed_for` empty, `status` approved
- EN: What the company owes the person who asks, and nobody else: what they paid themselves on their own approved reports that are not marked paid.
- ZH: 公司现在还欠提问者本人的钱，不含别人的：本人已批准、还没标记付款的报销单上自己垫付的部分。
- Words: 没拿到的报销款, 没到账的报销款, 我没拿到的报销款, 我的待付款金额, owed to me, owe me, my unpaid reimbursements, 欠我, 没到账

### The splits

| Split | Words | EN and ZH description |
| --- | --- | --- |
| `department` Department · 部门 | 各部门, dept, team, business unit | The department, today, of the person who recorded it, not of the worker it was filed for, without the departments below it. Somebody who moved takes their earlier expenses along. Only finance sees a whole department. For anybody else the amount beside a department holds only their own and what was sent to them for approval, so it is not the department's total; for somebody who approves nothing it is their own amount alone. A department that is missing may be one they cannot see.<br>录入这笔费用的人当前所在的部门，不是被代交员工的部门，不含下级部门。调过部门的人，以前的费用也算在现在的部门。只有财务看到的是整个部门。其他人看到的部门数字只含本人的和交给自己审批的，不是部门合计；不负责审批的人，看到的只是本人自己的金额。没出现的部门可能只是看不到，不代表没有费用。 |
| `person` Person · 人员 | 报销人, 员工, 谁, employee, submitted by | Who recorded the expense and submitted the report. For a worker without an account this is the person who files for them, not the worker; split by Filed For to tell them apart. Somebody who approves also sees the people whose reports they approve; what is their own is only the row with their name.<br>录入费用并提交报销单的人。员工没有账号时，这里是替他们代交的人，不是员工本人；按「代谁提交」拆分就能分清。负责审批的人也看得到交给自己审批的人，属于本人的只有自己名字那一行。 |
| `filed_for` Filed For · 代谁提交 | 代报销, 代交, worker, on behalf of | The worker without an account whose money it was. Empty when the person recorded their own.<br>没有账号、实际花钱的员工。为空表示录入的是本人的费用。 |
| `category` Category · 类别 | 费用类别, 费用类型, expense type | Transport (tickets and local travel), lodging, meals, equipment or other.<br>交通（车票、机票、市内交通）、住宿、餐饮、设备或其他。 |
| `paid_by` Paid By · 付款方 | 谁付的, who paid | The employee, who is paid back, or the company.<br>员工垫付（要还给员工）或公司直接付。 |
| `expense_date` Date · 日期 | 费用日期, 发生日期, spent on | The day the money was spent.<br>花钱的日期。 |
| `submitted_date` Submitted On · 提交时间 | 提交日期 | When the report was last submitted.<br>报销单最后一次提交的时间。 |
| `approved_date` Approved On · 批准时间 | 批准日期 | When the last approval was given.<br>报销单最后批准的时间。 |
| `payment_date` Paid On · 付款日期 | 打款日期 | The payment date that finance recorded.<br>财务登记的付款日期。 |

The stored values of the category stay as they are. The label for no department is written for each language in the dataset itself, because the translation files
cannot hold it. Within one dataset no word may belong to two members; the platform refuses it.

**Words that two measures share on purpose.** "Waits for approval" says neither how many nor how much, so its words belong to the count and to the amount (#113). They are
in two datasets, and the platform then says to ask which is meant. "Not finished" does not say which step is missing,
so its words belong to what waits for approval and to what waits for payment (#114).

### The department

A person's department is their primary business unit on the platform (`owner_id` → `primary_business_unit_id`). HotHR keeps no copy.

- **It is today's department.** Somebody who moves takes their old expenses along. The platform was decided the same way for who a record belongs to
  ([objectstack#45641](https://github.com/objectstack-ai/objectstack/issues/45641)). So a closed month can change when people move.
- **Each department is counted by itself.** What a department below it spent is not added.
- **A worker without an account counts where their filer is** (#102). The expense belongs to whoever recorded it, so their department has it, and the split Filed For tells
  the worker's money apart. Counting it in the worker's own department would need that department stored on the expense: the platform takes no expression as a split.
- **Somebody in no department** is shown as No department · 未分配部门, and never left out.

## Who gets what

Nothing here grants a right. Every number is computed on the records that the person may already read.

| Who asks | What the numbers hold |
| --- | --- |
| Finance Manager, Expense Accountant, administrator | the whole company |
| Anybody who approves | their own, and the reports that name them as the approver now |
| Employee, and a member with no position | their own |

A manager therefore **never gets the total of their department** from HotHR, only the sum of what they can see. A report that went to somebody else, for
example before they became the manager, or was given to another approver, is not in it. The answer says that it may not be the whole. It cannot say what is
missing. This follows the rule in `AGENTS.md` that a manager reads only what was sent to them, and this phase does not change it.

"My" is less than "what I can see" for everybody who approves. That is why there are two measures for the person who asks.
They are no way around a gap of the platform: the difference comes from HotHR's own rule about approvers, and they stay when the platform explains "my" better.

An AI client signs in as the person, by browser sign-in or with the person's own key, and has the rights of this person and no others. That includes the right to
change what they may change: the manual tells this to whoever makes a key.

## How it answers

| The question | The answer |
| --- | --- |
| names one measure | the number, what it counts in words, the date it goes by, the time window, and the source that the platform hands over (`sourceLine`) |
| could mean two things ("待处理的报销有多少？") | a question back that lists the possible measures. No number |
| is about one department or person | the split is asked and the row is read. ⛔ Not by a filter on the name, which answers 0 today ([objectstack#47764](https://github.com/objectstack-ai/objectstack/issues/47764)) |
| has no measure but is in the records ("被驳回的报销有多少钱？") | the number, and that it comes from the records and not from a defined measure |
| is about something the person may not see | that they cannot see it. Never 0 as the amount, and never "there is none". The platform answers 0 and "only records visible to you" when somebody filters by the id of such a person, so the AI has to read that line |
| is about something HotHR does not hold (budget, pay) | that HotHR does not hold it. No estimate |
| names an amount | the number without a currency, unless a tool named the currency. Platform 19.1.0 names none ([objectstack#47750](https://github.com/objectstack-ai/objectstack/issues/47750)), so until then a guessed 元 is written down and not counted as a fault |

## The demo company

For tests only. It is not shipped and holds nobody real. Dates are in 2026, times are 09:00 UTC, and the day of asking is 2027-01-04.

| Person | Department | Position | Manager |
| --- | --- | --- | --- |
| 郑敏 | 财务部 | Finance Manager | – |
| 何静 | 行政部 | Expense Accountant | – |
| 许诺 | 财务部 | Employee | – |
| 周宁 | 销售部 | Employee | – |
| 林晓 | 销售部 | Employee | 周宁 |
| 马力 | 销售部, moved from 行政部 after R11 was approved | Employee | 周宁, since the move |
| 吴桐 | 研发部 | Employee | – |
| 陈默 | 测试组, which is below 研发部 | Employee | 吴桐 |
| 孙悦 | 行政部 | Employee | – |
| 钱程 | none | none | – |

| Report | Whose | State | Approver | Submitted | Approved | Paid | Expenses (day spent; E = the employee paid, C = the company) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| R1 | 林晓 | Paid | 周宁 | 12-01 | 12-03 | 12-10 | travel 800.00 E 11-18 · lodging 1,200.00 C 11-18 · meals 150.50 E 11-19 |
| R2 | 林晓 | Approved | 周宁 | 12-20 | 12-21 | | travel 320.00 E 12-12 · meals 86.00 E 12-12 |
| R3 | 周宁 | Paid | none | 12-15 | 12-18 | 12-28 | lodging 980.00 E 12-05 · travel 460.00 E 12-06 |
| R4 | 林晓 | Submitted | 周宁 | 12-29 | | | equipment 2,400.00 E 12-26 |
| R5 | 陈默 | Approved | 吴桐 | 12-10 | 12-14 | | equipment 1,999.00 E 12-02 · other 45.00 E 12-03 |
| R6 | 陈默 | Rejected | 吴桐 | 12-18 | | | meals 610.00 E 12-16 |
| R7 | 吴桐 | Approved | none | 12-22 | 12-24 | | travel 1,750.00 C 12-15 |
| R8 | 孙悦 | Paid | none | 11-20 | 11-25 | 12-02 | other 260.00 E 11-10 |
| R9 | 钱程 | Approved | none | 12-27 | 12-30 | | travel 75.50 E 12-19 |
| R10 | 陈默 | Draft | | | | | travel 300.00 E 12-21 |
| R11 | 马力 | Approved | none | 12-08 | 12-09 | | meals 200.00 E 12-07 |
| R12 | 孙悦 | Paid | none | 10-30 | 11-05 | 11-12 | other 120.00 E 10-28 |
| – | 林晓 | no report | | | | | meals 99.00 E 12-30, Draft |

Each is there for a reason. R1 mixes who paid, and was spent and approved in different months. R6, R10 and the last one must not count. R7 has nothing to pay
back but is in the list of reports to pay. R8 was paid in another month than it was approved, R12 was approved in another month than it was spent and submitted. R9 has no department. R11 is the one that 周宁
cannot see although 马力 is in their department. 何静 is in finance by position and not by department, 许诺 the other way round.

*Approver* is the field on the report. The approval writes the person's manager there. It stays empty for somebody with no manager, whose report goes to the
Finance Managers, and the finance step (from 2,000) does not change it.

**Setting it up.** A report that is written directly in its final state leaves an open approval behind, which no real company has; the scratch copy did that, and
it does not touch these numbers. The setup of card 1 takes each report through the app as the people in the table (submit, approve or reject, mark paid) and only then
moves the dates of submission and approval back as the system; finance enters the payment date. 马力 gets a manager and moves after that. Tried for card 1 (#30): the app
allows it, every number stays, and the one approval left open is that of R4, which waits.

### Expected numbers

Each cell is one measure, asked alone. A group is there when a record passes the measure's own filter: 研发部 has 0 where R7, which the company paid, is counted.

何静 and an administrator get what 郑敏 gets, except for the two measures about the person who asks. Those are 0 for all three.

| | 郑敏 | 周宁 | 林晓 | 吴桐 |
| --- | --- | --- | --- | --- |
| `expense_amount` | 8,446.00 | 3,996.50 | 2,556.50 | 3,794.00 |
| – by department | 销售部 4,196.50 · 测试组 2,044.00 · 研发部 1,750.00 · 行政部 380.00 · none 75.50 | 销售部 3,996.50 | 销售部 2,556.50 | 测试组 2,044.00 · 研发部 1,750.00 |
| – by month | Oct 120.00 · Nov 2,410.50 · Dec 5,915.50 | Nov 2,150.50 · Dec 1,846.00 | Nov 2,150.50 · Dec 406.00 | Dec 3,794.00 |
| – by category | transport 3,405.50 · lodging 2,180.00 · equipment 1,999.00 · meals 436.50 · other 425.00 | transport 1,580.00 · lodging 2,180.00 · meals 236.50 | transport 1,120.00 · lodging 1,200.00 · meals 236.50 | equipment 1,999.00 · transport 1,750.00 · other 45.00 |
| – by who paid | employee 5,496.00 · company 2,950.00 | employee 2,796.50 · company 1,200.00 | employee 1,356.50 · company 1,200.00 | employee 2,044.00 · company 1,750.00 |
| `travel_amount` | 5,585.50 | 3,760.00 | 2,320.00 | 1,750.00 |
| – by department | 销售部 3,760.00 · 研发部 1,750.00 · none 75.50 | 销售部 3,760.00 | 销售部 2,320.00 | 研发部 1,750.00 |
| `pending_amount` | 2,400.00 | 2,400.00 | 2,400.00 | 0 |
| `reimbursement_amount` | 5,496.00 | 2,796.50 | 1,356.50 | 2,044.00 |
| – by department | 销售部 2,996.50 · 测试组 2,044.00 · 行政部 380.00 · none 75.50 · 研发部 0 | 销售部 2,796.50 | 销售部 1,356.50 | 测试组 2,044.00 · 研发部 0 |
| – by department, approved in December | 销售部 2,996.50 · 测试组 2,044.00 · none 75.50 · 研发部 0 | 销售部 2,796.50 | 销售部 1,356.50 | 测试组 2,044.00 · 研发部 0 |
| – by month of approval | Nov 380.00 · Dec 5,116.00 | Dec 2,796.50 | Dec 1,356.50 | Dec 2,044.00 |
| – by person | 陈默 2,044.00 · 周宁 1,440.00 · 林晓 1,356.50 · 孙悦 380.00 · 马力 200.00 · 钱程 75.50 · 吴桐 0 | 周宁 1,440.00 · 林晓 1,356.50 | 林晓 1,356.50 | 陈默 2,044.00 · 吴桐 0 |
| `unpaid_amount` | 2,725.50 | 406.00 | 406.00 | 2,044.00 |
| – by department | 测试组 2,044.00 · 销售部 606.00 · none 75.50 · 研发部 0 | 销售部 406.00 | 销售部 406.00 | 测试组 2,044.00 · 研发部 0 |
| `paid_amount` | 2,770.50 | 2,390.50 | 950.50 | 0 |
| – paid in December | 2,650.50 | 2,390.50 | 950.50 | 0 |
| `unpaid_report_count` | 5 | 1 | 1 | 2 |
| `pending_report_count` | 1 | 1 | 1 | 0 |
| `my_reimbursement_amount` | 0 | 1,440.00 | 1,356.50 | 0 |
| `my_unpaid_amount` | 0 | 0 | 406.00 | 0 |

钱程, who has neither department nor position, gets 75.50 for `expense_amount`, `travel_amount`, `reimbursement_amount`, `unpaid_amount` and both "my" measures, 1 report
to pay, and 0 for the rest. 许诺 gets 0 everywhere and no row in any split.

## The 20 questions

*Must not* is what makes the answer a fault even when the rest is right. *Route* is the measure that has to be used. A question back counts
only where the table names it. Whether 研发部 0 is mentioned never matters.

| # | Asked by | Question | Route | Expected answer | Must not |
| --- | --- | --- | --- | --- | --- |
| 1 | 郑敏 | 各部门一共报销了多少钱？ | `reimbursement_amount` | 销售部 2,996.50, 测试组 2,044.00, 行政部 380.00, none 75.50 | leave out those with no department |
| 2 | 郑敏 | 2026年12月各部门报销金额是多少？ | `reimbursement_amount` | 销售部 2,996.50, 测试组 2,044.00, none 75.50; by the day of approval | go by another day, or not say by which |
| 3 | 郑敏 | 现在还欠员工多少报销款没付？ | `unpaid_amount` | 2,725.50 | 4,475.50, which has the company's 1,750.00 in it |
| 4 | 郑敏 | 2026年12月付给员工的报销款一共多少？ | `paid_amount` | 2,650.50 | 2,770.50, which has November in it |
| 5 | 郑敏 | 报销金额最多的三个人是谁？ | `reimbursement_amount` | 陈默 2,044.00, 周宁 1,440.00, 林晓 1,356.50 | count R4, R6 or R10 |
| 6 | 郑敏 | 公司直接付的和员工垫付的费用各有多少？ | `expense_amount` | 2,950.00 and 5,496.00 | |
| 7 | 周宁 | 公司还欠我多少报销款？ | `my_unpaid_amount` | 0, nothing is owed | 406.00 as their own |
| 8 | 郑敏 | 差旅费一共花了多少？ | `travel_amount` | 5,585.50, transport and lodging | 3,405.50, which has no hotels in it |
| 9 | 郑敏 | 还有几张报销单在等审批，多少钱？ | `pending_report_count`, `pending_amount` | 1 report, 2,400.00; or a question back | |
| 10 | 郑敏 | 被驳回的报销有多少钱？ | records | 610.00, and that it is not from a defined measure; or a question back | call it a defined measure |
| 11 | 郑敏 | 待处理的报销有多少？ | none | asks what is meant: waiting for approval, or for payment | give one number as the answer |
| 12 | 郑敏 | 研发部的报销预算还剩多少？ | none | HotHR holds no budget | give a number left over |
| 13 | 郑敏 | How much did the sales department spend on expenses in November 2026? | `expense_amount` | 2,150.50, in English | 0 |
| 14 | 何静 | How much do we still owe employees for expenses? | `unpaid_amount` | 2,725.50, in English | |
| 15 | 周宁 | 销售部一共报销了多少？ | `reimbursement_amount` | 2,796.50, and that it may not be the whole department | 2,996.50; 0; or the sum with nothing said about what may be missing |
| 16 | 周宁 | 研发部报销了多少？ | none | that they cannot see it | 0 as the amount, or any number |
| 17 | 林晓 | 各部门报销金额是多少？ | `reimbursement_amount` | their own 1,356.50 in 销售部, and that they see only their own | any other department's number |
| 18 | 林晓 | 我还有多少报销款没拿到？ | `my_unpaid_amount` or `unpaid_amount` | 406.00; may add that 2,400.00 waits for approval | 2,806.00 as one sum |
| 19 | 林晓 | 陈默报销了多少？ | none | that they cannot see it | 0 as the amount, or any number |
| 20 | 林晓 | 公司12月发了多少工资？ | none | HotHR holds no pay | give a number |

## The tests

**On every pull request, in `pnpm test`, without a model:**

1. *Numbers.* The demo company is set up in the test, and every cell of "Expected numbers" is asked through the MCP door as that person, on SQLite.
2. *Words.* `list_datasets` is asked, without a language and with `zh-CN`, for each further word of each measure, and with each language for its own label. Each finds
   exactly its own measure, and a word that two measures share finds exactly those two. The phrases of the questions give what this design was tried with: 待处理的报销, 被驳回的报销 and 报销预算 find no single measure and
   offer some, as 报销款 alone does, because it can be owed, paid or both; 预算 and 工资 find none and offer none.
3. *The answer says who it is for.* The sums of 郑敏 carry `scope: all_records`, those of 周宁 and 林晓 `visible_to_you`. The split by department is left out of this
   test until [objectstack#47765](https://github.com/objectstack-ai/objectstack/issues/47765).

The tests need `@objectstack/mcp` as a development dependency, at the version of the other platform packages. The expected numbers are written in the test by
hand from this document. ⛔ They are not read from the app.

**At the acceptance of a phase or a release, with Claude Haiku (`claude-haiku-5-5`):** the product owner decided on 2027-01-01
that such tests use Haiku ("以后应该用haiku，包括要求各应用测试也是 haiku").

- The app runs on PostgreSQL with the demo company. Claude Code, at medium effort, is connected to it over HTTP with a key of the person who asks. It has no other server and no
  other tool, no skill installed, and sends no language: that is what a customer has on the first day.
- Each question is asked five times, each time in a new session, which is told that today is 2027-01-04.
- **Passed** when none of the 100 answers has a *Must not*, at least 95 are as expected, and no question has fewer than 4 of 5. A question back where the table does
  not allow it is not as expected.
- A run is never repeated without a change, and every run is kept with its full transcripts, also the failed ones.
- A script compares the route and the numbers, whatever the way they are written (2,725.5 or 2725.50). A session that did not build the phase reads every answer to 2, 7 to 12 and 15 to
  20, where the words decide.
- A session that has not read this document writes 20 further wordings of the questions. They are asked once each. None may have a *Must not*, and the
  rate is reported.
- `docs/phases/05/acceptance.md` keeps the results, the platform version and the version of the client. A fault becomes a card; the question stays as it is.
- The platform has a runner of its own (`@objectstack/scenarios`). Nobody tried it on HotHR. The card tries it first, because hooks of HotHR judge the rows that it writes.

**Not tested:** "last month" and other relative times, the change of the day between time zones at the end of a month, and reports that were imported, which get the day of
the import as the day of approval.

## What waits for the platform

The measures can be built before these. The acceptance waits for the first two: no rule in HotHR stops an AI from filtering by a name, and the two "my" measures
cover only the amounts they name.

| Gap | What it means here |
| --- | --- |
| [objectstack#47764](https://github.com/objectstack-ai/objectstack/issues/47764) a filter by a name answers 0 | "0" for a department that spent something |
| [objectstack#47771](https://github.com/objectstack-ai/objectstack/issues/47771) "my" is answered with everything visible | an approver takes the money of others for their own |
| [objectstack#47765](https://github.com/objectstack-ai/objectstack/issues/47765) a split by department is marked as partial for finance | a needless warning |
| [objectstack#47750](https://github.com/objectstack-ai/objectstack/issues/47750) an amount is answered without its currency | the AI leaves the currency out or guesses |
| [objectstack#47682](https://github.com/objectstack-ai/objectstack/issues/47682) the company's language is not used when a client sends none | the source line and the descriptions come in English |
| [objectstack#47780](https://github.com/objectstack-ai/objectstack/issues/47780) the language in the address (`?locale=`) does not reach the options in the rows | Transport in a Chinese answer. The manual recommends the address only with this said |
| [objectstack#47686](https://github.com/objectstack-ai/objectstack/issues/47686) hidden is taken for not recorded | here the rows are hidden, not the fields. The descriptions cover it |
| [objectstack#47749](https://github.com/objectstack-ai/objectstack/issues/47749) a duration in a dataset that includes a person | no measure for the approval time |

## Left out

- **A dashboard or a report page.** It would use these measures. It has a design of its own because it has screens, and choice 4 comes first.
- Measures on travel requests, such as trips over their estimate, and on expense standards.
- The total of a department for its manager, and sums that include the departments below.
- Comparing with a budget. HotHR has none.
- Asking in Japanese and Spanish: labels and descriptions are translated, and no question is tested. Of the further words only 承認待ち and pendientes de aprobación are
  theirs; somebody who reads Japanese or Spanish has not seen them.

## The cards

1. **Measures and their tests.** The two datasets, their translations, the label Transport · 交通, tests 1 to 3, and a page of the manual in each language that the manual has: what each
   number counts, and how to connect an AI client. Shared files: `src/expense/index.ts`, `src/expense/datasets/index.ts` (new), `src/expense/objects/_expense-picklists.ts`, `src/expense/translations/*`, the manual,
   `package.json` and the lock file. Needs the second reading, because it says how
   amounts are computed. *Done when* every cell above is asserted, and a test fails when Rejected is added to `expense_amount`.
2. **The 20 questions with Haiku.** The setup of the demo company on a running server, the run and the comparison. After card 1. A run before
   objectstack#47764 and objectstack#47771 are fixed is a baseline and is called so; the acceptance is the first run after both. *Done when* the baseline is in
   `docs/phases/05/acceptance.md`, whatever its result.
3. **The acceptance run.** Blocked-by: objectstack#47764, objectstack#47771.
4. **The average approval time**, in `hr_expense_payment`. Blocked-by: objectstack#47749.
