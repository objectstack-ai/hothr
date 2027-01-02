import type { HomeText } from '@/lib/home/en';
import { chineseNotice } from '@/.collected/home.json';

export const zh: HomeText = {
  url: '/zh-Hans',
  docs: '/zh-Hans/docs',
  other: { url: '/', lang: 'en', name: 'English' },
  nav: { docs: '文档' },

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

  footer: { licence: 'HotHR，AGPL-3.0-only', tell: '告诉我们你的公司怎么运作', platform: '基于 ObjectStack 构建' },
};
