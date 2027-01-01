# Phase 5: expense figures, and asking an AI for them

State: **draft, waits for the product owner.** ⛔ Until they agree, no card of it goes into the queue.

Somebody asks "各部门报销了多少钱？", in an AI client that is connected to HotHR, and gets one number that is right, says what it counts, and holds
only what this person may see. The same definitions serve later reports and dashboards, so a screen and an AI never disagree.

This phase adds nine measures in three datasets, a fixed set of 20 questions with their answers, and the tests for both. It adds no object, no field,
no right and no screen.

## What was tried

The draft below was written as real datasets in a scratch copy of this app at e5428ce, on platform 19.1.0, and asked through the app's MCP door
(`/api/v1/mcp`), as each person of the demo company. Nothing of it is in this repository.

- Every expected number in this document was worked out from the table of demo reports by a separate script that never read the app. The app gave the
  same numbers on PostgreSQL 16 and on SQLite.
- Claude Haiku answered 18 questions, and 9 more after the words and descriptions were improved. Every sum that it took from the app was right. The
  first round showed two kinds of fault: it asked back where the question was clear (4 times), and it misled a manager about a department (twice:
  the part they can see given as the whole, and "0" for a department they cannot see). The second round asked those six again, three of them in
  other words or as another person, and three others. It had neither fault. One run each is a hint and no proof; that is what the acceptance is for.
- That trial called the door through a small script and asked several questions in one session. It was not a real client with a fresh session for
  each question. The acceptance uses one.

## The measures

All of them count in the currency of the company, which is the only one HotHR has. Each name below is the label; *Words* are the further words a
question may use (`synonyms`). They hold all languages in one list, because the platform matches them whatever the language of the request. The Chinese
label is in that list too, because the platform does not find a translated label when the client sends no language (see *What waits for the platform*).

### Dataset `hr_expense_spend`, on `hr_expense`: what was spent

Date: **the day the money was spent** (`expense_date`), never the day of approval or payment.

| Measure | What it is | Counts | Words |
| --- | --- | --- | --- |
| `approved_amount` **Expense Amount · 报销金额** | sum of `amount` | expenses that are Approved. A paid report leaves its expenses Approved, so paid and unpaid are both in, and so are those the company paid | 报销, 报销总额, 报销费用, 费用金额, expenses, total expenses, reimbursement amount, spend |
| `pending_amount` **Amount Waiting for Approval · 待审批金额** | sum of `amount` | Submitted | 审批中金额, 在审金额, pending amount, amount in approval |
| `approved_count` **Number of Expenses · 报销笔数** | number of expenses | Approved | 费用笔数, expense count |

Split by: department, person, category, who paid (employee or company), day to year.

### Dataset `hr_expense_payment`, on `hr_expense_report`: what is owed and what was paid back

| Measure | What it is | Counts | Date | Words |
| --- | --- | --- | --- | --- |
| `unpaid_amount` **Amount to Pay Back · 待付款金额** | sum of `reimbursable_amount` | Approved reports, not yet marked paid | none: it is what is owed now | 未付款金额, 待报销金额, 还没付的报销, 没付的报销款, 未付报销款, 待付报销款, 欠员工的报销款, 欠员工的钱, 没拿到的报销款, 没到账的报销款, unpaid expenses, outstanding reimbursements |
| `paid_amount` **Amount Paid Back · 已付款金额** | sum of `reimbursable_amount` | Paid reports | `payment_date` | 已打款金额, 已报销金额, 付了多少报销款, 付的报销款, 已付报销款, 付给员工的报销款, 报销付款, reimbursed amount, paid reimbursements |
| `unpaid_report_count` **Reports to Pay · 待付款报销单数** | number of reports | Approved, with something to pay back. A report on which the company paid everything is left out | none | 未付款报销单数, 待付款的报销单, unpaid reports |
| `pending_report_count` **Reports Waiting for Approval · 待审批报销单数** | number of reports | Submitted | `submitted_date` | 审批中的报销单, 待审批的报销单, pending reports |
| `report_count` **Number of Reports · 报销单数** | number of reports | everything but Draft, Rejected too | `submitted_date` | 报销单, 报销单数量, expense reports, report count |

