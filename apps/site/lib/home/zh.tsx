import type { HomeText } from '@/lib/home/en';
import { chineseNotice } from '@/.collected/home.json';
import { partsOf } from '@/lib/home/parts';
import { site } from '@/lib/site';

export const zh: HomeText = {
  url: '/zh-Hans',
  docs: '/zh-Hans/docs',
  images: 'zh/',
  other: { url: '/', lang: 'en', name: 'English' },
  nav: { docs: '文档', roadmap: '功能和进度' },

  title: (
    <>
      <span className="block">出差前申请，</span>
      <span className="block">回来后报销。</span>
    </>
  ),
  intro: 'HotHR 是开源的人事应用，先从出差和报销做起，部署在你自己的服务器上。',
  notice: chineseNotice,
  run: '在你的电脑上试用',
  manual: '阅读用户手册',
  hero: '一张出差的报销单，合计 2,176.00，已付款，下面是四笔费用',
  phoneHero: '手机上的同一张报销单',

  trip: {
    title: '一次出差，从头走到尾',
    space: '',
    text: '销售部的林悦去拜访一位客户，共四天。人名都是虚构的。',
    steps: [
      ['先申请。', '林悦写下去哪里、什么时候、为什么、大约花多少：2,200.00。'],
      ['上级批准，', '在审批中心就能批。'],
      ['记下花费，', '每笔附上票据，写明谁付的钱。'],
      ['一次提交。', '四笔费用放进一张报销单，对应这次出差。'],
      ['两个人审批。', '先是上级；金额满 2,000，财务主管也要批。这个金额由公司设定。'],
      ['财务标记已付款，', '写上日期和参考号，出差申请自动关闭。'],
    ],
    money: 'HotHR 只记录付款，不转账。',
    all: '出差的每一步怎么做',
    approved: '已批准的出差申请，预计金额 2,200.00',
    approvedCaption: '批准后的出差申请。之后的花费会和这里的预计金额对照。',
    inbox: '审批人看到的待审批报销单',
    inboxCaption: '报销单等着审批人决定。',
    bill: '这次出差花了多少',
    head: ['费用', '付款方', '金额'],
    rows: [
      ['机票', '公司', '640.00'],
      ['酒店，3 晚，每晚 380.00', '员工', '1,140.00'],
      ['餐饮，4 天', '员工', '300.00'],
      ['出租车', '员工', '96.00'],
    ],
    sums: [
      ['合计', '2,176.00'],
      ['应报销，不含机票', '1,536.00'],
      ['与预计的差额', '-24.00'],
    ],
    expenses: '报销单上的四笔费用，各有类别、付款方和金额',
  },

  positions: {
    title: '四种岗位',
    text: '一个人可以有几个岗位。不论有什么岗位，都不能审批自己的报销单。',
    list: [
      ['员工', '录入并提交自己的费用和出差申请；作为上级，审批送来的单据。'],
      ['财务主管', '查看所有报销单和出差申请，审批大额报销单，维护费用标准。'],
      ['报销会计', '查看所有报销单和出差申请，把已批准的报销单标记为已付款，维护费用标准。'],
      ['人事', '维护所有员工档案、私密资料和银行账户，并指定谁替没有账号的人提交费用。看不到别人的费用。'],
    ],
    all: '由谁审批',
    anchor: '由谁审批',
  },

  parts: {
    title: '功能和进度',
    list: partsOf(
      {
        'Travel and expenses': { name: '出差和报销', what: '出差申请、带票据的费用、报销单、审批和付款。', page: '/expense/recording' },
        'Employee record': { name: '员工档案', what: '公司的每个人，不论有没有账号；私密资料只有少数人能看。', page: '/employee/record' },
        'Expenses filed for someone else': { name: '替别人报销', what: '替没有账号的人提交费用。提交的人和花钱的人都不能审批。', page: '/expense/for-workers' },
        Leave: { name: '请假', what: '申请、余额、审批，以及谁不在。' },
        'Expense figures and asking an AI for them': { name: '费用数字', what: '十个费用数字，每个只有一种算法，通过你连接的 AI 助手查询。', page: '/expense/figures' },
        'Joining and leaving': { name: '入职和离职', what: '清单、计划的离职日，以及合同或试用期到期前的提醒。' },
      },
      { here: '可以使用', planned: '计划中' },
    ),
    leftOut: '有意不做：工资、社保和个税、考勤机、招聘、绩效考核。',
    full: '完整的路线图（英文）',
  },

  yours: {
    title: '部署在你自己的服务器上',
    parts: [
      ['你自己的数据库', '数据在你自己运行的 PostgreSQL 里，票据是同一台服务器上的文件。', '安装', '/zh-Hans/docs/install'],
      ['开源', '许可证是标准的 AGPL-3.0，源代码在 GitHub 上。', '查看源代码', site.github],
      ['可以修改', '加一个字段，改一条规则或审批，再用自带的测试检查。', '怎样修改', '/zh-Hans/docs/change'],
    ],
  },

  footer: { licence: 'HotHR，AGPL-3.0-only', tell: '告诉我们你的公司怎么运作', platform: '基于 ObjectStack 构建' },
};
