import Link from 'next/link';
import { HomeLayout } from 'fumadocs-ui/layouts/home';
import type { HomeText } from '@/lib/home/en';
import { baseOptions } from '@/lib/layout';
import { site } from '@/lib/site';

/** The home page. Every language has this layout and its own texts: `lib/home`. */
export function Home({ text }: { text: HomeText }) {
  const { url, docs, other, footer } = text;
  const otherLanguage = <Link href={other.url} hrefLang={other.lang} lang={other.lang}>{other.name}</Link>;
  return (
    <HomeLayout
      {...baseOptions}
      // The other language is a link, which a search engine can follow.
      i18n={false}
      // On a phone the links are in a closed menu, so the other language stands beside the name.
      nav={{ ...baseOptions.nav, url, children: <span className="ms-4 text-sm text-fd-muted-foreground sm:hidden">{otherLanguage}</span> }}
      links={[
        { text: text.nav.docs, url: docs },
        { text: <span lang={other.lang}>{other.name}</span>, url: other.url, on: 'nav' },
      ]}
    >
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 text-[17px] leading-relaxed">
        <header className="pt-16 pb-14 md:pt-24">
          <h1 className="display max-w-4xl text-[2.6rem] md:text-7xl">{text.title}</h1>
          <p className="mt-7 max-w-2xl text-lg text-fd-muted-foreground md:text-xl">{text.intro}</p>
          {text.notice && <p className="mt-6 max-w-2xl border-l-2 border-hot pl-4 text-fd-muted-foreground">{text.notice}</p>}
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href={`${docs}/try`} className="rounded-md bg-fd-foreground px-5 py-3 font-semibold text-fd-background hover:opacity-90">
              {text.run}
            </Link>
            <Link href={`${docs}/expense/recording`} className="rounded-md border px-5 py-3 font-semibold hover:bg-fd-accent">
              {text.manual}
            </Link>
          </div>
        </header>
      </main>
      <footer className="border-t">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap gap-x-6 gap-y-2 px-5 py-8 text-sm text-fd-muted-foreground">
          <span>{footer.licence}</span>
          <Link href={docs}>{text.nav.docs}</Link>
          <a href={site.github}>GitHub</a>
          <a href={`${site.github}/issues`}>{footer.tell}</a>
          {otherLanguage}
          <a href="https://objectstack.ai" className="md:ml-auto">{footer.platform}</a>
        </div>
      </footer>
    </HomeLayout>
  );
}
