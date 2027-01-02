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
    leave_request_rules: {
      refusals: {
        FORBIDDEN: {
          message: '只有人事能替别人录入休假。',
          reasons: {
            others: { message: '只有人事能替别人录入休假。' },
            decide: { message: '休假申请由审批人决定，请在首页的「审批」中处理。' },
            assistant: { message: '助手不能把休假申请送去审批。请申请人在申请页面点「提交」。' },
            assistant_cancel: { message: '助手不能取消休假。请本人在申请页面点「取消休假」。' },
            started: { message: '这次休假已经开始，请由人事来改。' },
            started_own: { message: '这次休假已经开始，而且是你本人的。请由另一位人事或管理员来改。' },
          },
        },
        RECORD_LOCKED: { message: '只有草稿能删除。请改为取消休假。' },
        CONFLICT: {
          message: '这份休假申请不能保存。',
          reasons: {
            no_record: { message: '你还没有员工档案，请由人事建立。' },
            employee_fixed: { message: '申请的员工不能更改。' },
            born_draft: { message: '申请总是从草稿开始。' },
            sent_already: { message: '这份申请已经提交过了。' },
            only_draft: { message: '只有草稿能改。已批准的休假由人事提前结束。' },
            longer: { message: '「提前结束」不能延长休假。需要更多天数时，请另外申请。' },
            under_way: { message: '这份申请刚刚提交或审批过，因此没有退回草稿。请五分钟后再打开。' },
            status: { message: '不能这样更改状态。' },
            inactive: { message: '{{type}}已经停用，请选择其他假期类型。' },
            joined: { message: '{{employee}}于 {{day}} 入职，休假不能早于这一天。' },
            last_day: { message: '{{employee}}的最后工作日是 {{day}}，休假不能晚于这一天。' },
          },
        },
      },
    },
    leave_request_fits: {
      refusals: {
        CONFLICT: {
          message: '这份休假申请不能提交。',
          reasons: {
            year_ends: { message: '这个假期年度到 {{day}} 为止。之后的日子请另外申请。' },
            not_granted: { message: '{{day}} 的{{type}}还没有发放，请由人事发放。' },
            no_calendar: { message: '这些日子还没有工作日历，请管理员在「设置」中录入。' },
            calendar_ends: { message: '工作日历只到 {{day}}。之后的日子请管理员在「设置」中录入。' },
            no_days: { message: '这份申请里没有工作日。' },
            nothing_left: { message: '这样休假就一天也不剩了。请改为取消休假。' },
            overlap: { message: '与{{name}}（{{from}} 到 {{until}}）重叠。' },
            too_many: { message: '这次需要 {{days}} 天{{type}}，而到 {{until}} 为止只剩 {{left}} 天。' },
          },
        },
      },
    },
    leave_document_rules: {
      refusals: {
        FORBIDDEN: {
          message: '只有员工本人和人事能为休假添加材料。',
          reasons: {
            others: { message: '只有员工本人和人事能为休假添加材料。' },
            sent: { message: '这次休假已经提交，材料由人事来改或删除。' },
            sent_own: { message: '这是你本人的休假，而且已经提交。材料请由另一位人事来改或删除。' },
          },
        },
        CONFLICT: { message: '材料不能转到另一次休假。' },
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
        company_today: { label: '今天' },
        ended_as: { label: '提前结束为' },
        rejection_reason: { label: '驳回理由', help: '驳回人所写的理由。' },
        submitted_by: { label: '提交人' },
        approver: { label: '审批人' },
        manager: { label: '上级' },
      },
      _sections: { leave: { label: '休假' }, review: { label: '审批' } },
      _validations: { leave_dates: { message: '最后一天不能早于第一天。' } },
      _relatedLists: { hr_leave_document: { label: '证明材料' } },
      _views: {
        all_leave: { label: '全部休假' },
        my_leave: { label: '我的休假', emptyState: { title: '你还没有申请过休假', message: '点「新建休假申请」，填好日期并保存，再点「提交」。' } },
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
          refusals: {
            FORBIDDEN: {
              message: '只有人事能提前结束休假。',
              reasons: {
                own: { message: '你本人的休假请由另一位人事或管理员来改。' },
              },
            },
            CONFLICT: {
              message: '只有已批准的休假能提前结束。',
              reasons: {
                before: { message: '新的最后一天早于第一天。请改为取消休假。' },
              },
            },
          },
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
  datasets: {
    hr_leave_approved: {
      label: '已批准的休假',
      description: '已批准的休假天数，按休假第一天所在的月份统计。人事和管理员能看到所有人。上级看到自己的和直接下属的。其他人只看到自己的，财务也一样。不同的假期类型不要加在一起：有的按工作日计算，有的按自然日计算。',
      dimensions: {
        leave_type: { label: '假期类型', description: '哪一种假，名称由公司自己定，例如年假或病假。有的类型按工作日计算，有的按自然日计算。' },
        first_day: { label: '第一天', description: '休假的第一天。整次休假的天数都算在这一天，跨到下个月或下一年的也一样。' },
      },
      measures: {
        leave_days_approved: { label: '已批准的休假天数', description: '已批准的休假天数合计，全部算在第一天所在的月份。还没开始的休假也算，所以可能比到今天为止实际休的多。不含待审批、被驳回和已取消的。请按假期类型分开看，不同类型不要加在一起：有的按工作日计算，有的按自然日计算。包含提问者能看到的所有人，对上级来说还包含直接下属。' },
      },
    },
    hr_leave_remaining: {
      label: '假期余额',
      description: '还剩多少天假，以及它由哪几部分组成，只包含扣减余额的假期类型。人事和管理员能看到所有人。其他人只看到自己的，上级也一样。',
      dimensions: {
        leave_type: { label: '假期类型', description: '哪一种假，名称由公司自己定。这里只有扣减余额的类型，病假通常不在其中。' },
        leave_year: { label: '假期年度开始日', description: '假期年度的第一天，例如 1 月 1 日或 4 月 1 日。已经结束的年度剩下的天数，不能再休。' },
      },
      measures: {
        leave_days_remaining: { label: '剩余假期天数', description: '还可以申请的天数：发放的加上年结转的，减去转入下年的、已批准的和待审批的。请按假期年度开始日分开看：已经结束的年度剩下的天数，不能再休。包含提问者能看到余额的所有人，已离职的也在内。' },
        days_available: { label: '发放和结转的天数', description: '这个假期年度的全部天数，还没有减去休掉的和转入下年的。' },
        days_granted: { label: '发放的天数', description: '人事发放的天数，不含上年结转的。' },
        days_carried_over: { label: '上年结转的天数', description: '从上一个假期年度转来的天数。它算在今年的剩余天数里，不再算在上一年的剩余天数里。' },
        days_moved_on: { label: '转入下年的天数', description: '已经转到下一个假期年度的天数。' },
        days_used: { label: '已扣减的余额天数', description: '扣减余额的已批准休假天数，按假期年度统计。要看全部已批准的休假，请用「已批准的休假天数」。' },
        days_waiting: { label: '待审批申请占用的天数', description: '扣减余额、还没有决定的申请占用的天数。其他类型的待审批休假不在内。' },
      },
    },
  },
  books: {
    hr_leave_manual: {
      label: 'HotHR 休假手册',
      description: '先建立工作日历，再发放天数；怎样申请休假，由谁审批，谁能看到什么，以及每个数字统计什么。',
      groups: { leave: { label: '休假' } },
    },
  },
};
