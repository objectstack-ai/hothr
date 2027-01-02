// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { TranslationData } from '@objectstack/spec/system';

/** The employee record, and the refusals of its rules. */
export const employee = {
  objects: {
    hr_employee: {
      label: '员工',
      pluralLabel: '员工',
      description: '为公司工作的人，有没有账号都可以',
      fields: {
        owner_id: { label: '所有者' },
        employee_number: { label: '工号' },
        name: { label: '姓名' },
        user: { label: '账号', help: '这个人登录用的用户；没有账号的人留空。请先在用户上设好上级和部门：它们会替换这里填的内容。' },
        department: { label: '部门', help: '有账号的人，由管理员在用户上设置。' },
        manager: { label: '上级', help: '有账号的人，由管理员在用户上设置。' },
        expense_filer: { label: '费用代交人', help: '没有账号的人，由谁录入他的费用。不能是人事。' },
        employment_type: {
          label: '用工类型',
          options: { full_time: '全职', part_time: '兼职', temporary: '临时工', intern: '实习生' },
        },
        job_title: { label: '职务' },
        hire_date: { label: '入职日期' },
        contract_end_date: { label: '合同到期日', help: '无固定期限的合同留空。本人、直接上级、费用代交人和人事可以看到，财务看不到。' },
        probation_end_date: { label: '试用期结束日', help: '没有试用期的留空。本人、直接上级、费用代交人和人事可以看到，财务看不到。' },
        planned_last_day: { label: '计划离职日', help: '只有人事和管理员可以看到。这一天过后，状态自动变为“已离职”。如果本人留下，请清空。' },
        status: {
          label: '状态',
          help: '改为“已离职”不会停用账号；由管理员在用户上停用。',
          options: { active: '在职', left: '已离职' },
        },
        last_day: { label: '最后工作日' },
        keep_data_until: { label: '资料保存至', help: '按人事设置自动填写，人事可以为这个人单独更改。系统不会自动删除任何内容。' },
        data_reviewed_on: { label: '资料复核日期', help: '人事删除不必再保存的内容的日期。' },
        dates_key: { label: '日期标识' },
        data_key: { label: '资料标识' },
        left_by_run: { label: '夜间任务改为离职的日期' },
        contract_entered: { label: '合同到期日填写日期' },
        probation_entered: { label: '试用期结束日填写日期' },
      },
      _validations: {
        employee_last_day_after_joining: { message: '最后工作日不能早于入职日期。' },
        employee_contract_end_after_joining: { message: '合同到期日不能早于入职日期。' },
      },
      _relatedLists: {
        hr_employee_bank_account: { label: '银行账户' },
        hr_employee_private: { label: '私密资料' },
        hr_checklist: { label: '清单' },
        hr_expense: { label: '代交的费用' },
        hr_expense_report: { label: '代交的报销单' },
      },
      _views: {
        all_employees: { label: '全部员工' },
        active_employees: { label: '在职员工' },
        my_team: {
          label: '我的下属',
          emptyState: { title: '没有人向你汇报', message: '上级是你的人会显示在这里。' },
        },
        i_file_for: {
          label: '我代交的员工',
          emptyState: { title: '你没有为任何人代交', message: '没有账号的员工，由人事指定谁来代交费用。' },
        },
        my_record: {
          label: '我的档案',
          emptyState: { title: '还没有你的档案', message: '由人事建立档案，并在上面填写你的账号。' },
        },
        contracts_ending: {
          label: '合同快到期',
          emptyState: { title: '近期没有合同到期', message: '合同在 90 天内到期或已经到期的在职员工会显示在这里。' },
        },
        leaving: {
          label: '即将离职',
          emptyState: { title: '没有人即将离职', message: '填写了计划离职日的在职员工会显示在这里。' },
        },
        data_to_review: {
          label: '待复核资料',
          emptyState: { title: '没有待复核的资料', message: '离职人员的“资料保存至”过期后会显示在这里，直到人事填写“资料复核日期”。' },
        },
      },
      _sections: {
        basic: { label: '员工' },
        place: { label: '部门和上级' },
        work: { label: '任职信息' },
      },
    },
    hr_employee_private: {
      label: '私密资料',
      pluralLabel: '私密资料',
      description: '员工的私密信息：证件、住址、紧急联系人',
      fields: {
        owner_id: { label: '所有者' },
        title: { label: '标题' },
        employee: { label: '员工' },
        id_type: {
          label: '证件类型',
          options: { national_id: '身份证', passport: '护照', other: '其他' },
        },
        id_number: { label: '证件号码' },
        birth_date: { label: '出生日期' },
        home_address: { label: '住址' },
        personal_phone: { label: '个人电话' },
        emergency_contact: { label: '紧急联系人' },
        emergency_phone: { label: '紧急联系电话' },
        leave_reason: { label: '离职原因' },
      },
      _views: {
        all_private_details: {
          label: '私密资料',
          emptyState: { title: '这里没有内容', message: '没有记录，或者没有你能看的记录。' },
        },
      },
      _sections: {
        identity: { label: '身份信息' },
        contact: { label: '住址和紧急联系人' },
        leaving: { label: '离职' },
      },
    },
    hr_employee_bank_account: {
      label: '银行账户',
      pluralLabel: '银行账户',
      description: '报销款付到的账户',
      fields: {
        owner_id: { label: '所有者' },
        title: { label: '标题' },
        employee: { label: '员工' },
        account_holder: { label: '户名' },
        bank_name: {
          label: '开户行及支行',
          help: '开户行所在国家使用银行代码的，请一并写在这里，例如美国的 routing number、英国的 sort code、印度的 IFSC。IBAN 填在“账号”里。',
        },
        account_number: { label: '账号' },
        number_entered_by: { label: '账号录入人' },
        restored_at: { label: '恢复时间' },
      },
      _views: {
        all_bank_accounts: {
          label: '银行账户',
          emptyState: { title: '这里没有内容', message: '没有记录，或者没有你能看的记录。' },
        },
      },
      _sections: {
        account: { label: '银行账户' },
      },
    },
  },
  hooks: {
    employee_dates: {
      refusals: {
        FORBIDDEN: { message: '只有人事或管理员可以填写计划离职日和资料保存期限。' },
        VALIDATION_FAILED: {
          message: '计划离职日不能早于入职日期。',
          reasons: { planned: { message: '计划离职日不能早于入职日期。' }, probation: { message: '试用期结束日不能早于入职日期。' } },
        },
        CONFLICT: { message: '计划离职日刚刚被改动。' },
      },
    },
    employee_rules: {
      refusals: {
        FORBIDDEN: {
          message: '任何人都不能把自己的用户填入“账号”或从中清除。请由另一位人事或管理员来做。',
          reasons: {
            self: { message: '任何人都不能把自己的用户填入“账号”或从中清除。请由另一位人事或管理员来做。' },
            own_record: { message: '任何人都不能删除或恢复自己的员工档案。请由另一位人事或管理员来做。' },
            filer_hr: { message: '担任人事岗位的人不能做费用代交人，请选择别人。' },
          },
        },
        CONFLICT: {
          message: '请先清空“账号”并保存，再填入另一个用户。',
          reasons: {
            replace: { message: '请先清空“账号”并保存，再填入另一个用户。' },
            entered: { message: '这个用户录入过此档案的银行账号。请先删除银行账户，之后由别人重新录入。' },
            filer_account: { message: '这个人有账号，费用由本人提交。只有没有账号的人才需要代交人。' },
            filer_record: { message: '费用代交人自己必须有员工档案，档案上填了账号，而且状态是“在职”。' },
            on_user: { message: '这个人有账号。上级和部门由管理员在用户上设置。' },
          },
        },
      },
    },
    employee_private_owner: {
      refusals: {
        FORBIDDEN: { message: '只有人事或管理员能填写离职原因。' },
        CONFLICT: { message: '这条记录所属的员工不能更改。' },
      },
    },
    employee_bank_account_rules: {
      refusals: {
        FORBIDDEN: {
          message: '只有人事能填写银行账户。',
          reasons: {
            own: { message: '任何人都不能填写自己的银行账户。请由另一位人事来做。' },
            hr_only: { message: '只有人事能填写银行账户。' },
            restore_own: { message: '这个账号是档案本人录入的。请由另一位人事重新录入银行账户。' },
          },
        },
        CONFLICT: {
          message: '这条记录所属的员工不能更改。',
          reasons: {
            moved: { message: '这条记录所属的员工不能更改。' },
          },
        },
      },
    },
  },
} satisfies TranslationData;