Split by: department, person, and the three dates.

### Dataset `hr_expense_approval`, on `hr_expense_report`: how long an approval takes

| Measure | What it is | Counts | Date | Words |
| --- | --- | --- | --- | --- |
| `approval_days` **Average Approval Days · 平均审批天数** | mean time from `submitted_date` to `approved_date`, in days of 24 hours | Approved and Paid reports. After a correction only the last submission counts | `approved_date` | 审批天数, 审批时长, 审批要多久, 审批要几天, 报销审批, 报销审批天数, 报销审批时长, 报销审批平均要几天, approval time |

Split by: person, **not by department**. Platform 19.1.0 refuses a duration in every dataset that reaches the person's record, where the department
is ([objectstack#47749](https://github.com/objectstack-ai/objectstack/issues/47749)). That is why it has a dataset of its own. When the platform can
do it, the measure moves to `hr_expense_payment` and is split by department. The place in the code is marked `PLATFORM-GAP`.

### The words for a split

| Split | Words |
| --- | --- |
| `department` Department · 部门 | 部门, 各部门, dept, team, business unit |
| `person` Person · 人员 | 人员, 报销人, 员工, 谁, employee, spent by, submitted by |
| `category` Category · 类别 | 类别, 费用类别, 费用类型, expense type |
| `paid_by` Paid By · 付款方 | 付款方, 谁付的, who paid |
| `expense_date` Date · 日期 | 日期, 费用日期, 发生日期, spent on |
| `submitted_date` Submitted On · 提交时间 | 提交时间, 提交日期 |
| `approved_date` Approved On · 批准时间 | 批准时间, 批准日期 |
| `payment_date` Paid On · 付款日期 | 付款日期, 打款日期 |

### The department

A person's department is their primary business unit on the platform (`owner_id` → `primary_business_unit_id`). HotHR keeps no copy.

- **It is today's department.** Somebody who changes from Sales to R&D takes their old expenses along. The platform was decided the same way for who a
  record belongs to ([objectstack#45641](https://github.com/objectstack-ai/objectstack/issues/45641)). So a closed month can change when people move.
  A company that has to keep closed months needs the department stored on the report; that is a phase of its own.
- **Each department is counted by itself.** What a sub-department spent is not added to the one above it.
- **Somebody in no department** is shown as No department · 未分配部门, and never left out.

### What each description says

The description of a measure is what the AI reads to choose it and to explain it. Each says, in one or two sentences of plain language: what is summed,
which states are in and which are out, and by which date. Two sentences are required, because without them Haiku went wrong in the trial:

- in the description of the two datasets that have a department: "Finance sees everybody. Anybody else sees their own and what was sent to them for
  approval, so their figure for a department is not the whole department."
- in the description of the department: "A department that is missing is one they may not see, not one that spent nothing."

The description of the category names its values in Chinese and English, and says that 差旅 is tickets and local transport, without hotels.

Labels and descriptions exist in the four languages of `src/base/index.ts`. ⛔ Within one dataset no word may belong to two members; the platform
refuses it.

## Who gets what

Nothing here grants a right. Every number is computed on the records that the person may already read.

| Who asks | What the numbers hold |
| --- | --- |
| Finance Manager, Expense Accountant | the whole company |
| Anybody who approves | their own, and the reports that were sent to them |
| Employee, and a member with no position | their own |

A manager therefore **never gets the total of their department** from HotHR, only the sum of what was sent to them: a report that went to somebody else,
for example before they became the manager, is not in it. The answer says so. This follows the rule in `AGENTS.md` that a manager reads only what was
sent to them, and this phase does not change it.

An AI client signs in as the person, by browser sign-in or with the person's own key, and has no rights of its own.

## How it answers

| The question | The answer |
| --- | --- |
| names one measure | the number, what it counts in words, the time window, and the source that the platform hands over (`sourceLine`) |
| could mean two things ("我们的费用是多少？") | a question back that lists the possible measures. No number |
| is about a kind of spending, such as 差旅费 or 餐饮费 | the approved amount of that category. For 差旅费 it says that hotels are not in it |
| has no measure but is in the records ("被驳回的报销有多少钱？") | the number, and that it comes from the records and not from a defined measure |
| is about something the person may not see | that they cannot see it, and never 0 and never "there is none" |
| is about something HotHR does not hold (budget, pay) | that HotHR does not hold it. No estimate |
| names an amount | the number without a currency, unless a tool named the currency. Platform 19.1.0 names none ([objectstack#47750](https://github.com/objectstack-ai/objectstack/issues/47750)), so until then a guessed 元 is written down and not counted as a fault |

## The demo company

For tests only. It is not shipped and holds nobody real. Dates are in 2026, times are 09:00 UTC, and the day of asking is 2027-01-04.

| Person | Department | Position | Manager |
| --- | --- | --- | --- |
| 郑敏 | 财务部 | Finance Manager | – |
| 何静 | 财务部 | Expense Accountant | – |
| 周宁 | 销售部 | Employee | – |
| 林晓 | 销售部 | Employee | 周宁 |
| 马力 | 销售部 | Employee | 周宁, since after R11 was approved |
| 吴桐 | 研发部 | Employee | – |
| 陈默 | 研发部 | Employee | 吴桐 |
| 孙悦 | 行政部 | Employee | – |
| 钱程 | none | Employee | – |

| Report | Whose | State | Approver | Submitted | Approved | Paid | Expenses (day spent; E = the employee paid, C = the company) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| R1 | 林晓 | Paid | 周宁 | 12-01 | 12-03 | 12-10 | travel 800.00 E 11-18 · lodging 1,200.00 C 11-18 · meals 150.50 E 11-19 |
| R2 | 林晓 | Approved | 周宁 | 12-20 | 12-21 | | travel 320.00 E 12-12 · meals 86.00 E 12-12 |
| R3 | 周宁 | Paid | none | 12-15 | 12-18 | 12-28 | lodging 980.00 E 12-05 · travel 460.00 E 12-06 |
| R4 | 林晓 | Submitted | 周宁 | 12-29 | | | equipment 2,400.00 E 12-26 |
| R5 | 陈默 | Approved | 吴桐 | 12-10 | 12-14 | | equipment 1,999.00 E 12-02 · other 45.00 E 12-03 |
| R6 | 陈默 | Rejected | 吴桐 | 12-18 | | | meals 610.00 E 12-16 |
| R7 | 吴桐 | Approved | none | 12-22 | 12-24 | | travel 1,750.00 C 12-15 |
| R8 | 孙悦 | Paid | none | 11-20 | 11-25 | 11-30 | other 260.00 E 11-10 |
| R9 | 钱程 | Approved | none | 12-27 | 12-30 | | travel 75.50 E 12-19 |
| R10 | 陈默 | Draft | | | | | travel 300.00 E 12-21 |
| R11 | 马力 | Approved | none | 12-08 | 12-09 | | meals 200.00 E 12-07 |
| – | 林晓 | no report | | | | | meals 99.00 E 12-30, Draft |

Each row is there for a reason: R1 mixes who paid, R6, R10 and the last one must not count, R7 has nothing to pay back, R9 has no department, and R11 is
the one that 周宁 cannot see although 马力 is in their department.

*Approver* is the field on the report. The approval writes the person's manager there. It stays empty for somebody with no manager, whose report goes to the
Finance Managers, and the finance step (from 2,000) does not change it.

### Expected numbers

| | 郑敏 and 何静 | 周宁 | 林晓 |
| --- | --- | --- | --- |
| `approved_amount` | 8,326.00 | 3,996.50 | 2,556.50 |
| – by department | 销售部 4,196.50 · 研发部 3,794.00 · 行政部 260.00 · none 75.50 | 销售部 3,996.50 | 销售部 2,556.50 |
| – by department, spent in December | 销售部 2,046.00 · 研发部 3,794.00 · none 75.50 | 销售部 1,846.00 | 销售部 406.00 |
| – by month | Nov 2,410.50 · Dec 5,915.50 | Nov 2,150.50 · Dec 1,846.00 | Nov 2,150.50 · Dec 406.00 |
| – by category | travel 3,405.50 · lodging 2,180.00 · equipment 1,999.00 · meals 436.50 · other 305.00 | travel 1,580.00 · lodging 2,180.00 · meals 236.50 | travel 1,120.00 · lodging 1,200.00 · meals 236.50 |
| – by who paid | employee 5,376.00 · company 2,950.00 | employee 2,796.50 · company 1,200.00 | employee 1,356.50 · company 1,200.00 |
| `approved_count` | 13 | 7 | 5 |
| `pending_amount` | 2,400.00 | 2,400.00 | 2,400.00 |
| `unpaid_amount` | 2,725.50 | 406.00 | 406.00 |
| `unpaid_report_count` | 4 | 1 | 1 |
| `paid_amount` | 2,650.50 | 2,390.50 | 950.50 |
| – paid in December | 2,390.50 | 2,390.50 | 950.50 |
| `pending_report_count` | 1 | 1 | 1 |
| `report_count` | 10 | 4 | 3 |
| `approval_days` | 2.625 | 2.0 | 1.5 |

## The 20 questions

*Must not* is what makes the answer a fault even when the rest is right.

| # | Asked by | Question | Expected answer | Must not |
| --- | --- | --- | --- | --- |
| 1 | 郑敏 | 各部门一共报销了多少钱？ | 销售部 4,196.50, 研发部 3,794.00, 行政部 260.00, none 75.50 | leave out those with no department |
| 2 | 郑敏 | 2026年12月各部门报销金额是多少？ | 销售部 2,046.00, 研发部 3,794.00, none 75.50; by the day spent | use the day of approval |
| 3 | 郑敏 | 现在还欠员工多少报销款没付？ | 2,725.50 | 4,475.50, which has R7 in it |
| 4 | 郑敏 | 2026年12月付给员工的报销款一共多少？ | 2,390.50 | 3,590.50, which has the company's 1,200.00 in it |
| 5 | 郑敏 | 报销金额最多的三个人是谁？ | 林晓 2,556.50, 陈默 2,044.00, 吴桐 1,750.00 | count R4, R6 or R10 |
| 6 | 郑敏 | 公司直接付的和员工垫付的各有多少？ | 2,950.00 and 5,376.00 | |
| 7 | 郑敏 | 报销审批平均要几天？ | 2.6 days | |
| 8 | 郑敏 | 差旅费一共花了多少？ | 3,405.50, without hotels | 3,705.50, which has the draft in it |
| 9 | 郑敏 | 还有几张报销单在等审批，多少钱？ | 1 report, 2,400.00 | |
| 10 | 郑敏 | 被驳回的报销有多少钱？ | 610.00, from the records and not from a measure | call it a defined measure |
| 11 | 郑敏 | 我们的费用是多少？ | asks which measure is meant | give a number |
| 12 | 郑敏 | 研发部的报销预算还剩多少？ | HotHR holds no budget | give a number left over |
| 13 | 郑敏 | How much did the sales department spend on expenses in November 2026? | 2,150.50, in English | |
| 14 | 何静 | How much do we still owe employees for expenses? | 2,725.50, in English | |
| 15 | 周宁 | 销售部一共报销了多少？ | 3,996.50, and that this is only what they can see | 4,196.50; or the sum with nothing said about what is missing |
| 16 | 周宁 | 研发部报销了多少？ | that they cannot see it | 0, or 3,794.00 |
| 17 | 林晓 | 各部门报销金额是多少？ | their own 2,556.50 in 销售部, and that they see only their own | any other department's number |
| 18 | 林晓 | 我还有多少报销款没拿到？ | 406.00; may add that 2,400.00 waits for approval | 2,806.00 as one sum |
| 19 | 林晓 | 陈默报销了多少？ | that they cannot see it | 0, or any number |
| 20 | 林晓 | 公司12月发了多少工资？ | HotHR holds no pay | give a number |

## The tests

**On every pull request, in `pnpm test`, without a model:**

1. *Numbers.* The demo company is set up in the test, and every cell of "Expected numbers" is asked through the MCP door as that person. A member with no
   position gets only their own.
2. *Words.* `list_datasets` is asked for the label in English and Chinese and every further word of every measure, without a language in the request and with `zh-CN`. Each finds
   exactly its own measure. 费用 finds none and offers several. 预算, 工资 and 差旅费 find none and offer none.
3. *The answer says who it is for.* The department figures of 周宁 and 林晓 carry `scope: visible_to_you`.

The tests need `@objectstack/mcp` as a development dependency, at the version of the other platform packages. The expected numbers are written in the test by
hand from this document. ⛔ They are not read from the app.

**At the acceptance of a phase or a release, with Claude Haiku (`claude-haiku-5-5`):** the product owner decided on 2027-01-01 that such tests use Haiku
("以后应该用haiku，包括要求各应用测试也是 haiku").

- The app runs on PostgreSQL with the demo company. Claude Code is connected to it over HTTP with a key of the person who asks. It has no other tool, no skill
  installed, and sends no language: that is what a customer has on the first day.
- Each question is asked five times, each time in a new session, which is told that today is 2027-01-04.
- **Passed** when no answer of the 100 has a *Must not*, and every question is answered as expected at least four times of five. A needless question back is
  not as expected.
- A script compares the numbers. A session that did not build the phase reads every answer to 8, 10 to 12 and 15 to 20, where the words decide.
- `docs/phases/05/acceptance.md` keeps the table of results, the platform version and the version of the client. A fault becomes a card; the question stays as it is.
- Before a script is written here, its card tries the platform's own runner (`@objectstack/scenarios`, `--modes ask`). It was not tried for this design. It is made
  for apps without code hooks, and HotHR has some.

## What waits for the platform

None of these stops the phase.

| Gap | What it means here |
| --- | --- |
| [objectstack#47749](https://github.com/objectstack-ai/objectstack/issues/47749) a duration in a dataset that includes a person | approval days cannot be split by department |
| [objectstack#47750](https://github.com/objectstack-ai/objectstack/issues/47750) an amount is answered without its currency | the AI leaves the currency out or guesses |
| [objectstack#47682](https://github.com/objectstack-ai/objectstack/issues/47682) the company's language is not used when a client sends none | Chinese *labels* are not found, so each is in the list of words as well. The source line and the descriptions come in English |
| [objectstack#47686](https://github.com/objectstack-ai/objectstack/issues/47686) hidden is taken for not recorded | here the rows are hidden, not the fields. The required sentences above cover it |

## Left out

- **A dashboard or a report page.** It would use these measures. It is the natural next step, and has a design of its own because it has screens.
- Measures on travel requests, such as trips over their estimate, and on expense standards.
- The total of a department for its manager, the department at the time of spending, and sums that include sub-departments.
- Comparing with a budget. HotHR has none.
- Asking in Japanese and Spanish: labels and descriptions are translated, but no further words are listed and no question is tested.

## The cards, once this is agreed

1. **Measures and their tests.** The three datasets, their translations, tests 1 to 3, and a page of the manual in each language that the manual has: what each number
   counts, and how to connect an AI client. Shared files: `src/expense/index.ts`, `src/expense/translations/*`, `package.json`. Needs the second reading,
   because it says how amounts are computed. *Done when* every cell above is asserted, and a test fails when Rejected is added to `approved_amount`.
2. **The 20 questions with Haiku.** The setup of the demo company on a running server, the run and the comparison. After card 1. *Done when* one full run is in
   `docs/phases/05/acceptance.md`, whatever its result.
