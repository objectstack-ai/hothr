import { defineConfig, defineDocs } from 'fumadocs-mdx/config';
import remarkCjkFriendly from 'remark-cjk-friendly';

// Written by scripts/collect.mjs from the manual and the README. Not in git.
const collected = (dir: string) => defineDocs({ dir, docs: { postprocess: { includeProcessedMarkdown: true } } });

export const docs = collected('.collected/docs');
export const zh = collected('.collected/zh');

// Without it, **…。** before a Chinese character is not bold: the stars are shown, and the bold text after it is turned inside out.
export default defineConfig({ mdxOptions: { remarkPlugins: (plugins) => [remarkCjkFriendly, ...plugins] } });
