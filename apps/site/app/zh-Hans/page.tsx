import type { Metadata } from 'next';
import { Home } from '@/components/home';
import { zh } from '@/lib/home/zh';
import { languages, site } from '@/lib/site';

const title = 'HotHR：人事系统，照你公司的规矩来';
const description = '开源，专门做成让你的 AI 编程工具来改：几行你读得懂的定义，先过检查再运行，规矩对谁都一样。先从出差和报销用起。';

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: '/zh-Hans', languages },
  openGraph: { siteName: site.name, type: 'website', locale: 'zh_CN', title, description, images: ['/og-zh.png'] },
};

export default function Page() {
  return <Home text={zh} />;
}
