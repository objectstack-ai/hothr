import { docs, zh } from 'fumadocs-mdx:collections/server';
import { loader } from 'fumadocs-core/source';

/** The documentation in each language. Both have the same pages: `scripts/collect.mjs` stops when one is missing. */
export const source = loader({ baseUrl: '/docs', source: docs.toFumadocsSource() });
export const chineseSource = loader({ baseUrl: '/zh-Hans/docs', source: zh.toFumadocsSource() });
