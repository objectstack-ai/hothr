import Link from 'next/link';
import { HomeLayout } from 'fumadocs-ui/layouts/home';
import { LanguageSelect } from 'fumadocs-ui/layouts/shared/slots/language-select';
import { Languages } from 'lucide-react';
import type { HomeText } from '@/lib/home/en';
import { sizeOf } from '@/lib/image';
import { baseOptions } from '@/lib/layout';
import { site } from '@/lib/site';

const more = 'font-medium text-hot underline-offset-4 hover:underline';

function Section({ title, children, id }: { title: string; children: React.ReactNode; id?: string }) {
  return (
    <section id={id} className="scroll-mt-20 border-t py-16 md:py-24">
      <h2 className="display mb-10 max-w-3xl text-3xl md:text-4xl">{title}</h2>
      {children}
    </section>
  );
}

/** The home page. Every language has this layout and its own texts and pictures: `lib/home`, `docs/images`. */
export function Home({ text }: { text: HomeText }) {
  const { url, docs, other, trip, ask, change, rules, end, parts, yours, footer } = text;
  const Screen = ({ name, alt }: { name: string; alt: string }) => (
    <img className="screen" src={`/images/${text.images}${name}`} alt={alt} {...sizeOf(text.images + name)} loading="lazy" />
  );
  return (
    <HomeLayout
      {...baseOptions}
      // On a phone the button for the language would be in the closed menu only, so it stands beside the search too.
      nav={{ ...baseOptions.nav, url, children: <div className="flex flex-1 justify-end sm:hidden"><LanguageSelect className="p-2"><Languages className="size-4.5" /></LanguageSelect></div> }}
      links={[
        { text: text.nav.docs, url: docs },
        { text: text.nav.roadmap, url: `${url}#roadmap` },
      ]}
    >
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 text-[17px] leading-relaxed">
        <header className="grid items-center gap-12 pt-16 pb-16 md:pt-24 md:pb-24 lg:grid-cols-[7fr_5fr]">
          <div className="min-w-0">
            <h1 className="display max-w-4xl text-[min(2.25rem,9.5vw)] sm:text-[2.6rem] md:text-6xl">{text.title}</h1>
            <p className="mt-7 max-w-2xl text-lg text-fd-muted-foreground md:text-xl">{text.intro}</p>
            {text.notice && <p className="mt-6 max-w-2xl border-l-2 border-hot pl-4 text-fd-muted-foreground">{text.notice}</p>}
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href={`${docs}/try`} className="rounded-md bg-fd-foreground px-5 py-3 font-semibold text-fd-background hover:opacity-90">
                {text.run}
              </Link>
              <Link href={`${docs}/make/first-change`} className="rounded-md border px-5 py-3 font-semibold hover:bg-fd-accent">
                {text.manual}
              </Link>
            </div>
          </div>
          <div className="min-w-0 rounded-xl border bg-fd-card p-6">
            <p className="text-sm text-fd-muted-foreground">{ask.you}</p>
            <p className="mt-2 text-xl font-semibold leading-snug">{ask.quote}</p>
            <p className="mt-7 border-t pt-5 text-sm text-fd-muted-foreground">{ask.agent}</p>
            <pre className="mt-3 overflow-x-auto text-[11px] leading-relaxed sm:text-[13px]"><code>{change.code}</code></pre>
          </div>
        </header>
        <Section title={change.title}>
          <p className="-mt-4 mb-12 max-w-2xl text-fd-muted-foreground">{change.text}</p>
          <ol className="grid gap-x-12 gap-y-12 md:grid-cols-2">
            {change.steps.map(([name, what], i) => (
              <li key={name} className={`min-w-0 border-t pt-5 ${i === 2 ? 'md:col-span-2' : ''}`}>
                <h3 className="font-semibold"><span className="mr-3 tabular-nums text-hot">{i + 1}</span>{name}</h3>
                <p className="mt-2 max-w-2xl text-fd-muted-foreground">{what}</p>
                {i === 1 && <pre className="mt-5 whitespace-pre-wrap rounded-lg border border-red-500/40 bg-red-500/5 p-5 text-sm leading-relaxed"><code>{change.refused}</code></pre>}
                {i === 2 && <div className="mt-6"><Screen name="rule-on-screen.png" alt={change.screen} /></div>}
              </li>
            ))}
          </ol>
          <p className="mt-10 max-w-2xl text-fd-muted-foreground">{change.limit}</p>
          <p className="mt-4"><Link href={`${docs}/make/first-change`} className={more}>{change.how}</Link></p>
        </Section>

        <Section title={rules.title}>
          <p className="-mt-4 mb-10 max-w-2xl text-fd-muted-foreground">{rules.text}</p>
          <dl className="grid gap-10 md:grid-cols-3">
            {rules.list.map(([name, what]) => (
              <div key={name} className="border-t pt-5">
                <dt className="font-semibold">{name}</dt>
                <dd className="mt-2 text-fd-muted-foreground">{what}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-8"><Link href={`${docs}/expense/recording#${rules.anchor}`} className={more}>{rules.all}</Link></p>
        </Section>

        <Section title={trip.title}>
          <p className="-mt-4 mb-10 max-w-2xl text-fd-muted-foreground">{trip.text}</p>
          <div className="pb-14">
            <div className="max-md:hidden">
              <Screen name="report-paid.png" alt={text.hero} />
            </div>
            {/* A page this wide cannot be read on a phone. A phone shows the phone. */}
            <div className="mx-auto max-w-[320px] md:hidden">
              <Screen name="phone-report.png" alt={text.phoneHero} />
            </div>
          </div>
          <div className="grid items-start gap-12 md:grid-cols-[2fr_3fr]">
            <div>
              <ol>
                {trip.steps.map(([name, what], i) => (
                  <li key={name} className="grid grid-cols-[2.5rem_1fr] border-t py-5">
                    <span className="font-semibold tabular-nums text-hot">{i + 1}</span>
                    <p className="text-fd-muted-foreground">
                      <strong className="font-semibold text-fd-foreground">{name}</strong>{trip.space}{what}
                    </p>
                  </li>
                ))}
              </ol>
              <p className="border-t pt-5">{trip.money}</p>
              <p className="mt-4"><Link href={`${docs}/expense/travel-request`} className={more}>{trip.all}</Link></p>
            </div>
            <div className="space-y-10">
              <figure>
                <Screen name="request-approved.png" alt={trip.approved} />
                <figcaption className="mt-4 text-fd-muted-foreground">{trip.approvedCaption}</figcaption>
              </figure>
              <figure>
                <Screen name="inbox.png" alt={trip.inbox} />
                <figcaption className="mt-4 text-fd-muted-foreground">{trip.inboxCaption}</figcaption>
              </figure>
            </div>
          </div>
          <div className="mt-16 grid items-start gap-12 md:grid-cols-[2fr_3fr]">
            <table className="w-full tabular-nums">
              <caption className="pb-4 text-left font-semibold">{trip.bill}</caption>
              <thead className="text-left text-base text-fd-muted-foreground">
                <tr>
                  {trip.head.map((name, i) => <th key={name} scope="col" className={`py-2 font-normal ${i === 2 ? 'text-right' : 'pr-4'}`}>{name}</th>)}
                </tr>
              </thead>
              <tbody>
                {trip.rows.map(([name, by, amount]) => (
                  <tr key={name} className="border-t">
                    <td className="py-3 pr-4">{name}</td>
                    <td className="py-3 pr-4 text-fd-muted-foreground">{by}</td>
                    <td className="py-3 text-right">{amount}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                {trip.sums.map(([name, amount]) => (
                  <tr key={name} className="border-t font-semibold">
                    <th scope="row" colSpan={2} className="py-3 pr-4 text-left">{name}</th>
                    <td className="py-3 text-right">{amount}</td>
                  </tr>
                ))}
              </tfoot>
            </table>
            <Screen name="report-expenses.png" alt={trip.expenses} />
          </div>
        </Section>

        <Section id="roadmap" title={parts.title}>
          <ul>
            {parts.list.map(({ name, what, state, page }) => (
              <li key={name} className="grid gap-x-8 gap-y-1 border-t py-5 md:grid-cols-[14rem_1fr_9rem]">
                {page ? <Link href={docs + page} className="font-semibold text-hot underline-offset-4 hover:underline">{name}</Link> : <span className="font-semibold">{name}</span>}
                <span className="text-fd-muted-foreground">{what}</span>
                <span className="block font-medium first-letter:uppercase md:text-right">{state}</span>
              </li>
            ))}
          </ul>
          <p className="border-t pt-6 text-fd-muted-foreground">
            {parts.leftOut} <a className={more} href={`${site.github}/blob/main/docs/ROADMAP.md`}>{parts.full}</a>
          </p>
        </Section>

        <Section title={yours.title}>
          <div className="grid gap-10 md:grid-cols-3">
            {yours.parts.map(([name, what, how, href]) => (
              <div key={name}>
                <h3 className="font-semibold">{name}</h3>
                <p className="mt-2 mb-3 text-fd-muted-foreground">{what}</p>
                <Link href={href} className={more}>{how}</Link>
              </div>
            ))}
          </div>
        </Section>

        <section className="border-t py-16 md:py-24">
          <h2 className="display max-w-3xl text-[min(1.875rem,7vw)] md:text-5xl">{end.title}</h2>
          <p className="mt-5 text-fd-muted-foreground">{end.text}</p>
          <Link href={`${docs}/try`} className="mt-8 inline-block rounded-md bg-fd-foreground px-5 py-3 font-semibold text-fd-background hover:opacity-90">{text.run}</Link>
        </section>
      </main>
      <footer className="border-t">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap gap-x-6 gap-y-2 px-5 py-8 text-sm text-fd-muted-foreground">
          <span>{footer.licence}</span>
          <Link href={docs}>{text.nav.docs}</Link>
          <a href={site.github}>GitHub</a>
          <a href={`${site.github}/issues`}>{footer.tell}</a>
          {/* A search engine follows a link, and no button. */}
          <Link href={other.url} hrefLang={other.lang} lang={other.lang}>{other.name}</Link>
          <a href="https://objectstack.ai" className="md:ml-auto">{footer.platform}</a>
        </div>
      </footer>
    </HomeLayout>
  );
}
