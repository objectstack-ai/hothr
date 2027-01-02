// Collects what the site shows from the files that own it, so that nothing is written twice:
//
//   node scripts/collect.mjs          the documentation of the released version, as its tag has it, with the corrections of corrections.json.
//                                     Before the first release, that of this working tree
//   node scripts/collect.mjs --next   the documentation as it stands in this working tree
//
// The home page, the notice and the state of each part are those of this working tree either way.
//
//   src/docs/, src/<module>/docs/     the manual inside the app      → /docs/expense/…, a chapter for each prefix (hr_employee_*, hr_expense_*)
//   src/<module>/books/               the names and the order of the chapters
//   src/<module>/translations/zh-CN.ts   their Chinese names
//   README.md                         what it does, trying, changing → /docs/what, /docs/try, /docs/change
//                                     and the quotation at its top   → the home page, /docs, /docs/what, /docs/install, and *Preview* beside the name
//   docs/ROADMAP.md                   the parts and their state      → .collected/home.json
//   docs/images/                      the screenshots                → /images
//   content/                          the pages only the site has; content/run/ is for whoever runs the server, content/make/ for whoever changes HotHR
//
// The same pages in Simplified Chinese → /zh-Hans/docs/…, from <page>.zh.md beside the English one.
//
// It stops with a message when a file is missing or no longer has the shape it reads. A page that is quietly missing would be worse.
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { documented, sectionOf } from './released.mjs';

const site = join(dirname(fileURLToPath(import.meta.url)), '..');
const repo = join(site, '../..');
const out = join(site, '.collected');
const fail = (message) => {
  console.error(`collect: ${message}`);
  process.exit(1);
};
const { version, tag, released, state, from: shown } = documented(repo, {
  next: process.argv.includes('--next'),
  corrections: JSON.parse(readFileSync(join(site, 'corrections.json'), 'utf8')),
  fail,
});
const github = 'https://github.com/objectstack-ai/hothr/';

/** A file of the version that the documentation describes. */
const read = (path) => (existsSync(join(shown, path)) ? readFileSync(join(shown, path), 'utf8') : fail(`${path} is missing`));
/** A file of this working tree. */
const readNow = (path) => readFileSync(join(repo, path), 'utf8');
/** The names in a directory of the version described, none when it is not there. */
const list = (path) => (existsSync(join(shown, path)) ? readdirSync(join(shown, path)).sort() : []);
const texts = 'apps/site/content';
const write = (path, text) => {
  mkdirSync(dirname(join(out, path)), { recursive: true });
  writeFileSync(join(out, path), text);
};
const front = (text, from) => /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text) ?? fail(`${from} has no front matter`);
const chineseOf = (path) => path.replace(/\.md$/, '.zh.md');

rmSync(out, { recursive: true, force: true });

// ── Two languages ───────────────────────────────────────────────────────────
// Every page is there in both, so that a reader stays in their language and the switch between them always leads somewhere.
/** The addresses of all pages, and each text with the file it comes from, to look at its links at the end. */
const addresses = new Set();
const written = [];
const addressOf = (path) => `/docs/${path.replace(/\([^)]+\)\//, '').replace(/\.md$/, '')}`.replace(/\/index$/, '');
/** Files on GitHub are those of the version described. The newest roadmap is the one to read, and the notes of the newest version. */
const pinned = (text) =>
  text.replace(/(https:\/\/github\.com\/objectstack-ai\/hothr\/(?:blob|tree)\/)main\/(?!docs\/ROADMAP\.md|CHANGELOG\.md)/g, (whole, start) => (released ? `${start}${tag}/` : whole));
/** `english` and `chinese` are each a text and the file it comes from. */
const publish = (path, english, chinese) => {
  addresses.add(addressOf(path));
  for (const [tree, { text, from }] of [['docs', english], ['zh', chinese]]) {
    write(`${tree}/${path}`, pinned(text));
    written.push({ text, from, docs: tree === 'zh' ? '/zh-Hans/docs' : '/docs' });
  }
};
const meta = (path, english, chinese) => {
  write(`docs/${path}/meta.json`, JSON.stringify(english));
  write(`zh/${path}/meta.json`, JSON.stringify({ ...english, ...chinese }));
};

// ── The manual ──────────────────────────────────────────────────────────────
// The pages of the app package are in src/docs, those of a module in src/<module>/docs.
const packages = list('src').filter((name) => existsSync(join(shown, 'src', name, 'index.ts')));
const manualFolders = ['src/docs', ...packages.map((name) => `src/${name}/docs`)];
// src/expense/docs/hr_expense_travel_request.md → chapter "expense", page "travel-request"
const pageOf = (path) => {
  const [, chapter, page] = /\/hr_([a-z0-9]+)_([a-z0-9_]+)\.md$/.exec(path) ?? fail(`${path}: expected a name like hr_expense_recording.md`);
  return { chapter, page: page.replaceAll('_', '-') };
};

