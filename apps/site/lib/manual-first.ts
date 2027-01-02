import type { SortedResult } from 'fumadocs-core/search';

/** The pages of *Make It Yours*: /docs/make/… and /docs/change, in both languages. */
const forDevelopers = /\/docs\/(make\/|change$)/;

/**
 * Whoever searches for "receipt" wants to attach one in the app, and not over the API. So a page of *Make It Yours* comes after every other page that has
 * at least as many hits. It keeps its place before those with fewer ("API"), and when its title has the words ("connect").
 */
export function manualFirst(results: SortedResult[], query: string): SortedResult[] {
  // A page, then its hits.
  const pages: SortedResult[][] = [];
  for (const result of results) {
    if (result.type === 'page') pages.push([result]);
    else pages.at(-1)?.push(result);
  }
  const words = query.trim().toLowerCase();
  const ordered = [...pages];
  for (const page of pages) {
    const [{ url, content }] = page;
    if (!forDevelopers.test(url) || String(content).toLowerCase().includes(words)) continue;
    const from = ordered.indexOf(page);
    const to = ordered.findLastIndex((other) => !forDevelopers.test(other[0].url) && other.length >= page.length);
    if (to > from) ordered.splice(to, 0, ...ordered.splice(from, 1));
  }
  return ordered.flat();
}
