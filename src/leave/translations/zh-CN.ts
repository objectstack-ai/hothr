// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { TranslationData } from '@objectstack/spec/system';

/** 简体中文: the leave module's names, messages and refusals. */
export const zhCN: TranslationData = {
  packages: { 'app.objectstack.hothr.leave': { name: 'HotHR 休假', description: 'HotHR 休假模块：假期类型、人事每年发放的天数，以及使用这些天数的休假申请。' } },
  hooks: {
    leave_type_rules: {
      refusals: { CONFLICT: { message: '已经有人申请过这种假，因此这一项不能改。请停用这个类型，另建一个。' } },
    },
    leave_balance_rules: {
      refusals: {
        FORBIDDEN: {
          message: '任何人都不能改自己的假期余额。请由另一位人事或管理员来改。',
          reasons: { own: { message: '任何人都不能改自己的假期余额。请由另一位人事或管理员来改。' }, restore_own: { message: '这个余额的天数是本人录入的，不能恢复。请由别人重新录入。' } },
        },
        CONFLICT: {
          message: '这个余额不能保存。',
          reasons: {
            fixed: { message: '余额的员工、假期类型和日期不能更改。请删除后重新录入。' },
            dates: { message: '结束日期不能早于开始日期。' },
            overlap: { message: '已经有一个从 {{from}} 到 {{until}} 的余额。' },
            carried: { message: '截至 {{until}} 的那个余额还剩的天数：{{left}}。' },
            no_date: { message: '请按年、月、日填写开始日期和结束日期，例如 2027-01-31。' },
            no_balance: { message: '{{type}}不扣减余额，因此不用录入天数。' },
            used: { message: '已经有休假申请使用这个余额，因此不能删除。' },
          },
        },
      },
    },
  },
  objects: {
    hr_leave_type: {
      label: '假期类型',
      pluralLabel: '假期类型',
      description: '一种假，以及它是否扣减余额',
      fields: {
        name: { label: '名称' },
        uses_balance: { label: '扣减余额', help: '有人申请过这种假以后，就不能再改。' },
        count_by: { label: '计算方式', help: '有人申请过这种假以后，就不能再改。', options: { working: '工作日', calendar: '自然日' } },
        instructions: { label: '休假须知', help: '显示给申请这种假的人，例如什么时候需要病假证明。' },
        active: { label: '启用', help: '不再使用的类型请停用。' },
      },
      _views: { all_leave_types: { label: '全部' } },
    },
    hr_leave_balance: {
      label: '假期余额',
      pluralLabel: '假期余额',
      description: '某人一年内某种假有多少天',
      fields: {
        owner_id: { label: '所有者' },
        name: { label: '标题' },
        employee: { label: '员工' },
        leave_type: { label: '假期类型' },
        starts_on: { label: '开始日期', help: '假期年度的第一天。保存后不能更改。' },
        ends_on: { label: '结束日期', help: '假期年度的最后一天。保存后不能更改。' },
        granted: { label: '发放天数' },
        carried: { label: '上年结转', help: '从上一个假期年度转来的天数，会从那一年的剩余中扣除。' },
        moved_on: { label: '转入下年', help: '已经转到下一个假期年度的天数。' },
        taken: { label: '已批准' },
        waiting: { label: '待审批' },
        remaining: { label: '剩余' },
        note: { label: '备注', help: '为什么和别人不同。员工本人能看到。' },
        granted_by: { label: '发放人' },
        carried_by: { label: '结转录入人' },
      },
      _views: {
        all_balances: { label: '全部余额' },
        my_balances: { label: '我的余额', emptyState: { title: '本假期年度还没有发放天数', message: '每年的天数由人事发放。其他年度在「我的余额（所有年度）」中查看。' } },
        my_balances_all_years: { label: '我的余额（所有年度）', emptyState: { title: '还没有发放天数', message: '每年的天数由人事发放。' } },
      },
      _actions: {
        grant_leave: {
          label: '发放一年的天数',
          successMessage: '已发放：{{ result.made }} 人。原来就有：{{ result.kept }} 人。因用工类型未选而跳过：{{ result.other }} 人。因为是你本人而跳过：{{ result.self }} 人。',
          refusals: { FORBIDDEN: { message: '只有人事能发放假期。' } },
          params: {
            leave_type: { label: '假期类型' },
            starts_on: { label: '开始日期', helpText: '假期年度的第一天，为期十二个月。' },
            granted: { label: '天数' },
            types: { label: '用工类型', options: { full_time: '全职', part_time: '兼职', temporary: '临时工', intern: '实习生' } },
          },
        },
      },
    },
    hr_leave_request: {
      label: '休假申请',
      pluralLabel: '休假申请',
      description: '某人申请的休假',
      fields: {
        owner_id: { label: '所有者' },
        name: { label: '标题' },
        employee_name: { label: '员工姓名' },
        employee: { label: '员工', help: '就是你本人；人事可以替别人录入。' },
        leave_type: { label: '假期类型' },
        start_date: { label: '第一天' },
        starts_midday: { label: '从中午开始' },
        end_date: { label: '最后一天' },
        ends_midday: { label: '到中午结束' },
        takes_balance: { label: '扣减余额' },
        count_by: { label: '计算方式' },
        counted: { label: '计算出的天数' },
        days: { label: '天数', help: '按公司日历计算，不含周末和节假日。' },
        reason: { label: '备注' },
        balance: { label: '余额' },
        status: { label: '状态', options: { draft: '草稿', submitted: '已提交', approved: '已批准', rejected: '已驳回', cancelled: '已取消' } },
        submitted_by: { label: '提交人' },
        approver: { label: '审批人' },
        manager: { label: '上级' },
      },
      _sections: { leave: { label: '休假' }, review: { label: '审批' } },
      _validations: { leave_dates: { message: '最后一天不能早于第一天。' } },
      _relatedLists: { hr_leave_document: { label: '证明材料' } },
      _views: {
        all_leave: { label: '全部休假' },
        my_leave: { label: '我的休假', emptyState: { title: '你还没有申请过休假', message: '点「新建」，填好日期并保存，再点「提交」。' } },
        team_calendar: { label: '我的下属日历' },
        team_leave: { label: '我的下属' },
        everybody_calendar: { label: '日历' },
      },
      _actions: {
        submit_leave_request: { label: '提交', successMessage: '已提交审批。' },
        reopen_leave_request: { label: '退回草稿' },
        cancel_leave_request: { label: '取消休假', confirmText: '要取消这次休假吗？天数会退回余额。' },
        end_leave_early: {
          label: '提前结束',
          params: { end_date: { label: '最后一天' }, ends_midday: { label: '到中午结束' } },
        },
      },
    },
    hr_leave_document: {
      label: '休假证明',
      pluralLabel: '休假证明',
      description: '病假证明或其他材料，只有员工本人和人事能看',
      fields: { owner_id: { label: '所有者' }, name: { label: '材料名称' }, leave_request: { label: '休假申请' }, employee: { label: '员工' }, file: { label: '文件' }, note: { label: '备注' } },
    },
  },
  apps: {
    hr_hothr: {
      label: '人事',
      navigation: {
        nav_leave: { label: '休假申请' },
        nav_leave_hr: { label: '休假申请' },
        nav_balance: { label: '假期余额' },
        nav_balance_hr: { label: '假期余额' },
        nav_leave_types: { label: '假期类型' },
      },
    },
  },
  flows: {
    leave_request_approval: {
      approvals: { approver_review: { label: '上级审核' } },
    },
  },
};
