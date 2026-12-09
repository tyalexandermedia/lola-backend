/**
 * Coach Ty Leads — marketing homepage at `/`.
 *
 * 2026-12-09, second pass on Ty's feedback: keep the cover (the dark hero,
 * the instant-quote demo and the Sandbar scoreboard) exactly as it was, and
 * make everything under it one quiet, smooth scroll. He sees a lot of sites
 * built the same way and wants to stay away from that look, so below the
 * hero there are no stacked cards, no icon grids, no checkmark lists, no
 * letterspaced eyebrow labels and no gradient panels: one column of type,
 * hairline rules, real photos and the one real result.
 *
 *   cover → Jay Miller's words + Sandbar's real site → how it works →
 *   the price → a short line from Ty → FAQ → one closing ask.
 *
 * Honesty rules still hold: the only result shown is Sandbar's, counted in
 * its own HighLevel account; the Jay Miller line is his public Google review,
 * quoted exactly, with no star rating or review count; the quote demo shows
 * SAMPLE prices for a made-up company and never Sandbar's.
 *
 * SSR-safe: static markup that renders with react-dom/server (prerender.mjs).
 * Pricing and links come from lib/pricing and lib/checkout, not this file.
 */

import { FOUNDER } from './lib/lola';

import AnswerBlock from './AnswerBlock';
import { HOME_QA } from './lib/pageMeta';
import { PLAN, PLAN_GROWTH, GUARANTEE } from './lib/pricing';
import { startHref } from './lib/checkout';
import { track } from './analytics';
import Vsl from './Vsl';
import QuoteMachine from './QuoteMachine';
import StatCounter from './StatCounter';
import { usePageMeta } from './lib/seo';
import { useReveal } from './lib/useReveal';

// Every "Start" on this page resolves through one rule (see lib/checkout).
const START = startHref();

/** Sandbar's real result, counted in its HighLevel account on 2026-11-18:
 *  6 won jobs tagged website-quote-form, created Sep 29 to Oct 27 2026,
 *  totalling $5,062. Re-count before changing. */
const SANDBAR_RESULT = { jobs: 6, booked: '$5,062', window: 'Sep 29 to Oct 27' };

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
      <HowItWorks />
      <OfferSection />
      <FromTy />
      <div className={`${COL} mt-24 sm:mt-32`}>
        <AnswerBlock items={HOME_QA} heading="Straight answers" kicker="Straight answers" collapsible />
      </div>
      <FinalCta />
    </main>
  );
}

/* ── COVER ── kept exactly as it is on the live site (Ty's call, Dec 9). ── */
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

            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <a
                href="/growth-score"
                onClick={() => { try { track('home_cta_click', { location: 'hero', cta: 'growth_score' }); } catch { /* noop */ } }}
                className={`${GOLD_CTA} w-full px-6 py-3 sm:w-auto`}
              >
                Run my free Growth Score
                <span aria-hidden className="transition-transform group-hover:translate-x-0.5">→</span>
              </a>
              <a
                href="/book"
                onClick={() => { try { track('home_cta_click', { location: 'hero', cta: 'book' }); } catch { /* noop */ } }}
                className="inline-flex min-h-[52px] items-center justify-center rounded-lg border border-[#F4D47C]/45 px-5 text-[14px] font-semibold text-[#F4D47C] transition-colors hover:bg-[#F4D47C]/10"
              >
                Book a free 20-minute call
              </a>
            </div>

            <p className="mt-4 text-[14px] text-[#AEB5C2]">
              <span className="font-semibold text-[#FFFFFF]">{PLAN.price}{PLAN.period}</span>
              {' '}· setup from {PLAN_GROWTH.oneTime.amount} · 90 days, then month-to-month ·{' '}
              <a
                href={`sms:${FOUNDER.phone}?&body=${encodeURIComponent('Hi Ty — quick question about Coach Ty Leads.')}`}
                className="underline decoration-[#AEB5C2]/40 underline-offset-4 hover:text-[#F4D47C]"
              >
                text Ty directly
              </a>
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
            Sandbar Soft Wash · counted in their CRM · Sep 29 to Oct 27
          </div>
          <div className="px-2 py-5 sm:py-7">
            <p className="font-display text-[34px] font-bold leading-none tracking-[-0.03em] text-[#FFFFFF] sm:text-[52px]">
              <StatCounter value={SANDBAR_RESULT.jobs} />
            </p>
            <p className="mt-2 text-[11px] uppercase tracking-[0.1em] text-[#AEB5C2] sm:text-[12px]">paid jobs</p>
          </div>
          <div className="border-x border-[#232834] px-2 py-5 sm:py-7">
            <p className="font-display text-[34px] font-bold leading-none tracking-[-0.03em] text-[#F4D47C] sm:text-[52px]">
              <StatCounter value={5062} prefix="$" />
            </p>
            <p className="mt-2 text-[11px] uppercase tracking-[0.1em] text-[#AEB5C2] sm:text-[12px]">in paid work</p>
          </div>
          <div className="px-2 py-5 sm:py-7">
            <p className="font-display text-[34px] font-bold leading-none tracking-[-0.03em] text-[#FFFFFF] sm:text-[52px]">
              <StatCounter value={28} />
            </p>
            <p className="mt-2 text-[11px] uppercase tracking-[0.1em] text-[#AEB5C2] sm:text-[12px]">days</p>
          </div>
        </a>
      </div>
    </section>
  );
}

