// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import { defineDataset } from '@objectstack/spec/ui';

/**
 * The expense figures (docs/phases/05/design.md): one definition each, for an
 * AI client that asks over MCP and for later reports. A description is what an
 * AI reads to choose a measure and to explain it, and the synonyms hold all
 * languages in one list. ⛔ Both are part of the design: a change to one needs
 * its trial again.
 *
 * PLATFORM-GAP objectstack-ai/objectstack#47749: the average approval time is
 * missing, because a duration is refused in a dataset that includes a person.
 *
 * PLATFORM-GAP objectstack-ai/objectstack#48227: split by Filed For, an approver who may not
 * open the worker's record reads its id and not the name.
 *
 * PLATFORM-GAP objectstack-ai/objectstack#48389: an assistant that was signed in through the browser is
 * refused the split by Filed For as soon as it holds a worker.
 */

export const ExpenseSpendDataset = defineDataset({
  name: 'hr_expense_spend',
  label: 'Expenses',
  description: 'What was spent for the company, by the day it was spent. Finance sees everybody. Anybody else sees their own and the reports that wait or waited for their approval, so for them a department may be incomplete.',
  object: 'hr_expense',
  include: ['owner_id'],
  dimensions: [
    {
      name: 'department',
      label: 'Department',
      field: 'owner_id.primary_business_unit_id',
      type: 'lookup',
      nullLabel: { en: 'No department', 'zh-CN': '未分配部门', 'ja-JP': '部署なし', 'es-ES': 'Sin departamento' },
      synonyms: ['部门', '各部门', 'dept', 'team', 'business unit'],
      description: 'The department, today, of the person who recorded it, not of the worker it was filed for, without the departments below it. Somebody who moved takes their earlier expenses along. Only finance sees a whole department. For anybody else the amount beside a department holds only their own and what was sent to them for approval, so it is not the department\'s total; for somebody who approves nothing it is their own amount alone. A department that is missing may be one they cannot see.',
    },
    {
      name: 'person',
      label: 'Person',
      field: 'owner_id',
      type: 'lookup',
      synonyms: ['人员', '报销人', '员工', '谁', 'employee', 'submitted by'],
      description: 'Who recorded the expense and submitted the report. For a worker without an account this is the person who files for them, not the worker; split by Filed For to tell them apart. Somebody who approves also sees the people whose reports they approve; what is their own is only the row with their name.',
    },
    {
      name: 'filed_for',
      label: 'Filed For',
      field: 'filed_for',
      type: 'lookup',
      nullLabel: { en: 'Own expenses', 'zh-CN': '本人的费用', 'ja-JP': '本人の経費', 'es-ES': 'Gastos propios' },
      synonyms: ['代谁提交', '代报销', '代交', 'worker', 'on behalf of'],
      description: 'The worker without an account whose money it was. Empty when the person recorded their own.',
    },
    {
      name: 'category',
      label: 'Category',
      field: 'category',
      synonyms: ['类别', '费用类别', '费用类型', 'expense type'],
      description: 'Transport (tickets and local travel), lodging, meals, equipment or other.',
    },
    {
      name: 'paid_by',
      label: 'Paid By',
      field: 'paid_by',
      synonyms: ['付款方', '谁付的', 'who paid'],
      description: 'The employee, who is paid back, or the company.',
    },
    {
      name: 'expense_date',
      label: 'Date',
      field: 'expense_date',
      type: 'date',
      dateGranularity: 'month',
      synonyms: ['日期', '费用日期', '发生日期', 'spent on'],
      description: 'The day the money was spent.',
    },
  ],
  measures: [
    {
      name: 'expense_amount',
      label: 'Total Expenses',
      aggregate: 'sum',
      field: 'amount',
      format: '0,0.00',
      filter: { status: 'approved' },
      synonyms: ['费用总额', '费用', '费用金额', '支出', '花费', '开支', 'expenses', 'total expenses', 'expense amount', 'spend', 'spending'],
      description: 'Approved expenses, by the day the money was spent, whether the employee or the company paid. Drafts, expenses waiting for approval and rejected ones are not in it.',
    },
    {
      name: 'travel_amount',
      label: 'Travel Expenses',
      aggregate: 'sum',
      field: 'amount',
      format: '0,0.00',
      filter: { status: 'approved', category: { $in: ['travel', 'lodging'] } },
      synonyms: ['差旅费', '差旅费用', '差旅', 'travel expenses', 'travel costs', 'travel spend'],
      description: 'Approved transport and lodging, by the day the money was spent, whoever paid. Meals on a trip are not in it, because a report need not name the trip it belongs to.',
    },
    {
      name: 'pending_amount',
      label: 'Expenses Waiting for Approval',
      aggregate: 'sum',
      field: 'amount',
      format: '0,0.00',
      filter: { status: 'submitted' },
      synonyms: ['Expenses Waiting for Approval', '待审批金额', '审批中金额', '在审金额', 'pending amount', 'amount in approval', '等审批', '等待审批', '待审批', '审批中', 'waiting for approval', 'awaiting approval', 'pending approval', '承認待ち', 'pendientes de aprobación', '待处理', '未处理', 'pending', 'open'],
      description: 'Expenses on submitted reports that are not decided yet, whoever paid.',
    },
  ],
});

