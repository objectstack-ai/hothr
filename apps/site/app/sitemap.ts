import type { MetadataRoute } from 'next';
import { site } from '@/lib/site';
import { chineseSource, source } from '@/lib/source';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  return ['', '/zh-Hans', ...[...source.getPages(), ...chineseSource.getPages()].map((page) => page.url)].map((path) => ({ url: `${site.url}${path}` }));
}