/* ── PROOF ────────────────────────────────────────────────────────────────
   The cover already shows the numbers, so this is the human half: a
   customer's own words beside the real site that booked the jobs. */
function ProofSection() {
  return (
    <section id="sandbar-results" className="mx-auto mt-24 w-full max-w-[960px] scroll-mt-24 sm:mt-32">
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
            Sandbar is my dad's soft-wash business in Holiday, FL. Customers price the job on the site,
            pick a day and prepay. {SANDBAR_RESULT.jobs} paid jobs, {SANDBAR_RESULT.booked}, {SANDBAR_RESULT.window},
            counted in Sandbar's own CRM.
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

/* ── HOW IT WORKS ── three lines of type under one rule each. ─────────── */
const STEPS: ReadonlyArray<{ title: string; body: string }> = [
  { title: 'Get your free Growth Score.', body: 'One minute. See where your site, Google profile and follow-up leak calls.' },
  { title: 'Talk it through with me.', body: 'A free 20-minute call. We agree what gets built, in writing.' },
  { title: 'I build it, then run it.', body: 'Your site, your instant quote and your follow-up, kept working every month.' },
];

function HowItWorks() {
  return (
    <section className={`${COL} mt-24 sm:mt-32`}>
      <h2 className={H2}>How it works</h2>
      <ol className="mt-8">
        {STEPS.map((s, i) => (
          <li key={s.title} className="flex gap-5 border-t border-ink/12 py-6 sm:gap-8">
            <span className="w-6 shrink-0 font-display text-[19px] font-bold text-gold">{i + 1}</span>
            <p className="text-[17px] leading-[1.6] text-ink-2">
              <span className="font-semibold text-ink">{s.title}</span> {s.body}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}

/* ── THE PRICE ── said once, in plain type. ───────────────────────────── */
function OfferSection() {
  return (
    <section className={`${COL} mt-20 sm:mt-28`}>
      <h2 className={H2}>
        {PLAN.price}
        <span className="text-ink-3">{PLAN.period}</span>
      </h2>
      <p className="mt-4 text-[17px] leading-[1.65] text-ink-2">
        Plus a one-time setup from {PLAN_GROWTH.oneTime.amount}. 90 days, then month-to-month.
        It covers your website, your Google profile every month, review requests, missed-call
        text-back, lead follow-up by text and email, call tracking, and a direct line to me.
      </p>
      <p className="mt-4 text-[17px] leading-[1.65] text-ink">{GUARANTEE.short}</p>
      <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-7">
        <a href="/growth-score" onClick={cta('offer', 'growth_score')} className={`${GOLD_CTA} w-full px-7 py-3 sm:w-auto`}>
          Start with the free score
          <span aria-hidden className="transition-transform group-hover:translate-x-0.5">→</span>
        </a>
        <a href={START} onClick={cta('offer', 'pricing')} className={`${LINK} text-center text-[15px]`}>
          See full pricing
        </a>
      </div>
    </section>
  );
}

/* ── FROM TY ── the bio, cut to two sentences and a face. ─────────────── */
function FromTy() {
  return (
    <section id="founder" className={`${COL} mt-20 scroll-mt-24 border-t border-ink/12 pt-10 sm:mt-28`}>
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
          I'm Ty. I built this for my dad's business first, and now I build it for contractors around
          Tampa Bay. I answer my own phone and do the work myself.{' '}
          <a
            href={`sms:${FOUNDER.phone}?&body=${encodeURIComponent('Hi Ty, quick question about Coach Ty Leads.')}`}
            className={LINK}
          >
            Text me at {FOUNDER.phoneDisplay}
          </a>
        </p>
      </div>
    </section>
  );
}

/* ── CLOSE ── the cover's dark band again, so the page ends where it began. */
function FinalCta() {
  return (
    <section className="relative left-1/2 right-1/2 mt-24 -mx-[50vw] w-screen qm-night py-16 sm:mt-32 sm:py-24">
      <div className="mx-auto max-w-[760px] px-5 text-center sm:px-6">
        <h2 className="font-display text-[32px] font-bold leading-[1.08] tracking-[-0.025em] text-[#FFFFFF] sm:text-[48px]">
          Your next customer is searching right now.
        </h2>
        <p className="mx-auto mt-5 max-w-[480px] text-[17px] leading-[1.6] text-[#C9CED8]">
          See where you stand in about a minute. No card, no account.
        </p>
        <div className="mt-9 flex flex-col items-center justify-center gap-4 sm:flex-row sm:gap-7">
          <a href="/growth-score" onClick={cta('final', 'growth_score')} className={`${GOLD_CTA} px-8 py-3`}>
            Get my free Growth Score <span aria-hidden className="transition-transform group-hover:translate-x-0.5">→</span>
          </a>
          <a
            href="/book"
            onClick={cta('final', 'book')}
            className="text-[15px] font-semibold text-[#F4D47C] underline decoration-[#F4D47C]/35 underline-offset-[6px] hover:decoration-[#F4D47C]"
          >
            or book a free call
          </a>
        </div>
      </div>
    </section>
  );
}