export const ExpensePaymentDataset = defineDataset({
  name: 'hr_expense_payment',
  label: 'Reimbursements',
  description: 'What employees paid themselves and get back: approved, still owed and paid back. Finance sees everybody. Anybody else sees their own and the reports that wait or waited for their approval, so for them a department may be incomplete.',
  object: 'hr_expense_report',
  include: ['owner_id'],
  dimensions: [
    {
      name: 'department',
      label: 'Department',
      field: 'owner_id.primary_business_unit_id',
      type: 'lookup',
      nullLabel: { en: 'No department', 'zh-CN': '未分配部门', 'ja-JP': '部署なし', 'es-ES': 'Sin departamento' },
      synonyms: ['部门', '各部门', 'dept', 'team', 'business unit'],
      description: 'The department, today, of the person who recorded it, not of the worker it was filed for, without the departments below it. Somebody who moved takes their earlier expenses along. Only finance sees a whole department. For anybody else the amount beside a department holds only their own and what was sent to them for approval, so it is not the department\'s total; for somebody who approves nothing it is their own amount alone. A department that is missing may be one they cannot see.',
    },
    {
      name: 'person',
      label: 'Person',
      field: 'owner_id',
      type: 'lookup',
      synonyms: ['人员', '报销人', '员工', '谁', 'employee', 'submitted by'],
      description: 'Who recorded the expense and submitted the report. For a worker without an account this is the person who files for them, not the worker; split by Filed For to tell them apart. Somebody who approves also sees the people whose reports they approve; what is their own is only the row with their name.',
    },
    {
      name: 'filed_for',
      label: 'Filed For',
      field: 'filed_for',
      type: 'lookup',
      nullLabel: { en: 'Own expenses', 'zh-CN': '本人的费用', 'ja-JP': '本人の経費', 'es-ES': 'Gastos propios' },
      synonyms: ['代谁提交', '代报销', '代交', 'worker', 'on behalf of'],
      description: 'The worker without an account whose money it was. Empty when the person recorded their own.',
    },
    {
      name: 'submitted_date',
      label: 'Submitted On',
      field: 'submitted_date',
      type: 'date',
      dateGranularity: 'month',
      synonyms: ['提交时间', '提交日期'],
      description: 'When the report was last submitted.',
    },
    {
      name: 'approved_date',
      label: 'Approved On',
      field: 'approved_date',
      type: 'date',
      dateGranularity: 'month',
      synonyms: ['批准时间', '批准日期'],
      description: 'When the last approval was given.',
    },
    {
      name: 'payment_date',
      label: 'Paid On',
      field: 'payment_date',
      type: 'date',
      dateGranularity: 'month',
      synonyms: ['付款日期', '打款日期'],
      description: 'The payment date that finance recorded.',
    },
  ],
  measures: [
    {
      name: 'reimbursement_amount',
      label: 'Reimbursement Amount',
      aggregate: 'sum',
      field: 'reimbursable_amount',
      format: '0,0.00',
      filter: { status: { $in: ['approved', 'paid'] } },
      synonyms: ['报销金额', '报销', '报销总额', '报销费用', '垫付', '垫付金额', '员工垫付', 'reimbursement', 'reimbursements', 'reimbursement amount', 'reimbursed'],
      description: 'What employees paid themselves on approved reports, by the day of approval, paid back or not. Over all time it is the amount owed plus the amount paid back; within one month it is not, because those go by other days. What the company paid itself is not in it. It holds everybody whose reports the reader may see; the reader\'s own is My Reimbursements.',
    },
    {
      name: 'unpaid_amount',
      label: 'Amount Owed to Employees',
      aggregate: 'sum',
      field: 'reimbursable_amount',
      format: '0,0.00',
      filter: { status: 'approved' },
      synonyms: ['Amount Owed to Employees', '待付款金额', '未付款金额', '没付的报销款', '未付报销款', '应付报销款', '欠员工的报销款', '欠员工', 'owed to employees', 'owe employees', 'unpaid reimbursements', 'outstanding reimbursements', '待处理', '未处理', 'pending', 'open'],
      description: 'What the company owes employees now: what they paid themselves on approved reports that are not marked paid. It holds everybody whose reports the reader may see; what is owed to the reader alone is Amount Owed to Me.',
    },
    {
      name: 'paid_amount',
      label: 'Amount Paid Back',
      aggregate: 'sum',
      field: 'reimbursable_amount',
      format: '0,0.00',
      filter: { status: 'paid' },
      synonyms: ['Amount Paid Back', '已付款金额', '已付报销款', '已打款金额', '已经付的报销款', '付给员工的报销款', 'paid back', 'paid reimbursements'],
      description: 'What was paid back to employees, by the payment date that finance recorded.',
    },
    {
      name: 'unpaid_report_count',
      label: 'Reports to Pay',
      aggregate: 'count',
      filter: { status: 'approved' },
      synonyms: ['Reports to Pay', '待付款报销单数', '待付款的报销单', '未付款的报销单', 'unpaid reports'],
      description: 'Approved reports that are not marked paid, as in the list Reports to Pay. A report on which the company paid everything is in it too.',
    },
    {
      name: 'pending_report_count',
      label: 'Reports Waiting for Approval',
      aggregate: 'count',
      filter: { status: 'submitted' },
      synonyms: ['Reports Waiting for Approval', '待审批报销单数', '待审批的报销单', '审批中的报销单', '等审批的报销单', 'pending reports', '等审批', '等待审批', '待审批', '审批中', 'waiting for approval', 'awaiting approval', 'pending approval', '承認待ち', 'pendientes de aprobación', '等待审批的报销单', 'reports awaiting approval'],
      description: 'Submitted reports that are not decided yet.',
    },
    {
      name: 'my_reimbursement_amount',
      label: 'My Reimbursements',
      aggregate: 'sum',
      field: 'reimbursable_amount',
      format: '0,0.00',
      // Without what they filed for a worker, who is paid instead of them.
      filter: { owner_id: '{current_user_id}', filed_for: null, status: { $in: ['approved', 'paid'] } },
      synonyms: ['我的报销金额', '我的报销', '我报销的', '我垫付的', 'my reimbursement amount', 'my reimbursements'],
      description: 'The reimbursement amount of the person who asks, and of nobody else: what they paid themselves on their own approved reports, by the day of approval, paid back or not.',
    },
    {
      name: 'my_unpaid_amount',
      label: 'Amount Owed to Me',
      aggregate: 'sum',
      field: 'reimbursable_amount',
      format: '0,0.00',
      filter: { owner_id: '{current_user_id}', filed_for: null, status: 'approved' },
      synonyms: ['Amount Owed to Me', '欠我的报销款', '没拿到的报销款', '没到账的报销款', '我没拿到的报销款', '我的待付款金额', 'owed to me', 'owe me', 'my unpaid reimbursements', '欠我', '没到账'],
      description: 'What the company owes the person who asks, and nobody else: what they paid themselves on their own approved reports that are not marked paid.',
    },
  ],
});
