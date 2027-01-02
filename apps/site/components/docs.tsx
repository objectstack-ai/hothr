import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DocsLayout } from 'fumadocs-ui/layouts/docs';
import { DocsBody, DocsDescription, DocsPage, DocsTitle } from 'fumadocs-ui/layouts/docs/page';
import defaultMdxComponents from 'fumadocs-ui/mdx';
import Link from 'next/link';
import { state, version } from '@/.collected/version.json';
import { baseOptions } from '@/lib/layout';
import { chineseSource, source } from '@/lib/source';

type Props = { params: Promise<{ slug?: string[] }> };

/** What the documentation describes: `state` in `scripts/released.mjs`. */
const described: Record<string, { en: string; zh: string }> = {
  released: { en: `Documentation of HotHR ${version}`, zh: `HotHR ${version} 的文档` },
  next: { en: `What comes after ${version}, not released yet`, zh: `${version} 之后的版本，尚未发布` },
  preview: { en: `${version} preview, not released yet`, zh: `${version} 预览版，尚未发布` },
};

/** The routes of the documentation in one language: `app/docs` and `app/zh-Hans/docs`. */
export function documentation(language: 'en' | 'zh') {
  const pages = language === 'zh' ? chineseSource : source;
  const home = language === 'zh' ? '/zh-Hans' : '/';
  const base = language === 'zh' ? '/zh-Hans/docs' : '/docs';

  function Layout({ children }: { children: React.ReactNode }) {
    return (
      <DocsLayout tree={pages.getPageTree()} tabMode="top" {...baseOptions} nav={{ ...baseOptions.nav, url: home }} sidebar={{ footer: <Link href={`${base}/what`} className="block pt-2 text-sm text-fd-muted-foreground hover:text-fd-foreground">{described[state][language]}</Link> }}>
        {children}
      </DocsLayout>
    );
  }

  async function Page({ params }: Props) {
    const { slug } = await params;
    const page = pages.getPage(slug);
    if (!page) notFound();
    const Content = page.data.body;
    return (
      <DocsPage toc={page.data.toc}>
        <DocsTitle>{page.data.title}</DocsTitle>
        <DocsDescription>{page.data.description}</DocsDescription>
        <DocsBody>
          <Content components={defaultMdxComponents} />
        </DocsBody>
      </DocsPage>
    );
  }

  async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { slug } = await params;
    const page = pages.getPage(slug);
    if (!page) notFound();
    const english = source.getPage(slug)!.url;
    return {
      title: page.data.title,
      description: page.data.description,
      alternates: { canonical: page.url, languages: { en: english, 'zh-Hans': chineseSource.getPage(slug)!.url, 'x-default': english } },
    };
  }

  return { Layout, Page, generateMetadata, generateStaticParams: () => pages.generateParams() };
}
