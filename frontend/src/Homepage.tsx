/**
 * Coach Ty Leads — marketing homepage at `/`.
 *
 * 2026-12-10: one offer, one ask. Ty wants the site to feel as plainly
 * trustworthy as Sandbar's and to sell one thing; packaging happens on the
 * call. So every button on the page books the free 20-minute call, and the
 * HighLevel calendar sits on the page itself (#book) — no second page, no
 * Growth Score detour, no webhook between a booking and HighLevel.
 *
 *   cover (kept) → Jay Miller + Sandbar's real site → how it works → the one
 *   offer and its price → a short line from Ty → FAQ → the calendar.
 *
 * Patterns taken from the top-converting service pages studied that day:
 * one primary action repeated, proof beside the ask, the founder's face,
 * the price in public, a short form (the calendar's), and nothing else to
 * click. Below the cover there are still no cards, icon grids or checkmarks.
 *
 * Honesty rules hold: the only result shown is Sandbar's, counted in its own
 * HighLevel account; the Jay Miller line is his public Google review, quoted
 * exactly, with no star rating or review count; the quote demo shows SAMPLE
 * prices for a made-up company and never Sandbar's.
 */

import { FOUNDER } from './lib/lola';

import AnswerBlock from './AnswerBlock';
import { HOME_QA } from './lib/pageMeta';
import { PLAN, PLAN_GROWTH, GUARANTEE } from './lib/pricing';
import { FROM_MONTHLY, TERM_LINE, WHAT_YOU_GET } from './lib/instantPrice';
import { BookingCalendar } from './Book';
import { track } from './analytics';
import Vsl from './Vsl';
import QuoteMachine from './QuoteMachine';
import StatCounter from './StatCounter';
import { usePageMeta } from './lib/seo';
import { useReveal } from './lib/useReveal';

/** Sandbar's real result, re-counted 2026-12-11: 20 won jobs since Sep 29,
 *  $15,109 in all ($8,602 paid in HighLevel + $6,507 Ty confirmed as paid
 *  outside it, now marked won in its pipeline). Re-count before changing. */
const SANDBAR_RESULT = { jobs: 20, booked: 15109, window: 'since Sep 29' };

/** The cover's gold button, used for every primary ask on the page. */
const GOLD_CTA =
  'group inline-flex min-h-[56px] items-center justify-center gap-2 rounded-lg ' +
  'bg-gradient-to-r from-gold via-gold-bright to-gold bg-[length:200%_100%] bg-left ' +
  'text-[14px] font-bold uppercase tracking-[0.04em] text-on-gold ' +
  'shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_6px_20px_rgba(212,175,55,0.28)] ' +
  'transition-all duration-200 hover:bg-right ' +
  'hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_10px_30px_rgba(212,175,55,0.44)] ' +
  'active:scale-[0.99]';

function cta(location: string, name: string) {
  return () => {
    try { track('home_cta_click', { location, cta: name }); } catch { /* noop */ }
  };
}

/** One width, one rhythm for everything under the cover. */
const COL = 'mx-auto w-full max-w-[760px]';
const H2 = 'font-display text-[30px] font-bold leading-[1.1] tracking-[-0.02em] text-ink sm:text-[40px]';
const LINK = 'font-semibold text-gold underline decoration-gold/35 underline-offset-[6px] transition hover:decoration-gold';

export default function Homepage() {
  usePageMeta('/');
  useReveal();

  return (
    <main className="flex flex-1 flex-col">
      <Hero />
      {/* Renders nothing until VITE_VSL_URL is set. */}
      <Vsl />
      <ProofSection />
      {/* Dec 13: how it works now comes before the long offer list, so a
          phone reader knows what booking leads to before the price. */}
      <HowItWorks />
      <OfferSection />
      <FromTy />
      <div className={`${COL} mt-20 sm:mt-28`}>
        <AnswerBlock items={HOME_QA} heading="Straight answers" collapsible />
      </div>
      <BookSection />
    </main>
  );
}

