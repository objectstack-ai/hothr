// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { TranslationData } from '@objectstack/spec/system';

/**
 * 简体中文 (zh-CN) — the expense module's own translations (hotcrm#2556, hotcrm#2559): every
 * row whose target this package registers. The object's rows moved here from
 * Project Delivery with the object. Why per package: `./index.ts`.
 */
/**
 * The refusals of Submit for Reimbursement and Submit for a Trip (hotcrm#2759):
 * one catalogue for the one body, so one set of rows, under each action.
 */
const submitRefusals = {
  VALIDATION_FAILED: {
    message: '一笔也没有提交。',
    reasons: {
      nothing_selected: { message: '请选择要提交报销的费用。' },
      expense_on_report: { message: '费用{{name}}已经在报销单上。' },
      expense_approved: { message: '费用{{name}}已经批准。' },
      not_filer: { message: '费用{{name}}是{{worker}}的，你已经不是这个人的费用代交人，只能删除它。' },
      hr_position: { message: '担任人事岗位的人不能替别人提交费用。' },
      no_record: { message: '要替别人代交，你自己必须有状态为“在职”的员工档案。请联系人事。' },
      trip_for_worker: { message: '费用{{name}}是{{worker}}的。出差报销只包含你自己的费用。' },
      request_unavailable: { message: '所选的出差申请不是你的，或已不存在。' },
      request_cancelled: { message: '出差申请{{request}}已取消，不能再提交新的报销单。' },
      request_not_approved: { message: '出差申请{{request}}尚未批准。只有已批准或已关闭的出差申请才能报销。' },
      not_yours_one: { message: '所选的 1 笔费用不是你的，或已不存在。' },
      not_yours_many: { message: '所选的 {{count}} 笔费用不是你的，或已不存在。' },
    },
  },
  CONFLICT: {
    message: '未提交的报销单保留为草稿，费用仍在其中，可在「我的报销单」中查看。',
    reasons: {
      report_refused: { message: '报销单{{report}}未提交：{{why}}' },
      none_submitted: { message: '没有提交任何报销单。' },
      one_other_submitted: { message: '另有 1 张报销单已提交。' },
      others_submitted: { message: '另有 {{count}} 张报销单已提交。' },
    },
  },
};

/** What the person reads when a report went out with a sign (#58): one set for both submits. */
const submitOutcomes = {
  no_receipt: '已提交。缺少票据的费用：{{ result.no_receipt }} 笔。现在仍可以在费用上补传票据。',
  number_repeated: '已提交。票据号在另一笔费用上也用过的：{{ result.repeated }} 笔。如果填错了，请在「我的报销单」中撤回报销单。',
  both_signs: '已提交。缺少票据的费用：{{ result.no_receipt }} 笔；票据号在另一笔费用上也用过的：{{ result.repeated }} 笔。如需更正，请在「我的报销单」中撤回报销单。',
  several: '已提交 {{ result.count }} 张报销单，每人一张。可以在「我的报销单」中查看进度。',
  several_no_receipt: '已提交 {{ result.count }} 张报销单，每人一张。缺少票据的费用：{{ result.no_receipt }} 笔。现在仍可以在费用上补传票据。',
  several_number_repeated: '已提交 {{ result.count }} 张报销单，每人一张。票据号在另一笔费用上也用过的：{{ result.repeated }} 笔。如果填错了，请在「我的报销单」中撤回报销单。',
  several_both_signs: '已提交 {{ result.count }} 张报销单，每人一张。缺少票据的费用：{{ result.no_receipt }} 笔；票据号在另一笔费用上也用过的：{{ result.repeated }} 笔。如需更正，请在「我的报销单」中撤回报销单。',
};

