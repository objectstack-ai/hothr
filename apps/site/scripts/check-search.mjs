// A word of the daily work leads to the user manual first, and one of the developers to *Make It Yours*: lib/manual-first.ts, on the built index.
import { readFileSync } from 'node:fs';
import { staticClient } from 'fumadocs-core/search/client/orama-static';
import { manualFirst } from '../lib/manual-first.ts';

const expected = [
  ['/api/search', 'receipt', '/docs/expense/recording'],
  ['/api/search', 'API', '/docs/make/api'],
  ['/api/search-zh', '票据', '/zh-Hans/docs/expense/recording'],
  ['/api/search-zh', '字段', '/zh-Hans/docs/make/first-change'],
];
// The client loads the index over HTTP. Here it is the built file.
globalThis.fetch = async (path) => new Response(readFileSync(new URL(`../out${path}`, import.meta.url)));
let wrong = 0;
for (const [from, query, page] of expected) {
  const [first] = manualFirst(await staticClient({ from }).search(query), query);
  if (first?.url === page) continue;
  wrong += 1;
  console.error(`The first result for "${query}" is ${first?.url ?? 'missing'}, expected ${page}`);
}
console.log(`check-search: ${expected.length} searches, ${wrong} wrong`);
process.exit(wrong ? 1 : 0);