/* ── COVER ── the look Ty kept on Dec 9; on Dec 10 its two asks became one. */
function Hero() {
  return (
    // Full-bleed dark band: the one place on the page that looks like a weapon,
    // not a brochure. Everything below returns to the warm light page.
    <section className="relative left-1/2 right-1/2 -mx-[50vw] -mt-8 w-screen overflow-hidden qm-night pb-10 pt-10 sm:-mt-12 sm:pb-14 sm:pt-16">
      {/* grid texture + gold glow, decorative */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:linear-gradient(#fff_1px,transparent_1px),linear-gradient(90deg,#fff_1px,transparent_1px)] [background-size:44px_44px]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-40 -top-40 h-[620px] w-[620px] rounded-full bg-[radial-gradient(circle,rgba(244,212,124,0.18)_0%,transparent_65%)] blur-2xl"
      />

      <div className="relative mx-auto max-w-[1120px] px-4 sm:px-6">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-14">
          {/* LEFT — the statement */}
          <div className="animate-slide-up">
            <div className="flex items-center gap-3">
              <img
                src="/images/ty-lola-avatar.jpg"
                alt="Coach Ty Alexander Traufield"
                width={96}
                height={96}
                loading="eager"
                className="h-11 w-11 shrink-0 rounded-full border border-[#F4D47C]/50 object-cover"
              />
              <span className="min-w-0">
                <span className="block text-[13.5px] font-semibold leading-tight text-[#FFFFFF]">
                  {FOUNDER.knownAs} · I build it and run it myself
                </span>
                <span className="block text-[11px] uppercase tracking-[0.12em] text-[#F4D47C]">
                  Coach Ty Leads · Tampa Bay contractors
                </span>
              </span>
            </div>

            <h1 className="mt-5 text-balance font-display text-[36px] font-bold leading-[1.0] tracking-[-0.035em] text-[#FFFFFF] sm:text-[56px] lg:text-[64px]">
              Price the job before they call{' '}
              <span className="text-[#F4D47C]">your competitor.</span>
            </h1>

            <p className="mt-5 max-w-[540px] text-[16.5px] leading-[1.55] text-[#C9CED8] sm:text-[18.5px]">
              I build your instant-quote website, run your Google profile and text every lead back in seconds.{' '}
              <span className="font-semibold text-[#FFFFFF]">You show up and do the work.</span>
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
              <a
                id="hero-cta"
                href="#book"
                onClick={cta('hero', 'book')}
                className={`${GOLD_CTA} w-full whitespace-nowrap px-7 py-3 sm:w-auto`}
              >
                Book my free 20-minute call
                <span aria-hidden className="transition-transform group-hover:translate-x-0.5">→</span>
              </a>
              <a
                href={`sms:${FOUNDER.phone}?&body=${encodeURIComponent('Hi Ty, quick question about Coach Ty Leads.')}`}
                onClick={cta('hero', 'text')}
                className="text-center text-[14.5px] font-semibold text-[#F4D47C] underline decoration-[#F4D47C]/35 underline-offset-[6px] hover:decoration-[#F4D47C]"
              >
                or text me at <span className="whitespace-nowrap">{FOUNDER.phoneDisplay}</span>
              </a>
            </div>

            <p className="mt-4 text-[14px] text-[#AEB5C2]">
              <span className="font-semibold text-[#FFFFFF]">From {FROM_MONTHLY}{PLAN.period}</span>
              {' '}plus setup from {PLAN_GROWTH.oneTime.amount}. {TERM_LINE}
            </p>
          </div>

          {/* RIGHT — try it */}
          <div className="animate-slide-up">
            <QuoteMachine />
          </div>
        </div>

        {/* SCOREBOARD — the real result, counted in Sandbar's own CRM. */}
        <a
          href="#sandbar-results"
          className="mt-12 grid grid-cols-3 overflow-hidden rounded-2xl border border-[#2A2F3A] qm-panel text-center transition hover:border-[#F4D47C]/50"
        >
          <div className="col-span-3 border-b border-[#232834] px-4 py-2.5 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#8B93A3] sm:text-[11px]">
            Sandbar Soft Wash · counted in their CRM · {SANDBAR_RESULT.window}
          </div>
          <div className="px-2 py-5 sm:py-7">
            <p className="font-display text-[34px] font-bold leading-none tracking-[-0.03em] text-[#FFFFFF] sm:text-[52px]">
              <StatCounter value={SANDBAR_RESULT.jobs} />
            </p>
            <p className="mt-2 text-[11px] uppercase tracking-[0.1em] text-[#AEB5C2] sm:text-[12px]">paid jobs</p>
          </div>
          <div className="border-x border-[#232834] px-2 py-5 sm:py-7">
            <p className="font-display text-[34px] font-bold leading-none tracking-[-0.03em] text-[#F4D47C] sm:text-[52px]">
              <StatCounter value={SANDBAR_RESULT.booked} prefix="$" />
            </p>
            <p className="mt-2 text-[11px] uppercase tracking-[0.1em] text-[#AEB5C2] sm:text-[12px]">in paid work</p>
          </div>
          <div className="px-2 py-5 sm:py-7">
            <p className="font-display text-[34px] font-bold leading-none tracking-[-0.03em] text-[#FFFFFF] sm:text-[52px]">
              <StatCounter value={10} />
            </p>
            <p className="mt-2 text-[11px] uppercase tracking-[0.1em] text-[#AEB5C2] sm:text-[12px]">weeks</p>
          </div>
        </a>
      </div>
    </section>
  );
}

/* ── PROOF ────────────────────────────────────────────────────────────────
   A customer's own words beside the real site that booked the jobs. */
function ProofSection() {
  return (
    <section id="sandbar-results" className="mx-auto mt-16 w-full max-w-[960px] scroll-mt-24 sm:mt-28">
      <div className="grid grid-cols-1 items-center gap-12 md:grid-cols-[1.25fr_0.75fr] md:gap-16">
        <div>
          <blockquote>
            <p className="font-display text-[26px] font-semibold leading-[1.3] tracking-[-0.015em] text-ink sm:text-[34px]">
              “The price was very reasonable, and his new online quoting system makes Sandbar Soft Wash
              stand out among its competitors.”
            </p>
            <footer className="mt-5 text-[14px] text-ink-3">
              Jay Miller, Sandbar Soft Wash customer, in a public Google review
            </footer>
          </blockquote>
          <p className="mt-8 max-w-[520px] text-[17px] leading-[1.65] text-ink-2">
            Sandbar is a soft-wash business in Holiday, FL, and the first one I built this for. Customers price the job on the site,
            pick a day and prepay. That's the system behind the numbers above.
          </p>
          <a href="/case-studies/sandbar" onClick={cta('proof', 'case_study')} className={`${LINK} mt-6 inline-block text-[15px]`}>
            How Sandbar's site works
          </a>
        </div>

        <figure className="mx-auto w-full max-w-[260px] md:max-w-[300px]">
          <div className="overflow-hidden rounded-[30px] border-[6px] border-[#16171B] bg-[#16171B] shadow-[0_24px_50px_-24px_rgba(20,20,30,0.4)]">
            <img
              src="/images/sandbar-live-site.webp"
              alt="Sandbar Soft Wash's live website on a phone: enter your property address, see your instant price"
              width={488}
              height={820}
              loading="lazy"
              className="block aspect-[488/640] w-full rounded-[24px] object-cover object-top"
            />
          </div>
          <figcaption className="mt-3 text-center text-[13px] text-ink-3">Sandbar's live site</figcaption>
        </figure>
      </div>
    </section>
  );
}

/* ── THE OFFER ── one offer, the same system Sandbar runs. ────────────── */
// The what-you-get list is shared with /price (lib/instantPrice WHAT_YOU_GET).

function OfferSection() {
  return (
    <section id="offer" className={`${COL} mt-16 scroll-mt-24 sm:mt-28`}>
      <h2 className={H2}>One offer: the same system Sandbar runs.</h2>
      <p className="mt-4 text-[17px] leading-[1.65] text-ink-2">
        I build it for your business, then I run it every month. You get a direct line to me.
      </p>
      <div className="mt-8 overflow-hidden rounded-2xl border border-ink/10 bg-[#FFFFFF] shadow-lift">
        <div className="px-5 py-2 sm:px-8 sm:py-4">
          {WHAT_YOU_GET.map((g) => (
            <div key={g.group} className="py-2.5 sm:py-3">
              <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-ink-3">{g.group}</p>
              <ul>
                {g.rows.map((r) => (
                  <li key={r.item} className="flex items-start gap-3.5 border-t border-ink/8 py-2.5 first:border-t-0 sm:py-3">
                    <span
                      aria-hidden
                      className="mt-[3px] flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-gold/15 text-[12px] font-bold text-gold"
                    >
                      ✓
                    </span>
                    <span>
                      <span className="block text-[16.5px] font-semibold leading-[1.45] text-ink">{r.item}</span>
                      {/* Detail lines hide on phones to cut the scroll by about a
                          third; the item names carry the offer on their own. */}
                      <span className="mt-0.5 hidden text-[15px] leading-[1.55] text-ink-2 sm:block">{r.detail}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="border-t border-ink/10 bg-ink/[0.025] px-5 py-7 sm:flex sm:items-end sm:justify-between sm:gap-8 sm:px-8">
          <div>
            <p className="font-display text-[38px] font-bold leading-none tracking-[-0.02em] text-ink sm:text-[46px]">
              <span className="text-[0.45em] font-semibold text-ink-3">from </span>
              {FROM_MONTHLY}
              <span className="text-[0.55em] font-semibold text-ink-3">{PLAN.period}</span>
            </p>
            <p className="mt-3 text-[15px] leading-[1.6] text-ink-2">
              Plus a one-time setup from {PLAN_GROWTH.oneTime.amount}. {TERM_LINE}
            </p>
            <p className="mt-2 text-[15px] leading-[1.6] text-ink-2">{GUARANTEE.short}</p>
          </div>
          <a
            href="#book"
            onClick={cta('offer', 'book')}
            className={`${GOLD_CTA} mt-6 w-full shrink-0 whitespace-nowrap px-7 py-3 sm:mt-0 sm:w-auto`}
          >
            Book my free call
            <span aria-hidden className="transition-transform group-hover:translate-x-0.5">→</span>
          </a>
        </div>
      </div>
    </section>
  );
}

/* ── HOW IT WORKS ── three lines, starting with the call. ─────────────── */
const STEPS: ReadonlyArray<{ title: string; body: string }> = [
  { title: 'Book a 20-minute call.', body: 'We look at your site and your Google profile together.' },
  { title: 'We agree what gets built.', body: 'In writing, before you pay for anything.' },
  { title: 'I build it, then run it.', body: 'Your site, your instant price and your follow-up, kept working every month.' },
];

function HowItWorks() {
  return (
    <section id="how-it-works" className={`${COL} mt-16 scroll-mt-24 sm:mt-28`}>
      <h2 className={H2}>How it works</h2>
      <ol className="mt-8">
        {STEPS.map((s, i) => (
          <li key={s.title} className="flex gap-5 border-t border-ink/12 py-6 sm:gap-8">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-gold/40 font-display text-[15px] font-bold text-gold">{i + 1}</span>
            <p className="text-[17px] leading-[1.6] text-ink-2">
              <span className="font-semibold text-ink">{s.title}</span> {s.body}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}

/* ── FROM TY ── the bio, two sentences and a face. ────────────────────── */
function FromTy() {
  return (
    <section id="founder" className={`${COL} mt-16 scroll-mt-24 border-t border-ink/12 pt-10 sm:mt-20`}>
      <div className="flex items-start gap-5">
        <img
          src="/images/ty-coaching-gym.jpg"
          alt="Ty Alexander Traufield, Coach Ty"
          loading="lazy"
          width={360}
          height={450}
          className="h-16 w-16 shrink-0 rounded-full object-cover object-top"
        />
        <p className="text-[17px] leading-[1.65] text-ink-2">
          I'm Ty. I built this for Sandbar first, and now I build it for contractors around
          Tampa Bay. I answer my own phone and do the work myself.
        </p>
      </div>
    </section>
  );
}

/* ── BOOK ── the one ask, answered on this page. The calendar is Ty's
   HighLevel "20-Min Discovery Call", so a booking lands in HighLevel with
   no webhook in between. */
function BookSection() {
  return (
    <section
      id="book"
      className="relative left-1/2 right-1/2 mt-20 -mx-[50vw] w-screen scroll-mt-14 qm-night py-16 sm:mt-28 sm:py-24"
    >
      <div className="mx-auto max-w-[760px] px-4 sm:px-6">
        <img
          src="/images/ty-coaching-gym.jpg"
          alt="Coach Ty, who takes the call himself"
          loading="lazy"
          width={360}
          height={450}
          className="mx-auto mb-6 h-[72px] w-[72px] rounded-full object-cover object-top ring-2 ring-[#F4D47C]/60 ring-offset-4 ring-offset-[#0B0D12]"
        />
        <h2 className="text-center font-display text-[32px] font-bold leading-[1.08] tracking-[-0.025em] text-[#FFFFFF] sm:text-[48px]">
          Book your free 20-minute call.
        </h2>
        <p className="mx-auto mt-5 max-w-[520px] text-center text-[17px] leading-[1.6] text-[#C9CED8]">
          You talk to me, not a salesperson. You leave knowing the next two things to fix,
          whether you hire me or not.
        </p>
        <div className="mt-10">
          <BookingCalendar title="Book a free 20-minute call with Coach Ty" />
        </div>
        <p className="mt-6 text-center text-[14px] text-[#AEB5C2]">
          Rather text?{' '}
          <a
            href={`sms:${FOUNDER.phone}?&body=${encodeURIComponent("Hi Ty, I'd like to book a free call.")}`}
            className="font-semibold text-[#F4D47C] underline decoration-[#F4D47C]/35 underline-offset-4 hover:decoration-[#F4D47C]"
          >
            {FOUNDER.phoneDisplay}
          </a>
        </p>
      </div>
    </section>
  );
}