export const zhCN: TranslationData = {
  // This package's name and description on Setup's package list (`packages.MANIFEST_ID`).
  packages: {
    'app.objectstack.hothr.expense': {
      name: 'HotHR 费用报销',
      description: 'HotHR 费用报销模块——带票据的费用、出差申请、送审费用的报销单、报销付款，以及公司的费用标准。',
    },
  },
  hooks: {
    expense_line_lock: {
      refusals: {
        RECORD_LOCKED: {
          message: '这笔费用所在的报销单已经提交，不能再修改。',
          reasons: {
            on_report: { message: '费用{{name}}已经在报销单上。' },
            in_review: { message: '费用{{name}}在报销单{{report}}上，该报销单正在等待审批。请先撤回报销单再修改。' },
            rejected: { message: '费用{{name}}在报销单{{report}}上，该报销单已被驳回。请先把报销单退回草稿再修改。' },
            decided: { message: '费用{{name}}在报销单{{report}}上，该报销单已批准，不能再修改。' },
          },
        },
      },
    },
    expense_original_currency: {
      refusals: { VALIDATION_FAILED: { message: '填写原币金额时，需要同时选择票据上的原币币种，例如 EUR。' } },
    },
    expense_filed_for: {
      refusals: {
        FORBIDDEN: {
          message: '你不是这位员工的费用代交人。由人事在员工档案上指定。',
          reasons: {
            not_filer: { message: '你不是这位员工的费用代交人。由人事在员工档案上指定。' },
            hr_position: { message: '担任人事岗位的人不能替别人录入费用。' },
            no_record: { message: '要替别人代交，你自己必须有状态为“在职”的员工档案。请联系人事。' },
          },
        },
        CONFLICT: { message: '“代谁提交”在录入时确定，不能更改。请删除这笔费用，重新录入。' },
      },
    },
    expense_report_rules: {
      refusals: {
        FORBIDDEN: {
          message: '报销单提交后，由审批人在首页的「审批」中批准或驳回。',
          reasons: {
            decide: { message: '报销单提交后，由审批人在首页的「审批」中批准或驳回。' },
            pay: { message: '报销单获批准后，由报销会计用「标记已付款」标记为已付款。' },
            undo: { message: '已付款的报销单，只有管理员用「撤销付款标记」时才会回到已批准，没有别的办法。' },
            own: { message: '没有人能决定自己的报销单，管理员也一样。可以请另一位管理员来改。' },
            foreign: { message: '报销单{{name}}里有别人的费用，不能提交。' },
            submit: { message: '报销单只能由花钱的本人提交，别人不能代为提交。' },
            not_filer: { message: '你已经不是{{worker}}的费用代交人，这张报销单不能提交，只能删除。' },
            hr_position: { message: '担任人事岗位的人不能替别人提交费用。' },
            no_record: { message: '要替别人代交，你自己必须有状态为“在职”的员工档案。请联系人事。' },
            assistant: { message: '助手不能把报销单送去审批。请填报的本人在报销单页面点「提交」。' },
          },
        },
        VALIDATION_FAILED: {
          message: '请先在这张报销单上添加费用再提交。',
          reasons: {
            no_expenses: { message: '请先在报销单{{name}}上添加费用再提交。' },
          },
        },
        RECORD_LOCKED: {
          message: '这张报销单不能再修改。',
          reasons: {
            approved: { message: '报销单{{name}}已批准，不能再修改。由报销会计标记为已付款。' },
            paid: { message: '报销单{{name}}已付款，不能再修改。' },
            in_review: { message: '报销单{{name}}已经提交，正在等待审批。请先撤回再修改。' },
            not_asked: { message: '报销单{{name}}已经提交，但审批没有在进行。请先选择“退回草稿”，修改后再次提交。' },
            owner: { message: '报销单{{name}}已经提交，所有人不能再更换。只有草稿可以转给别人。' },
            under_way: { message: '报销单{{name}}刚刚提交或刚有审批结果，因此没有退回草稿。请五分钟后重新打开。' },
            moved: { message: '报销单{{name}}刚刚有了变化，因此没有保存。请重新打开查看当前状态。' },
            delete: { message: '只有草稿状态的报销单可以删除。报销单{{name}}已经提交过。' },
            delete_approved: { message: '报销单{{name}}已批准，不能删除：已批准或已付款的报销单会保留在记录中。' },
            delete_paid: { message: '报销单{{name}}已付款，不能删除：已批准或已付款的报销单会保留在记录中。' },
          },
        },
      },
    },
    expense_request_decision_guard: {
      refusals: {
        FORBIDDEN: {
          message: '出差申请提交后，由审批人在首页的「审批」中批准或驳回。',
          reasons: {
            submit: { message: '出差申请只能由出差人本人提交，别人不能代为提交。' },
            own: { message: '没有人能决定自己的出差申请，管理员也一样。可以请另一位管理员来改。' },
            assistant: { message: '助手不能把出差申请送去审批。请出差人本人在出差申请页面点「提交」。' },
            assistant_cancel: { message: '助手不能取消出差。请出差人本人在出差申请页面点「取消出差」。' },
            assistant_close: { message: '助手不能结束出差。请出差人本人在出差申请页面点「结束出差」。' },
            reopen: { message: '已关闭的出差申请，只有出差人用「按出差申请报销」提交后来的费用，或者管理员撤销了使它关闭的付款标记时，才会回到已批准，没有别的办法。' },
          },
        },
        RECORD_LOCKED: {
          message: '这份出差申请刚刚有了变化，因此没有保存。请重新打开查看当前状态。',
          reasons: {
            in_review: { message: '出差申请{{name}}已经提交，正在等待审批。请先撤回再修改。' },
            not_asked: { message: '出差申请{{name}}已经提交，但审批没有在进行。请先选择“退回草稿”，修改后再次提交。' },
            owner: { message: '出差申请{{name}}已经提交，出差人不能再更换。只有草稿可以转给别人。' },
            under_way: { message: '出差申请{{name}}刚刚提交或刚有审批结果，因此没有退回草稿。请五分钟后重新打开。' },
            moved: { message: '出差申请{{name}}刚刚有了变化，因此没有保存。请重新打开查看当前状态。' },
            paid: { message: '出差申请{{name}}已有报销单付款，不能再取消。要结束这次出差，请用「结束出差」。' },
          },
        },
      },
    },
    expense_request_delete_guard: {
      refusals: {
        RECORD_LOCKED: {
          message: '只有草稿状态的出差申请可以删除。要取消已批准的出差，请用「取消出差」。',
          reasons: {
            submitted: { message: '只有草稿状态的出差申请可以删除。出差申请{{name}}正在等待审批；批准后可用「取消出差」取消。' },
            approved: { message: '只有草稿状态的出差申请可以删除。出差申请{{name}}已批准；要取消这次出差，请用「取消出差」。' },
            rejected: { message: '只有草稿状态的出差申请可以删除。出差申请{{name}}已被驳回；请先退回草稿，再修改或删除。' },
            cancelled: { message: '只有草稿状态的出差申请可以删除。出差申请{{name}}已取消，会保留在记录中。' },
            closed: { message: '只有草稿状态的出差申请可以删除。出差申请{{name}}已关闭，会和它的报销单一起保留在记录中。' },
          },
        },
      },
    },
    expense_request_line_lock: {
      refusals: {
        RECORD_LOCKED: {
          message: '出差申请{{request}}已提交，因此行程明细已锁定：只能填写预订号。请先撤回到草稿再修改。',
          reasons: {
            approved: { message: '出差申请{{request}}已批准，因此行程明细已固定：只能填写预订号。如要改变计划，请取消出差并重新提交申请。' },
            cancelled: { message: '出差申请{{request}}已取消，因此行程明细已固定：只能填写预订号。' },
            closed: { message: '出差申请{{request}}已关闭，因此行程明细已固定：只能填写预订号。' },
          },
        },
      },
    },
  },
  objects: {
    hr_expense: {
      label: '费用',
      pluralLabel: '费用',
      description: '员工为公司支出的一笔费用，附有票据',
      fields: {
        owner_id: { label: '录入人' },
        name: { label: '描述' },
        filed_for: { label: '代谁提交', help: '由别人代交时，实际花钱的员工。' },
        expense_date: { label: '日期', help: '花钱的日期，不能晚于今天。预付的酒店等，填写付款的那天。' },
        category: {
          label: '类别',
          options: {
            travel: '交通',
            lodging: '住宿',
            meals: '餐饮',
            equipment: '设备',
            other: '其他',
          },
        },
        amount: { label: '金额' },
        original_amount: { label: '原币金额', help: '票据使用其他币种时，票据上的金额。否则留空。' },
        original_currency: { label: '原币币种', help: '票据上的币种，例如 EUR。只有填了原币金额才会保留。' },
        paid_by: {
          label: '付款方',
          help: '员工本人垫付（需报销给员工），或公司直接支付。',
          options: {
            employee: '员工',
            company: '公司',
          },
        },
        merchant: { label: '商户' },
        receipt_number: { label: '票据号' },
        receipt_count: { label: '票据数', help: '附了几个文件。' },
        no_receipt: { label: '缺少票据', help: '这笔费用没有附任何文件。' },
        receipt_number_repeated: { label: '票据号已用过', help: '另一笔费用也用了这个票据号。' },
        receipt_key: { label: '票据号（比较用）' },
        source: {
          label: '来源',
          help: '手工录入、智能体写入或导入。',
          options: {
            manual: '手工录入',
            agent: '智能体',
            import: '导入',
          },
        },
        is_billable: {
          label: '可计费',
          help: '这笔费用是否转嫁给客户。',
        },
        hr_expense_report: { label: '报销单' },
        status: {
          label: '状态',
          options: {
            draft: '草稿',
            submitted: '已提交',
            approved: '已批准',
            rejected: '已驳回',
          },
        },
        approver: { label: '审批人' },
        notes: { label: '备注' },
        review_notes: { label: '检查提示', help: '检查发现的问题，供审批人阅读。' },
      },
      _views: {
        all_expenses: { label: '全部费用' },
        my_expenses: {
          label: '我的费用',
          emptyState: {
            title: '还没有费用',
            message: '选择「新建费用」，填写花了什么并上传票据，再对它选择「提交报销」。',
          },
          bulkActions: {
            delete: { label: '删除', confirmLabel: '删除', confirmText: '确定要删除 {{count}} 笔费用吗？删除的记录会进入回收站，管理员可以在那里恢复。' },
          },
        },
      },
      _sections: {
        basic: { label: '费用' },
      },
      _validations: {
        expense_status_progression: { message: '不允许这样更改状态。费用跟随它的报销单：草稿 → 已提交 → 已批准或已驳回；报销单撤回或退回修改时，费用回到草稿。' },
        expense_amount_decimals: { message: '金额最多两位小数。' },
        expense_amount_zero: { message: '金额不能为 0。请填写实际支付的金额。' },
        expense_date_future: { message: '日期不能晚于今天。请填写实际花钱的日期，预付的也填付款的那天。' },
      },
      _actions: {
        submit_for_reimbursement: { label: '提交报销', successMessage: '已提交报销，可以在「我的报销单」中查看进度。', outcomeMessages: submitOutcomes, refusals: submitRefusals },
        submit_trip_for_reimbursement: {
          label: '按出差申请报销',
          description: '把这些费用报销到你的一张已批准或已关闭的出差申请下。',
          submitText: '提交',
          successMessage: '已按出差申请提交报销，可以在「我的报销单」中查看进度。',
          outcomeMessages: submitOutcomes,
          notices: {
            no_receipt: { body: '这笔费用缺少票据。' },
            number_repeated: { body: '这笔费用的票据号在另一笔费用上也用过。' },
          },
          refusals: submitRefusals,
          params: {
            hr_expense_request: { label: '出差申请', helpText: '这些费用是在哪一次出差中花的：已批准或已关闭的都可以选。已关闭的会回到已批准。' },
          },
        },
      },
    },
    hr_expense_report: {
      label: '报销单',
      pluralLabel: '报销单',
      description: '一起提交审批、报销给员工的一组费用',
      fields: {
        owner_id: { label: '提交人' },
        filed_for: { label: '代谁提交', help: '由别人代交时，实际花钱的员工。' },
        pay_to: { label: '付款给' },
        payee_id: { label: '收款人 ID' },
        payee_name: { label: '收款人' },
        filed_for_user: { label: '员工的账号' },
        report_number: { label: '报销单号' },
        name: { label: '标题' },
        customer: { label: '客户', help: '这些支出是为哪个客户产生的（如有）。' },
        total_amount: { label: '合计' },
        reimbursable_amount: { label: '应报销', help: '员工本人垫付的费用。' },
        expenses_without_receipt: { label: '缺少票据的费用', help: '有几笔费用没有附任何文件。' },
        expenses_with_repeated_number: { label: '票据号用过的费用', help: '有几笔费用的票据号在另一笔费用上也用过。' },
        status: {
          label: '状态',
          options: {
            draft: '草稿',
            submitted: '已提交',
            approved: '已批准',
            paid: '已付款',
            rejected: '已驳回',
          },
        },
        approver: { label: '审批人' },
        first_approver: { label: '第一位审批人' },
        rejection_reason: { label: '驳回原因', help: '驳回的人写下的原因。' },
        finance_review_amount: { label: '财务审批起点', help: '合计达到或超过这个金额时，财务主管也要审批。提交报销单时取自公司的设置。' },
        submitted_date: { label: '提交时间' },
        approved_date: { label: '批准时间' },
        description: { label: '备注' },
        review_notes: { label: '检查提示', help: '检查发现的问题，供审批人阅读。' },
        hr_expense_request: { label: '出差申请', help: '这些费用所属的已批准出差申请。' },
        request_cancelled: { label: '出差已取消', help: '出差人是否取消了这次出差。取消的时候，它的报销单都还没有付款。' },
        request_estimated_amount: { label: '出差预计金额', help: '出差申请上的预计金额。' },
        request_reported_amount: { label: '出差已申报', help: '这张出差申请下已提交、已批准、已付款的报销单合计。' },
        request_over_estimate: { label: '超出出差预计' },
        payment_date: { label: '付款日期' },
        payment_reference: { label: '付款参考号' },
        pay_today: { label: '今天' },
      },
      _views: {
        all_expense_reports: { label: '全部报销单' },
        my_expense_reports: {
          label: '我的报销单',
          emptyState: {
            title: '还没有报销单',
            message: '打开「费用」，对花掉的钱选择「提交报销」。报销单会自动生成，并显示在这里。',
          },
        },
        expense_reports_to_approve: {
          label: '待我审批的报销单',
          emptyState: {
            title: '这里没有待你审批的内容',
            message: '有些审批只出现在首页的「审批」里，也请到那里查看。',
          },
        },
        expense_reports_to_pay: {
          label: '待付款的报销单',
          bulkActions: {
            mark_expense_reports_paid: { confirmText: '把 {{count}} 张报销单标记为已付款，使用同一个日期和同一个参考号？其中有一张不能标记时，一张也不会标记。' },
          },
        },
      },
      _sections: {
        basic: { label: '报销单' },
        trip: { label: '出差申请' },
        payment: { label: '付款' },
      },
      _validations: {
        expense_report_status_progression: { message: '不允许这样更改状态。报销单按 草稿 → 已提交 → 已批准 → 已付款 推进；已提交的报销单可以撤回到草稿，被驳回的报销单退回草稿修改。' },
      },
      _actions: {
        submit_expense_report: { label: '提交', successMessage: '报销单 {{ record.name }} 已提交审批。' },
        reopen_expense_report: { label: '退回草稿', successMessage: '报销单 {{ record.name }} 已退回草稿。' },
        mark_expense_report_paid: {
          label: '标记已付款',
          successMessage: '报销单 {{ record.name }} 已标记为已付款。',
          description: '请核对报销给谁、金额多少、付到哪个银行账户。如果没有列出银行账户，说明系统里没有这个人的账户。',
          submitText: '标记已付款',
          preflight: {
            fields: { '': '银行账户', '0.bank_name': '开户行及支行' },
            columns: { '': { account_holder: '户名', account_number: '银行账号' } },
          },
          params: {
            payee: { label: '付款给' },
            payment_date: { label: '付款日期' },
            payment_reference: { label: '付款参考号' },
          },
          refusals: {
            FORBIDDEN: { message: '报销单获批准后，只有报销会计可以把它标记为已付款。' },
            VALIDATION_FAILED: {
              message: '请打开报销单，再标记为已付款。',
              reasons: {
                future_date: { message: '付款日期不能晚于今天。请填写实际付款的日期。' },
              },
            },
            RECORD_NOT_FOUND: { message: '这张报销单已不存在。' },
            CONFLICT: { message: '只有已批准的报销单可以标记为已付款。报销单{{name}}不是已批准状态。' },
          },
        },
        mark_expense_reports_paid: {
          label: '标记已付款',
          successMessage: '已标记为已付款的报销单：{{ result.count }} 张。应报销合计：{{ result.total | number:2 }}。',
          params: {
            payment_date: { label: '付款日期', helpText: '留空即为今天。' },
            payment_reference: { label: '付款参考号' },
          },
          refusals: {
            FORBIDDEN: { message: '报销单获批准后，只有报销会计可以把它标记为已付款。' },
            VALIDATION_FAILED: {
              message: '没有标记任何报销单。',
              reasons: {
                nothing_selected: { message: '请选择要标记为已付款的报销单。' },
                future_date: { message: '付款日期不能晚于今天。请填写实际付款的日期。' },
              },
            },
            CONFLICT: {
              message: '没有标记任何报销单。',
              reasons: {
                already_paid: { message: '报销单 {{number}}（{{name}}）已经付款。' },
                not_approved: { message: '报销单 {{number}}（{{name}}）不是已批准状态。' },
                gone: { message: '所选的报销单中有 {{count}} 张已不存在。' },
              },
            },
          },
        },
        undo_expense_report_paid: {
          label: '撤销付款标记',
          confirmText: '把这张报销单退回已批准？付款日期和付款参考号会清空，并保留在历史记录中；员工会收到通知。因付款而关闭的出差申请会回到已批准。',
          successMessage: '报销单 {{ record.name }} 已回到已批准。',
          refusals: {
            FORBIDDEN: { message: '只有管理员可以撤销付款标记。' },
            VALIDATION_FAILED: { message: '请打开报销单，再撤销付款标记。' },
            RECORD_NOT_FOUND: { message: '这张报销单已不存在。' },
            CONFLICT: { message: '报销单{{name}}没有标记为已付款，无需撤销。' },
          },
        },
      },
    },
    // The travel request (hotcrm#2578).
    hr_expense_request: {
      label: '出差申请',
      pluralLabel: '出差申请',
      description: '出差前的申请：去哪里、什么时候、为什么、大约花多少钱',
      fields: {
        owner_id: { label: '出差人' },
        request_number: { label: '申请编号' },
        name: { label: '出差事由' },
        destination: { label: '目的地' },
        start_date: { label: '开始日期' },
        end_date: { label: '结束日期' },
        days: { label: '天数' },
        customer: { label: '客户' },
        estimated_amount: { label: '预计金额', help: '整次出差的一个总数，不论由谁支付。' },
        reported_amount: { label: '已申报金额', help: '本申请下已提交、已批准、已付款的报销单合计。' },
        estimate_difference: { label: '与预计的差额', help: '已申报减去预计。大于零就是超出预计。' },
        over_estimate: { label: '超出预计' },
        itinerary: { label: '行程' },
        notes: { label: '备注' },
        source: {
          label: '来源',
          help: '手工录入、智能体写入或导入。',
          options: {
            manual: '手工录入',
            agent: '智能体',
            import: '导入',
          },
        },
        status: {
          label: '状态',
          options: {
            draft: '草稿',
            submitted: '已提交',
            approved: '已批准',
            rejected: '已驳回',
            cancelled: '已取消',
            closed: '已关闭',
          },
        },
        approver: { label: '审批人' },
        rejection_reason: { label: '驳回原因', help: '驳回的人写下的原因。' },
        closed_by_payment: { label: '因付款关闭' },
        review_notes: { label: '检查提示', help: '智能体或规则发现的情况，写给审批人看。' },
      },
      _views: {
        all_travel_requests: { label: '全部出差申请' },
        my_travel_requests: {
          label: '我的出差申请',
          emptyState: {
            title: '还没有出差申请',
            message: '出差前要申请时，选择「新建出差申请」，再选择「提交」。没有出差申请也可以报销费用。',
          },
        },
        travel_requests_to_approve: {
          label: '待我审批的出差申请',
          emptyState: {
            title: '这里没有待你审批的内容',
            message: '有些审批只出现在首页的「审批」里，也请到那里查看。',
          },
        },
      },
      _sections: {
        trip: { label: '出差' },
        spend: { label: '花费' },
        review: { label: '审批' },
      },
      _validations: {
        expense_request_dates: { message: '结束日期不能早于开始日期。' },
        expense_request_status_progression: { message: '不允许这样更改状态。出差申请按 草稿 → 已提交 → 已批准或已驳回 推进；被驳回的申请退回草稿修改；已批准的申请在出差前取消，或在出差后关闭。' },
      },
      _actions: {
        submit_expense_request: { label: '提交', successMessage: '出差申请 {{ record.name }} 已提交审批。' },
        reopen_expense_request: { label: '退回草稿', successMessage: '出差申请 {{ record.name }} 已退回草稿。' },
        cancel_expense_request: { label: '取消出差', confirmText: '取消这次出差？取消后的申请不能重新打开，新的计划请重新申请。', successMessage: '出差申请 {{ record.name }} 已取消。' },
        close_expense_request: { label: '结束出差', confirmText: '结束这次出差？以后还有费用时，仍然可以用「按出差申请报销」提交，申请会回到已批准。', successMessage: '出差申请 {{ record.name }} 已关闭。' },
      },
    },
    hr_expense_request_line: {
      label: '行程明细',
      pluralLabel: '行程明细',
      description: '出差的一程：订什么、从哪里到哪里、什么时候',
      fields: {
        hr_expense_request: { label: '出差申请' },
        line_number: { label: '行号' },
        kind: {
          label: '类型',
          options: {
            flight: '航班',
            train: '火车',
            car: '用车',
            hotel: '酒店',
            other: '其他',
          },
        },
        origin: { label: '出发地' },
        destination: { label: '到达地', help: '这一程去哪里，或酒店在哪里。' },
        start_date: { label: '开始日期' },
        end_date: { label: '结束日期', help: '酒店填退房日期；当天的一程可以不填。' },
        details: { label: '要求', help: '座位、酒店或其他要求。' },
        booking_reference: { label: '预订号', help: '预订后由出差人本人或替其办事的智能助手填写的确认号。' },
      },
      _views: {
        all_itinerary_lines: { label: '全部行程明细' },
      },
      _sections: {
        leg: { label: '行程' },
        booking: { label: '预订' },
      },
      _validations: {
        expense_request_line_dates: { message: '结束日期不能早于开始日期。' },
      },
    },
    hr_expense_standard: {
      label: '费用标准',
      pluralLabel: '费用标准',
      description: '公司规定的花费标准，供员工和助手查阅；系统本身不据此校验或拦截',
      fields: {
        owner_id: { label: '负责人' },
        name: { label: '名称', help: '例如「住宿，一线城市」。' },
        category: {
          label: '类别',
          help: '这条标准针对的费用类别。留空表示适用于所有类别。',
          options: {
            travel: '交通',
            lodging: '住宿',
            meals: '餐饮',
            equipment: '设备',
            other: '其他',
          },
        },
        limit_amount: { label: '限额', help: '最多可花的金额，以组织本位币计。只有文字说明的标准留空。' },
        limit_per: {
          label: '计算单位',
          help: '限额按什么计算。',
          options: {
            night: '每晚',
            day: '每天',
            item: '每笔',
            trip: '每次出差',
          },
        },
        applies_to: { label: '适用范围', help: '用文字写明适用于谁、哪里，例如「经理及以上」或「一线城市」。' },
        details: { label: '说明', help: '数字说不清的部分：例外情况、包含什么、找谁确认。' },
        is_active: { label: '启用', help: '取消勾选即可停用一条标准，而不必删除。' },
      },
      _views: {
        all_expense_standards: { label: '费用标准' },
      },
      _sections: {
        basic: { label: '费用标准' },
      },
    },
  },
  // Step names the approval request shows the submitter and the approvers.
  flows: {
    expense_report_approval: {
      label: '报销单审批',
      approvals: {
        approver_review: { label: '上级审核' },
        finance_review: { label: '财务主管审核' },
      },
    },
    expense_request_approval: {
      label: '出差申请审批',
      approvals: {
        approver_review: { label: '上级审核' },
      },
    },
  },
  apps: {
    // The app is the base package's; these are the entries this module adds to it.
    hr_hothr: {
      label: '人事',
      navigation: {
        nav_expenses: { label: '费用' },
        nav_expense_reports: { label: '报销单' },
        nav_expense_reports_to_pay: { label: '报销单' },
        nav_travel_requests: { label: '出差申请' },
        nav_expense_standards: { label: '费用标准' },
        nav_settings: { label: '人事设置' },
      },
    },
  },
  datasets: {
    hr_expense_spend: {
      label: '费用',
      description: '为公司花了多少，按花钱的日期统计。财务能看到所有人。其他人只看到自己的，以及交给自己审批的，所以他们看到的部门数字可能不完整。',
      dimensions: {
        department: { label: '部门', description: '录入这笔费用的人当前所在的部门，不是被代交员工的部门，不含下级部门。调过部门的人，以前的费用也算在现在的部门。只有财务看到的是整个部门。其他人看到的部门数字只含本人的和交给自己审批的，不是部门合计；不负责审批的人，看到的只是本人自己的金额。没出现的部门可能只是看不到，不代表没有费用。' },
        person: { label: '人员', description: '录入费用并提交报销单的人。员工没有账号时，这里是替他们代交的人，不是员工本人；按「代谁提交」拆分就能分清。负责审批的人也看得到交给自己审批的人，属于本人的只有自己名字那一行。' },
        filed_for: { label: '代谁提交', description: '没有账号、实际花钱的员工。为空表示录入的是本人的费用。' },
        category: { label: '类别', description: '交通（车票、机票、市内交通）、住宿、餐饮、设备或其他。' },
        paid_by: { label: '付款方', description: '员工垫付（要还给员工）或公司直接付。' },
        expense_date: { label: '日期', description: '花钱的日期。' },
      },
      measures: {
        expense_amount: { label: '费用总额', description: '已批准的费用合计，按花钱的日期统计，员工垫付的和公司直接付的都算。不含草稿、待审批和被驳回的。' },
        travel_amount: { label: '差旅费', description: '已批准的交通费和住宿费合计，按花钱的日期统计，不论谁付。不含出差时的餐费，因为报销单不一定关联出差申请。' },
        pending_amount: { label: '待审批金额', description: '已提交、还没批完的报销单上的费用合计，不论谁付。' },
      },
    },
    hr_expense_payment: {
      label: '报销',
      description: '员工自己垫付、公司要还的钱：已批准的、还没付的和已付的。财务能看到所有人。其他人只看到自己的，以及交给自己审批的，所以他们看到的部门数字可能不完整。',
      dimensions: {
        department: { label: '部门', description: '录入这笔费用的人当前所在的部门，不是被代交员工的部门，不含下级部门。调过部门的人，以前的费用也算在现在的部门。只有财务看到的是整个部门。其他人看到的部门数字只含本人的和交给自己审批的，不是部门合计；不负责审批的人，看到的只是本人自己的金额。没出现的部门可能只是看不到，不代表没有费用。' },
        person: { label: '人员', description: '录入费用并提交报销单的人。员工没有账号时，这里是替他们代交的人，不是员工本人；按「代谁提交」拆分就能分清。负责审批的人也看得到交给自己审批的人，属于本人的只有自己名字那一行。' },
        filed_for: { label: '代谁提交', description: '没有账号、实际花钱的员工。为空表示录入的是本人的费用。' },
        submitted_date: { label: '提交时间', description: '报销单最后一次提交的时间。' },
        approved_date: { label: '批准时间', description: '报销单最后批准的时间。' },
        payment_date: { label: '付款日期', description: '财务登记的付款日期。' },
      },
      measures: {
        reimbursement_amount: { label: '报销金额', description: '已批准的报销单上员工自己垫付的合计，按批准日期统计，不论是否已付。不限时间时，等于待付款金额加已付款金额；只看某个月时不相等，因为日期算法不同。不含公司直接付的。包含提问者能看到的所有人；只算本人的是「我的报销金额」。' },
        unpaid_amount: { label: '待付款金额', description: '公司现在还欠员工的钱：已批准、还没标记付款的报销单上，员工自己垫付的部分。包含提问者能看到的所有人；只算本人的是「欠我的报销款」。' },
        paid_amount: { label: '已付款金额', description: '已经付给员工的报销款合计，按财务登记的付款日期统计。' },
        unpaid_report_count: { label: '待付款报销单数', description: '已批准、还没标记付款的报销单张数，和「待付款的报销单」列表一致。公司全付的报销单也算。' },
        pending_report_count: { label: '待审批报销单数', description: '已提交、还没批完的报销单张数。' },
        my_reimbursement_amount: { label: '我的报销金额', description: '提问者本人的报销金额，不含别人的：本人已批准的报销单上自己垫付的合计，按批准日期统计，不论是否已付。' },
        my_unpaid_amount: { label: '欠我的报销款', description: '公司现在还欠提问者本人的钱，不含别人的：本人已批准、还没标记付款的报销单上自己垫付的部分。' },
      },
    },
  },
  books: {
    hr_expense_manual: {
      label: 'HotHR 费用报销手册',
      description: '带票据录入费用、出差前申请、用报销单提交、由谁审批、如何报销给员工、每个数字统计什么，以及助手能替你做什么。',
      groups: { expense: { label: '费用报销' } },
    },
  },
};
