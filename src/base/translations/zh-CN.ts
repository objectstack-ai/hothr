// Copyright (C) 2027 ObjectStack AI LLC. AGPL-3.0-only.

import type { TranslationData } from '@objectstack/spec/system';
import { employee } from './employee.zh-CN';

/** 简体中文: the base package's own names. A module's rows are in the module. */
export const zhCN: TranslationData = {
  ...employee,
  packages: {
    'app.objectstack.hothr': {
      name: 'HotHR',
      description: '面向中小企业的人事应用，先从出差和报销开始：记录花费，送审，拿到报销款。',
    },
  },
  apps: {
    hr_hothr: {
      label: '人事',
      description: '你的档案、你为公司支出的费用、事先申请的出差，以及报销这些费用的报销单',
      navigation: {
        group_expenses: { label: '差旅报销' },
        group_leave: { label: '休假' },
        group_checklist: { label: '入职与离职' },
        nav_employees: { label: '员工档案' },
        nav_my_record: { label: '员工档案' },
        nav_settings: { label: '人事设置' },
      },
    },
  },
  positions: {
    hr_employee: { label: '员工', description: '公司的任何员工：记录自己的费用和出差，并以上级身份审批送来的单据。' },
    hr_finance_manager: { label: '财务主管', description: '审核合计达到公司设定金额的报销单和没有上级的人的单据，并维护费用标准。' },
    hr_expense_accountant: { label: '报销会计', description: '向员工支付已批准的报销单，并维护费用标准。' },
    hr_specialist: { label: '人事', description: '维护员工档案、私密资料和银行账户，并能完整查看。不要交给同时审批或支付报销的人。' },
  },
  permissions: {
    hr_user: { label: '人事应用用户', description: '每位成员：记录自己的费用和出差申请，查看费用标准。' },
    hr_employee: { label: '员工', description: '记录、修改和删除自己的费用和出差申请，并附上票据。' },
    hr_finance_manager: { label: '财务主管', description: '查看全部报销单和出差申请，并维护费用标准。' },
    hr_expense_accountant: { label: '报销会计', description: '查看全部报销单和出差申请，并维护费用标准。' },
    hr_specialist: { label: '人事', description: '维护员工档案、私密资料和银行账户，并能完整查看。' },
  },
  datasets: {
    hr_headcount: {
      label: '你能看到的在职人数',
      description: '状态为“在职”的员工档案，有没有账号都算，入职日期还没到的也算，但只统计提问的人能看到的。人事、财务和管理员能看到所有人。经理看到自己和直接下属，替没有账号的员工代交费用的人还能看到这些员工，其他人只看到自己。提问的人不是人事、财务或管理员时，要说明这不是全公司的人数。',
      dimensions: {
        department: { label: '部门', description: '员工当前所在的部门，不含下级部门。' },
        employment_type: { label: '用工类型', description: '全职、兼职、临时工或实习生。' },
      },
      measures: {
        headcount: { label: '你能看到的在职人数', description: '提问的人能看到的、状态为“在职”的员工人数，入职日期还没到的也算。状态为“已离职”的不算。' },
      },
    },
  },
  books: {
    hr_employee_manual: {
      label: 'HotHR 员工档案手册',
      description: '员工档案、私密资料和银行账户：谁能看、谁能改，入职和离职怎么办，如何从 Excel 导入第一份名单，以及公司有多少人。',
      groups: { employee: { label: '员工档案' } },
    },
  },
};
