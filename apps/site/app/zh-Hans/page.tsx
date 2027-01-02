import type { Metadata } from 'next';
import { Home } from '@/components/home';
import { zh } from '@/lib/home/zh';
import { languages, site } from '@/lib/site';

const title = 'HotHR：开源的人事应用，先从出差和报销做起';
const description = '出差前申请，回来后报销。HotHR 是开源的人事应用，部署在你自己的服务器上。';

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: '/zh-Hans', languages },
  openGraph: { siteName: site.name, type: 'website', locale: 'zh_CN', title, description, images: ['/og-zh.png'] },
};

export default function Page() {
  return <Home text={zh} />;
}
