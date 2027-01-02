# hothr.ai

The home page and the documentation of HotHR. Next.js and Fumadocs build it into plain files in `out/`; no server code runs. It follows the site of
[HotERP](https://github.com/objectstack-ai/hoterp/tree/main/apps/site), as the product owner asked on 2027-01-01.

⛔ **It is published only on the product owner's word.** `pnpm release` uploads it to Cloudflare; building and checking it publishes nothing.

```bash
cd apps/site
pnpm install
pnpm dev      # http://localhost:4013, with the texts as they stand here
pnpm build && pnpm check   # builds the texts of this directory and follows every link, then builds what would be published
pnpm preview  # http://localhost:4114, the built files as Cloudflare serves them
```

It is a project of its own, with its own lockfile. HotHR is installed, built and checked without it.

## Where each text belongs

**Write a text where it belongs, not here.** `scripts/collect.mjs` takes each from the file that owns it, and stops with a message when a page is missing,
a link leads nowhere or a file no longer has the shape it reads.

| On the site | English | Chinese |
| --- | --- | --- |
| User Manual | `src/docs/hr_<chapter>_<page>.md` for the app package, `src/<module>/docs/` for a module | `<page>.zh.md` beside it |
| The chapters of the manual, their names and order | the groups of the books in `src/<module>/books/` | `books` in `src/<module>/translations/zh-CN.ts` |
| What HotHR does; Try it on your computer; Change HotHR | the [README](../../README.md): *What it does today* and *Not here yet*; *Run it*; *Check a change* | `content/readme/what.zh.md`, `try.zh.md`, `change.zh.md` |
| The notice, and the banner on every page | the quotation at the top of the README. Both go when it goes | `content/notice.zh.json`; the banner is in `components/document.tsx` |
| The first page of the documentation | `content/index.md` | `content/index.zh.md` |
| Installing HotHR | `content/run/install.md` | `content/run/install.zh.md` |
| The first change; connecting another system | `content/make/first-change.md`, `api.md` | `first-change.zh.md`, `api.zh.md` |
| The home page | `lib/home/en.tsx` | `lib/home/zh.tsx` |

- **Every page is there in both languages**, and whoever changes one changes both. A page without its Chinese one stops the build.
- A new page of the manual, or a new module with its book, needs no change here. Its address follows its name: `hr_expense_travel_request.md` is
  `/docs/expense/travel-request`. Whoever renames a page adds a line for each language to `public/_redirects`.
- Pages for whoever runs the server go to `content/run/`, those for whoever changes HotHR to `content/make/`. `areas` in `scripts/collect.mjs` says where
  each stands in the menu. An area without a page is not shown.
- `content/run/install.md` clones `main`, because no version is released yet. The first release changes the line, and the sentence above it, to its tag.
- A block of ` ```metadata ` in the manual is drawn by the app and left out here.
- The mark is that of `src/base/icon.ts`, also in `app/icon.svg`, `components/logo.tsx` and the two pictures for shared links, `public/og.png` and
  `public/og-zh.png`.

## Which version it describes

Until the first release, the documentation is that of `main`, and the foot of its menu says "preview, not released yet". As soon as the repository has a
tag `v*`, `pnpm build` takes every page under `/docs` from the tag of the version in `package.json`, so nobody reads about what they cannot install yet.
The home page, the notice and the code of the site always come from `main`.

A mistake in a page of a released version is corrected on `main`. When it should not wait for the next release, `corrections.json` names it, under the version: the full
commit that has the right text, and the files or sections of the README to take from it, such as
`{ "0.1.0": { "<commit>": ["README.md#Run it", "src/expense/docs"] } }`.