/** Links as they work in the repository or in the app → links as they work on the site. */
const relink = (text, from, docs = '/docs') =>
  text.replace(/(?<!!)\[([^\]]+)\]\(([^)\s]+)(?: "[^"]*")?\)/g, (whole, label, href) => {
    if (/^(https?:|mailto:|#)/.test(href)) return whole;
    // A screen of the running app. The site cannot open it.
    if (href.startsWith('/_console/')) return label;
    const [path, anchor] = href.split('#');
    const hash = anchor ? `#${anchor}` : '';
    const file = new URL(path, `file:///${from}`).pathname.slice(1);
    if (!existsSync(join(shown, file))) fail(`${from}: ${href} leads nowhere`);
    // A page that only the site has: content/make/api.md.
    const own = /^apps\/site\/content\/(run|make)\/([a-z-]+)\.md$/.exec(file);
    if (own) return `[${label}](${docs}/${own[2] === 'install' ? '' : `${own[1]}/`}${own[2]}${hash})`;
    if (!manualFolders.includes(dirname(file))) return `[${label}](${github}blob/main/${file}${hash})`;
    const { chapter, page } = pageOf(file);
    return `[${label}](${docs}/${chapter}/${page}${hash})`;
  });

const manual = (path, docs) => {
  const [, head, body] = front(read(path), path);
  // The site prints the title from the front matter. The app draws a block of ```metadata; here it would be shown as it is written.
  const text = relink(body, path, docs).replace(/^\s*# .+\n/, '').replace(/^```metadata\n[\s\S]*?^```\n\n?/gm, '');
  return { head, text: `---\n${head}\n---\n${text}`, from: path };
};
const chapters = new Map();
for (const folder of manualFolders) {
  const files = list(folder).filter((name) => name.endsWith('.md'));
  for (const file of files.filter((name) => name.endsWith('.zh.md')))
    if (!files.includes(file.replace('.zh.md', '.md'))) fail(`${folder}/${file} has no English page beside it: ${file.replace('.zh.md', '.md')} is missing`);
  for (const file of files.filter((name) => !name.endsWith('.zh.md'))) {
    const path = `${folder}/${file}`;
    const { chapter, page } = pageOf(path);
    const english = manual(path, '/docs');
    const order = Number(/^order: (\d+)$/m.exec(english.head)?.[1] ?? fail(`${path} has no order`));
    chapters.set(chapter, [...(chapters.get(chapter) ?? []), { page, order, path }]);
    publish(`(manual)/${chapter}/${page}.md`, english, manual(chineseOf(path), '/zh-Hans/docs'));
  }
}
// The chapters have the names and the order they have in the app: the groups of the books, a book after the other.
const groups = packages
  .flatMap((name) => list(`src/${name}/books`).map((file) => ({ name, path: `src/${name}/books/${file}` })))
  .flatMap(({ name, path }) => {
    const text = read(path);
    if (!text.includes('defineBook(')) return [];
    const [, book] = /\n  name: '(\w+)'/.exec(text) ?? fail(`${path} names no book`);
    const [, place] = /\n  order: (\d+)/.exec(text) ?? fail(`${path} has no order`);
    const found = [...text.matchAll(/\{ key: '(\w+)', label: '([^']+)', order: (\d+), include: 'hr_([a-z0-9]+)_\*' \}/g)];
    if (found.length === 0 || found.length !== text.match(/\binclude:/g)?.length) fail(`${path}: a group is not written as { key: 'expense', label: 'Expenses', order: 1, include: 'hr_expense_*' }`);
    // Their Chinese names are those of the app.
    const translations = `src/${name}/translations/zh-CN.ts`;
    const [, names] = new RegExp(`\\n  books: \\{[\\s\\S]*?\\b${book}: \\{[\\s\\S]*?groups: \\{([\\s\\S]*?)\\n    \\}`).exec(read(translations)) ?? fail(`${translations} has no names for the book ${book}`);
    return found.map(([, key, title, order, chapter]) => ({
      path,
      title,
      chinese: new RegExp(`\\b${key}: \\{ label: '([^']+)'`).exec(names)?.[1] ?? fail(`${translations} has no name for the group ${key} of the book ${book}`),
      chapter,
      order: Number(place) * 1000 + Number(order),
    }));
  })
  .sort((a, b) => a.order - b.order);
for (const { path, title, chinese, chapter } of groups) {
  const pages = chapters.get(chapter) ?? fail(`${path}: no page is named hr_${chapter}_*`);
  pages.sort((a, b) => a.order - b.order || a.page.localeCompare(b.page));
  meta(`(manual)/${chapter}`, { title, pages: pages.map(({ page }) => page) }, { title: chinese });
}
for (const [chapter, [{ path }]] of chapters) if (!groups.some((group) => group.chapter === chapter)) fail(`${path} is in no book: none includes hr_${chapter}_*`);

// ── Before the first release ────────────────────────────────────────────────
// The README says at its top that HotHR is a preview version. While it does, the site says the same words on four pages, and *Preview* beside the name on every page.
const quoted = readNow('README.md').split('\n## ')[0].split('\n').filter((line) => line.startsWith('> ')).map((line) => line.slice(2)).join(' ');
const notice = quoted.replaceAll('**', '');
const chineseNotice = notice && JSON.parse(readNow(`${texts}/notice.zh.json`))[notice];
if (notice && !chineseNotice) fail(`${texts}/notice.zh.json has no Chinese for the quotation at the top of README.md. Its key is:\n${notice}`);
const warned = (text, words) => (words ? text.replace(/^---\n[\s\S]*?\n---\n\n/, (head) => `${head}> ${words}\n\n`) : text);

/** Who tries HotHR gets the version that the page describes. The README has the command without a version, for whoever looks at the repository. */
const tagged = (path, { text, from }) => {
  if (path !== '(start)/try.md') return { text, from };
  const clone = `git clone ${github.slice(0, -1)}.git\n`;
  if (!text.includes(clone)) fail(`${from} no longer has the line "${clone.trim()}"`);
  return { text: released ? text.replace(clone, clone.replace('clone ', `clone --branch ${tag} `)) : text, from };
};
/** The Chinese texts that belong to a page. */
const used = new Set();
/** A page of the site: its English text, and the file in content/ with its Chinese one. */
const pair = (path, english, beside, noticed = false) => {
  used.add(beside);
  const from = `${texts}/${beside}`;
  publish(
    path,
    tagged(path, { ...english, text: warned(english.text, noticed && quoted) }),
    tagged(path, { text: warned(read(from), noticed && chineseNotice), from }),
  );
};

// ── Sections of the README ──────────────────────────────────────────────────
const readme = read('README.md');
const section = (heading) => {
  const { start, end } = sectionOf(readme, heading) ?? fail(`README.md has no section "${heading}"`);
  return relink(readme.slice(start, end), 'README.md').trim();
};
/**
 * The Chinese page names the English it was compared with: `english:` in its front matter, a hash of the words of the section, however the lines are broken.
 * So a change of the README stops the build until somebody has compared the two, also when a pull request changes another line of the Chinese page.
 */
const compared = (body, path) => {
  const now = createHash('sha256').update(body.replace(/\s+/g, ' ')).digest('hex').slice(0, 12);
  const [, head] = front(read(path), path);
  if (/^english: '(\w+)'$/m.exec(head)?.[1] !== now)
    fail(`${path} was not compared with the README as it stands. Read the two side by side, correct the Chinese, then write in its front matter:\nenglish: '${now}'`);
};
const page = (area, name, title, description, body, noticed) => {
  compared(body, `${texts}/readme/${name}.zh.md`);
  pair(`(${area})/${name}.md`, { text: `---\ntitle: ${title}\ndescription: ${description}\n---\n\n${body}\n`, from: 'README.md' }, `readme/${name}.zh.md`, noticed);
};

page('start', 'what', 'What HotHR Does', 'What it does today, who can do what, and what is not here yet.', `${section('What it does today')}\n\n## Not Here Yet\n\n${section('Not here yet')}`, true);
page('start', 'try', 'Try It on Your Computer', 'Start HotHR on your own computer, and look around.', section('Run it'));
page('make', 'change', 'Change HotHR', 'How to check a change, and where the rules are.', section('Check a change'));

// ── Pages of the site itself ────────────────────────────────────────────────
const own = (path) => ({ text: read(`${texts}/${path}`), from: `${texts}/${path}` });
// Whoever installs or updates gets the version that the page describes.
for (const [file, command] of [['run/install', `git clone --branch ${tag} `], ['run/update', `git checkout ${tag}\n`], ['make/update-changed', `git merge ${tag}\n`]])
  for (const path of [`${texts}/${file}.md`, `${texts}/${file}.zh.md`]) {
    const text = read(path);
    const other = text.match(/\bv\d+\.\d+\.\d+/g)?.find((named) => named !== tag);
    if (other || !text.includes(command) || !text.includes(` ${version}`)) fail(`${path} does not name the version ${version}${other ? `, but ${other}` : ''}. It needs "${command.trim()}", and ${version} in the sentences`);
  }
pair('(start)/index.md', own('index.md'), 'index.zh.md', true);
/** The pages of a folder of content/ in the order of the menu. A page that is new here is not in the released version yet. Those in `short` have an address without the folder. */
const menu = (folder, names, short = []) => {
  const place = (name) => (short.includes(name) ? name : `${folder}/${name}`);
  const files = list(`${texts}/${folder}`).filter((name) => name.endsWith('.md') && !name.endsWith('.zh.md'));
  for (const file of files) {
    if (!names.includes(file.replace(/\.md$/, ''))) fail(`${texts}/${folder}/${file} is not in the menu`);
    const name = file.replace(/\.md$/, '');
    pair(`(${folder})/${place(name)}.md`, own(`${folder}/${file}`), `${folder}/${chineseOf(file)}`, name === 'install');
  }
  return names.filter((name) => files.includes(`${name}.md`)).map(place);
};

// The areas of the documentation. Each is a tab, and the menu at the left shows the pages of one area only. The name in brackets is not in the address.
// An area without a page is not shown.
const areas = Object.entries({
  start: [['Start', 'What it does, and trying it'], ['入门', '它能做什么，以及怎样试用'], ['index', 'what', 'try']],
  manual: [['User Manual', 'For everyone who works in HotHR'], ['用户手册', '给每一位使用 HotHR 的人'], groups.map((group) => group.chapter)],
  run: [['Install and Run', 'For the administrator of the server'], ['安装和运行', '给管理服务器的人'], menu('run', ['install', 'people', 'address', 'mail', 'backup', 'update', 'trouble'], ['install'])],
  make: [['Make It Yours', 'Changing HotHR'], ['二次开发', '修改 HotHR'], [...menu('make', ['first-change', 'update-changed', 'api']), 'change']],
}).filter(([, [, , pages]]) => pages.length > 0);
for (const [area, [[title, description], [chineseTitle, chineseDescription], pages]] of areas)
  meta(`(${area})`, { title, description, root: true, pages }, { title: chineseTitle, description: chineseDescription });
meta('.', { title: 'Docs', pages: areas.map(([area]) => `(${area})`) }, { title: '文档' });

// ── Nothing is lost ─────────────────────────────────────────────────────────
for (const folder of ['', 'readme', 'run', 'make'])
  for (const file of list(join(texts, folder)).filter((name) => name.endsWith('.zh.md')))
    if (!used.has(join(folder, file))) fail(`${join(texts, folder, file)} has no English page`);
// A link between the pages. scripts/check-links.mjs looks at the headings too, in the built site, where the file of the text is no longer known.
for (const { text, from, docs } of written)
  for (const [, href] of text.matchAll(/\]\((\/[^)#\s]*)/g)) {
    if (!href.startsWith(docs)) fail(`${from}: ${href} does not begin with ${docs}`);
    if (!addresses.has(href.replace('/zh-Hans', ''))) fail(`${from}: ${href} leads to no page`);
  }

// ── The pictures ────────────────────────────────────────────────────────────
rmSync(join(site, 'public/images'), { recursive: true, force: true });
cpSync(join(repo, 'docs/images'), join(site, 'public/images'), { recursive: true });

// ── The roadmap ─────────────────────────────────────────────────────────────
// The first table names the parts. The ones after it are about releases.
const [header, , ...rows] = (/(?:^\|.*\n)+/m.exec(readNow('docs/ROADMAP.md'))?.[0] ?? '').split('\n').filter(Boolean).map((line) => line.split('|').slice(1, -1).map((cell) => cell.trim()));
if (header?.join() !== ',What,State') fail('docs/ROADMAP.md: expected a first table with the columns What and State');
const parts = rows.map(([, what, now]) => ({
  name: /^\*\*(.+?)\*\*/.exec(what)?.[1] ?? fail(`docs/ROADMAP.md: "${what}" does not begin with the name of the part in bold`),
  state: now.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1'),
}));

write('version.json', JSON.stringify({ version, state }));
write('home.json', JSON.stringify({ notice, chineseNotice, parts, pages: [...addresses].sort() }, null, 2));

console.log(`collect: the documentation of ${released ? tag : 'this working tree'}: ${addresses.size} pages in two languages, ${[...chapters.values()].flat().length} of them of the manual`);
