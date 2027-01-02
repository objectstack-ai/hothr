# hothr.ai

The home page and the documentation of HotHR. Next.js and Fumadocs build it into plain files in `out/`; no server code runs. It follows the site of
[HotERP](https://github.com/objectstack-ai/hoterp/tree/main/apps/site), as the product owner asked on 2027-01-01.

⛔ **It is published only on the product owner's word.** `pnpm release` uploads it to Cloudflare; building and checking it publishes nothing.

```bash
cd apps/site
pnpm install
pnpm dev      # http://localhost:4013, with the texts as they stand here
pnpm build && pnpm check   # what CI runs, as the check Website: builds the texts of this directory and follows every link, then builds what would be published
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
| The notice on the home page, *HotHR Documentation*, *What HotHR Does* and *Install*, and *Preview* beside the name on every page | the quotation at the top of the README. Both go when it goes | `content/notice.zh.json`; *Preview* is in `components/logo.tsx`, the same in both languages |
| The first page of the documentation | `content/index.md` | `content/index.zh.md` |
| Installing and running HotHR | `content/run/install.md`, `people.md`, `address.md`, `mail.md`, `backup.md`, `update.md`, `trouble.md` | `<page>.zh.md` beside it |
| The first change; updating after it; connecting another system | `content/make/first-change.md`, `update-changed.md`, `api.md` | `<page>.zh.md` beside it |
| The home page | `lib/home/en.tsx` | `lib/home/zh.tsx` |
| The pictures of the home page | `docs/images/` | `docs/images/zh/`, the same names |

- **Every page is there in both languages**, and whoever changes one changes both. A page without its Chinese one stops the build, and
  `scripts/check-chinese-pages.sh` fails in *Verify* when a pull request changes the English alone. When the Chinese needs no change, a commit message
  says why: `Chinese-Unchanged: src/expense/docs/hr_expense_recording.zh.md (a typo in the English)`.
- **Whoever changes a section of the README that the site shows** compares its Chinese page with it. The page names the English it was compared with,
  `english:` in its front matter, and the build stops when that is not the README as it stands, and says what to write there.
- **The search** shows a page of *Make It Yours* after the other pages that have as many hits: `lib/manual-first.ts`. `pnpm check` looks at four words.
- A new page of the manual, or a new module with its book, needs no change here. Its address follows its name: `hr_expense_travel_request.md` is
  `/docs/expense/travel-request`. Whoever renames a page adds a line for each language to `public/_redirects`.
- Pages for whoever runs the server go to `content/run/`, those for whoever changes HotHR to `content/make/`. `areas` in `scripts/collect.mjs` says where
  each stands in the menu. An area without a page is not shown.
- `content/run/install.md`, `content/run/update.md` and `content/make/update-changed.md` name the version that they install or take in, in both languages. The pull
  request of each release changes it: the build stops when it is not the version in `package.json`.
- A block of ` ```metadata ` in the manual is drawn by the app and left out here.
- The mark is that of `src/base/icon.ts`, also in `app/icon.svg`, `components/logo.tsx` and the two pictures for shared links, `public/og.png` and
  `public/og-zh.png`.

## Which version it describes

Without any tag `v*` in the repository, the documentation is that of `main`, and the foot of its menu says "preview, not released yet"; `pnpm release`
refuses to publish that. As soon as there is one, `pnpm build` takes every page under `/docs` from the tag of the version in `package.json`, so nobody reads about what they cannot install yet.
The home page, the notice and the code of the site always come from `main`.

A mistake in a page of a released version is corrected on `main`. When it should not wait for the next release, `corrections.json` names it, under the version: the full
commit that has the right text, and the files or sections of the README to take from it, such as
`{ "0.1.0": { "<commit>": ["README.md#Run it", "src/expense/docs"] } }`.

## Publishing

Cloudflare serves the files at hothr.ai; `wrangler.jsonc` and `public/_headers` say how. ⛔ Nothing about the website is set in the dashboard of
Cloudflare, with one exception: a change is a pull request here. The exception is *Always Use HTTPS*, which is on for the domain hothr.ai under *SSL/TLS* ›
*Edge Certificates*, because `wrangler.jsonc` cannot set it and the token that publishes may not (product owner, 2027-01-02).

The workflow *Publish the website* (`.github/workflows/publish-website.yml`) builds `main`, checks it and uploads it. It runs only when somebody starts it.

**Who decides:** the product owner, each time, until they say otherwise. The workflow does not check that.

1. **Look at what goes live.** These commands work in every directory of the repository:

   ```bash
   shows=(:/apps/site :/README.md :/docs/ROADMAP.md :/docs/images :/package.json ':/src/*/docs' ':/src/*/books' ':/src/*/translations/zh-CN.ts')
   repo=repos/objectstack-ai/hothr
   git fetch origin main && looked=$(git rev-parse origin/main)
   live=$(gh api "$repo/actions/workflows/publish-website.yml/runs?status=success&per_page=1" --jq '.workflow_runs[0].head_sha')
   git log --oneline $live..$looked -- "${shows[@]}"      # 1. what goes live
   gh api "$repo/commits/$looked/check-runs" --jq '.check_runs[] | "\(.name): \(.conclusion)"'      # 2. its checks
   ```

   The first names the pull requests that go live, and the product owner hears which. Before the first publication `live` is empty: then look at the whole
   site, with `pnpm build && pnpm preview`. The second has to say `success` for *Verify* and *Website*. From the first release on, a change of the
   manual, of `content/` or of a section of the README goes live only with the next release, or when `corrections.json` names it. When there is a release
   among them, look first that its tag exists.
2. **Start it:** `gh workflow run publish-website.yml --ref main`, or the button *Run workflow* under Actions. It takes `main` as it is at that
   moment, so compare the commit of the run with `$looked` at once. When they differ, look at what came in between in the same way, or cancel the
   run. Then wait until it is green.
3. **Look at the website:** the home page in both languages, each changed page under `/docs` and `/zh-Hans/docs`, and the old address of each page that
   moved. A new address takes about a minute to reach every server: look again before you call a 404 a fault.

It reads `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`, a token made from the template *Edit Cloudflare Workers* and limited to this
one account and to hothr.ai. Both belong to the environment `website` of the repository (Settings, Environments), whose *Deployment
branches* allow `main` alone. ⛔ Not to the secrets of the repository: a workflow on any branch can read those.
