import Link from 'next/link';
import { Logo } from '@/components/logo';

// One file answers every wrong address, so it speaks both languages.
const words = [
  { lang: 'en', title: 'This page does not exist.', links: [['/', 'Home'], ['/docs', 'Documentation']] },
  { lang: 'zh-Hans', title: '没有这个页面。', links: [['/zh-Hans', '首页'], ['/zh-Hans/docs', '文档']] },
];

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-10 px-5 py-16">
      <p className="flex items-center gap-2"><Logo /></p>
      <h1 className="display text-5xl">404</h1>
      {words.map(({ lang, title, links }) => (
        <div key={lang} lang={lang}>
          <p className="text-lg">{title}</p>
          <p className="mt-2 flex gap-5">
            {links.map(([href, name]) => <Link key={href} href={href} className="font-medium text-hot underline-offset-4 hover:underline">{name}</Link>)}
          </p>
        </div>
      ))}
    </main>
  );
}
