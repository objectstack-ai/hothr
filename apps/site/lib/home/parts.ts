import { pages, parts } from '@/.collected/home.json';

/** What the home page says about a part of the roadmap. A part that can be used has a page of the manual. */
type PartText = { name: string; what: string; page?: string };

/**
 * The parts of docs/ROADMAP.md, each with its text, by its English name. A part that is built and has no page in the version described comes with the next one. The build stops when one of the two has a part that the other lacks.
 */
export function partsOf(texts: Record<string, PartText>, words: { here: string; next: string; planned: string }) {
  const names = parts.map(({ name }) => name);
  const wrong = [...names.filter((name) => !texts[name]), ...Object.keys(texts).filter((name) => !names.includes(name))];
  if (wrong.length > 0) throw new Error(`apps/site/lib/home: the parts of docs/ROADMAP.md and those of the home page differ: ${wrong.join(', ')}`);
  return parts.map(({ name, state }) => {
    const here = /^done\b|\bbuilt\b/.test(state);
    const { page, ...text } = texts[name];
    if (here !== Boolean(page)) throw new Error(`apps/site/lib/home: docs/ROADMAP.md says of "${name}": ${state}. ${here ? 'It needs the page that describes it' : 'It can have no page yet'}`);
    const released = page && pages.includes(`/docs${page}`);
    return { ...text, page: released ? page : undefined, state: released ? words.here : here ? words.next : words.planned };
  });
}
