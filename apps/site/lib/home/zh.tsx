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
      <span className="block">人事系统，</span>
      <span className="block">照你公司的规矩来。</span>
    </>
  ),
  intro: '开源，专门做成让你的 AI 编程工具来改。把新规矩告诉它，它写几行你读得懂的定义，先过检查再运行，之后由平台对每个人执行。',
  notice: chineseNotice,
  run: '在你的电脑上试用',
  manual: '看看改一处要做什么',
  hero: '一张出差的报销单，合计 2,176.00，已付款，下面是四笔费用',
  phoneHero: '手机上的同一张报销单',

  ask: { you: '你说', quote: '费用加一个项目编号，满 1,000 必须填。', agent: '你的 AI 编程工具写' },

  change: {
    title: '要改什么，说一句就行',
    text: '多数人事软件要你照它的方式办事。在 HotHR 里，一条规矩就是几行你读得懂的定义，你的 AI 编程工具也写得出来。',
    steps: [
      ['AI 写，你来看', '加上四种语言的名称和财务列表里的一列，上面这处改动一共 11 行。看过了，再决定留不留。'],
      ['先检查，再运行', '我们故意写错一个字段名，检查在五秒内拦下，还给出了正确的写法。'],
      ['处处生效', '1,200 的费用不填项目编号，在界面上、通过 API、让 AI 助手录入，都会被拒绝。规则只写了一次。'],
    ],
    code: 'project_number: Field.text({\n  label: \'Project Number\',\n  requiredWhen: P`record.amount >= 1000`,\n})',
    refused: 'unknown field `amout` on `hr_expense` — did you mean `amount`?',
    screen: '费用表单：金额 1,200 时，新加的“项目编号”必须填写',
    limit: '检查能找出写错的地方。是不是你想要的，要在运行的应用里看一眼。',
    how: '动手改第一处',
  },

  rules: {
    title: '规矩对谁都一样，AI 也不例外',
    text: 'HotHR 运行在开源平台 ObjectStack 上。不论是人、程序还是 AI 助手，每一次操作都由平台检查权限。',
    list: [
      ['谁都不能批自己的', '上级不行，财务不行，管理员也不行。'],
      ['AI 助手的权限不会超过你', '通过 MCP 接上 Claude 或别的助手。它只能看到你的账号能看的内容。通过浏览器登录时，提交、审批和标记已付款，仍然要人来做。'],
      ['私密的就是私密的', '证件和银行账户另设权限，上级也看不到。'],
    ],
    all: '谁能做什么',
    anchor: '由谁审批',
  },

  trip: {
    title: '先从出差和报销用起',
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

  parts: {
    title: '功能和进度',
    list: partsOf(
      {
        'Travel and expenses': { name: '出差和报销', what: '出差申请、带票据的费用、报销单、审批和付款。', page: '/expense/recording' },
        'Employee record': { name: '员工档案', what: '公司的每个人，不论有没有账号；私密资料只有少数人能看。', page: '/employee/record' },
        'Expenses filed for someone else': { name: '替别人报销', what: '替没有账号的人提交费用。提交的人和花钱的人都不能审批。', page: '/expense/for-workers' },
        Leave: { name: '休假', what: '申请、余额、审批，以及谁不在。', page: '/leave/asking' },
        'Expense figures and asking an AI for them': { name: '费用数字', what: '十个费用数字，每个只有一种算法，通过你连接的 AI 助手查询。', page: '/expense/figures' },
        'Joining and leaving': { name: '入职和离职', what: '清单、计划的离职日，以及合同或试用期到期前的提醒。' },
      },
      { here: '可以使用', next: '下一版提供', planned: '计划中' },
    ),
    leftOut: '有意不做：工资、社保和个税、考勤机、招聘、绩效考核。',
    full: '完整的路线图（英文）',
  },

  yours: {
    title: '是你的，一直是你的',
    parts: [
      ['你的服务器，你的数据', '数据都在你自己运行的 PostgreSQL 里，票据是同一台服务器上的文件。', '安装', '/zh-Hans/docs/install'],
      ['不按人头收费', 'HotHR 按 AGPL-3.0 开源，多少人用、怎么改都可以。把改过的版本通过网络给别人用时，要向他们提供源代码。', '查看源代码', site.github],
      ['升级时，改动一起带走', '你的改动和我们的代码一起放在 Git 里。我们试过给改过的 HotHR 升级：新字段、规则和数据都还在。你和我们改了同一条规矩时，要再看一眼，自带的测试会帮你找到地方。', '怎样修改', '/zh-Hans/docs/change'],
    ],
  },

  end: { title: '拿你公司的一条规矩试试。', text: '四条命令，就能在你的电脑上跑起来。替客户做系统？就从客户的一条规矩开始。' },

  footer: { licence: 'HotHR，AGPL-3.0-only', tell: '告诉我们你的公司怎么运作', platform: '基于 ObjectStack 构建' },
};
