/**
 * Coach Ty Leads — marketing homepage at `/`.
 *
 * 2026-12-09 "less is more" pass. Ty's brief: the page felt like a lot and
 * read as AI-made; he wants a visitor to land and think "this is a good site"
 * before he sends Loom outreach to it. So the page now says each thing ONCE:
 *
 *   hero (try the instant quote) → Sandbar proof → how it works → Ty →
 *   the offer → FAQ → one closing ask.
 *
 * Cut in this pass, on purpose: the grid texture, the hero scoreboard (the
 * proof section says it once, right under the hero), the "what's going wrong"
 * search/chat mocks, the emoji feature cards, the long founder letter, the
 * free-step card that repeated the hero button, and boxed cards around every
 * list. Fewer borders, more air, one gold accent.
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
import { usePageMeta } from './lib/seo';
import { useReveal } from './lib/useReveal';

// Every "Start" on this page resolves through one rule (see lib/checkout).
const START = startHref();

/** Sandbar's real result, counted in its HighLevel account on 2026-11-18:
 *  6 won jobs tagged website-quote-form, created Sep 29 to Oct 27 2026,
 *  totalling $5,062. Re-count before changing. */
const SANDBAR_RESULT = { jobs: 6, booked: '$5,062', window: 'Sep 29 to Oct 27', days: 28 };

/** One gold button for every primary ask on the page. */
const GOLD_CTA =
  'group inline-flex min-h-[54px] items-center justify-center gap-2 rounded-full ' +
  'bg-gradient-to-r from-[#D9B24C] to-[#F4D47C] px-7 text-[15px] font-semibold text-[#17130A] ' +
  'shadow-[0_8px_24px_-10px_rgba(212,175,55,0.6)] ' +
  'transition-all duration-200 hover:brightness-105 hover:shadow-[0_12px_30px_-10px_rgba(212,175,55,0.75)] ' +
  'active:scale-[0.99]';

function cta(location: string, name: string) {
  return () => {
    try { track('home_cta_click', { location, cta: name }); } catch { /* noop */ }
  };
}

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
      <MeetTy />
      <OfferSection />
      <div className="mx-auto mt-20 w-full max-w-[1040px] sm:mt-28">
        <AnswerBlock items={HOME_QA} heading="Straight answers" kicker="Straight answers" collapsible />
      </div>
      <FinalCta />
    </main>
  );
}

/* ── HERO ─────────────────────────────────────────────────────────────────
   Dark band, one headline, one sentence, one button, and the live demo.
   On phones the demo comes right after the button, so a visitor is trying
   it inside the first screen and a half. */
function Hero() {
  return (
    <section className="relative left-1/2 right-1/2 -mx-[50vw] -mt-8 w-screen overflow-hidden qm-night pb-14 pt-10 sm:-mt-12 sm:pb-20 sm:pt-20">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-48 -top-48 h-[640px] w-[640px] rounded-full bg-[radial-gradient(circle,rgba(244,212,124,0.12)_0%,transparent_65%)] blur-2xl"
      />

      <div className="relative mx-auto max-w-[1120px] px-5 sm:px-6">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:gap-16">
          <div className="animate-slide-up">
            <p className="flex items-center gap-2.5 text-[13px] text-[#AEB5C2]">
              <img
                src="/images/ty-lola-avatar.jpg"
                alt="Coach Ty Alexander Traufield"
                width={96}
                height={96}
                loading="eager"
                className="h-8 w-8 shrink-0 rounded-full object-cover ring-1 ring-[#F4D47C]/40"
              />
              <span>
                <span className="font-semibold text-[#FFFFFF]">{FOUNDER.knownAs}</span> · websites for Tampa Bay contractors
              </span>
            </p>

            <h1 className="mt-6 text-balance font-display text-[38px] font-bold leading-[1.02] tracking-[-0.035em] text-[#FFFFFF] sm:text-[58px] lg:text-[66px]">
              Price the job before they call <span className="text-[#F4D47C]">your competitor.</span>
            </h1>

            <p className="mt-5 max-w-[500px] text-[17px] leading-[1.55] text-[#C9CED8] sm:text-[19px]">
              An instant-quote website that prices the job, texts the lead back and books the day.
              I build it and run it. You do the work.
            </p>

            <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
              <a href="/growth-score" onClick={cta('hero', 'growth_score')} className={`${GOLD_CTA} w-full sm:w-auto`}>
                Get my free Growth Score
                <span aria-hidden className="transition-transform group-hover:translate-x-0.5">→</span>
              </a>
              <a
                href="/book"
                onClick={cta('hero', 'book')}
                className="text-center text-[15px] font-semibold text-[#F4D47C] underline decoration-[#F4D47C]/35 underline-offset-[6px] transition hover:decoration-[#F4D47C]"
              >
                or book a free 20-minute call
              </a>
            </div>
          </div>

          <div className="animate-slide-up">
            <QuoteMachine />
          </div>
        </div>
      </div>
    </section>
  );
}

/* ── PROOF ────────────────────────────────────────────────────────────────
   Straight under the hero: the one real result, the real site that booked
   it, and a customer's own words. Said once, here, and nowhere else. */
function ProofSection() {
  return (
    <section id="sandbar-results" className="mx-auto mt-20 w-full max-w-[1040px] scroll-mt-24 sm:mt-28">
      <div className="grid grid-cols-1 items-center gap-12 md:grid-cols-[0.8fr_1.2fr] md:gap-16">
        <figure className="order-2 mx-auto w-full max-w-[280px] md:order-1 md:max-w-[320px]">
          <div className="overflow-hidden rounded-[32px] border-[7px] border-[#16171B] bg-[#16171B] shadow-[0_30px_60px_-24px_rgba(20,20,30,0.45)]">
            <img
              src="/images/sandbar-live-site.webp"
              alt="Sandbar Soft Wash's live website on a phone: enter your property address, see your instant price"
              width={488}
              height={820}
              loading="lazy"
              className="block aspect-[488/640] w-full rounded-[25px] object-cover object-top"
            />
          </div>
          <figcaption className="mt-4 text-center text-[13px] text-ink-3">
            Sandbar's live site: address in, price out.
          </figcaption>
        </figure>

        <div className="order-1 md:order-2">
          <p className="text-[13px] font-semibold uppercase tracking-[0.12em] text-gold">
            Sandbar Soft Wash · Holiday, FL
          </p>
          <h2 className="mt-4 font-display text-[34px] font-bold leading-[1.05] tracking-[-0.025em] text-ink sm:text-[48px]">
            {SANDBAR_RESULT.jobs} paid jobs. <span className="text-gold">{SANDBAR_RESULT.booked}</span>. {SANDBAR_RESULT.days} days.
          </h2>
          <p className="mt-5 max-w-[520px] text-[17px] leading-[1.6] text-ink-2">
            My dad's soft-wash business. Customers price the job on the site, pick a day and prepay.
            Counted in Sandbar's own CRM, {SANDBAR_RESULT.window}.
          </p>

          <blockquote className="mt-8 border-l-2 border-gold pl-5">
            <p className="font-display text-[20px] font-medium leading-[1.45] text-ink sm:text-[22px]">
              “The price was very reasonable, and his new online quoting system makes Sandbar Soft Wash
              stand out among its competitors.”
            </p>
            <footer className="mt-3 text-[13px] text-ink-3">Jay Miller, Sandbar customer · public Google review</footer>
          </blockquote>

          <a
            href="/case-studies/sandbar"
            onClick={cta('proof', 'case_study')}
            className="mt-8 inline-flex items-center gap-2 text-[15px] font-semibold text-gold underline decoration-gold/35 underline-offset-[6px] transition hover:decoration-gold"
          >
            See how Sandbar's site works <span aria-hidden>→</span>
          </a>
        </div>
      </div>
    </section>
  );
}

/* ── HOW IT WORKS ─────────────────────────────────────────────────────────
   Three steps, no boxes. Numbers do the structure. */
const STEPS: ReadonlyArray<{ title: string; body: string }> = [
  { title: 'Get your free Growth Score', body: 'One minute. See where your site, Google profile and follow-up leak calls.' },
  { title: 'Talk it through with me', body: 'A free 20-minute call. We agree what gets built, in writing.' },
  { title: 'I build it, then run it', body: 'Your site, your instant quote and your follow-up, kept working every month.' },
];

function HowItWorks() {
  return (
    <section className="mx-auto mt-24 w-full max-w-[1040px] sm:mt-32">
      <h2 className="font-display text-[30px] font-bold leading-[1.1] tracking-[-0.02em] text-ink sm:text-[40px]">
        Three steps. You only do the first two.
      </h2>
      <ol className="mt-10 grid grid-cols-1 gap-8 sm:grid-cols-3 sm:gap-10">
        {STEPS.map((s, i) => (
          <li key={s.title} className="border-t border-ink/15 pt-5">
            <span className="font-display text-[15px] font-bold text-gold">0{i + 1}</span>
            <p className="mt-2 text-[19px] font-semibold leading-[1.3] text-ink">{s.title}</p>
            <p className="mt-2 text-[15.5px] leading-[1.6] text-ink-2">{s.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

/* ── MEET TY ──────────────────────────────────────────────────────────────
   A person, not a pitch: one photo and two short paragraphs. */
function MeetTy() {
  return (
    <section id="founder" className="mx-auto mt-24 w-full max-w-[1040px] scroll-mt-24 sm:mt-32">
      <div className="grid grid-cols-1 items-center gap-8 sm:grid-cols-[260px_1fr] sm:gap-14">
        <figure className="mx-auto w-full max-w-[260px]">
          <img
            src="/images/ty-coaching-gym.jpg"
            alt="Ty Alexander Traufield, Coach Ty, coaching from the sideline"
            loading="lazy"
            width={360}
            height={450}
            className="aspect-[4/5] w-full rounded-2xl object-cover"
          />
          <figcaption className="mt-2 text-[11px] text-ink-3">Photo: Florida&apos;s Sports Coast</figcaption>
        </figure>

        <div className="max-w-[560px]">
          <h2 className="font-display text-[30px] font-bold leading-[1.1] tracking-[-0.02em] text-ink sm:text-[40px]">
            Hey, I'm Ty.
          </h2>
          <div className="mt-5 space-y-4 text-[17px] leading-[1.65] text-ink-2">
            <p>
              I'm a coach, so I work like one: show up, do the reps, keep showing up on the days
              nothing's happening yet. That's what moves you up Google.
            </p>
            <p>
              I built all of this for my dad's business first. Now I build it for contractors
              around Tampa Bay. I answer my own phone and do the work myself.
            </p>
          </div>
          <p className="mt-6 text-[15px] text-ink-2">
            <a
              href={`sms:${FOUNDER.phone}?&body=${encodeURIComponent('Hi Ty, quick question about Coach Ty Leads.')}`}
              className="font-semibold text-gold underline decoration-gold/35 underline-offset-[6px] hover:decoration-gold"
            >
              Text me at {FOUNDER.phoneDisplay}
            </a>
          </p>
        </div>
      </div>
    </section>
  );
}

/* ── OFFER ────────────────────────────────────────────────────────────────
   The one place the price appears. One panel, a short list, one button. */
function OfferSection() {
  return (
    <section className="mx-auto mt-24 w-full max-w-[1040px] sm:mt-32">
      <div className="grid grid-cols-1 gap-10 rounded-3xl bg-surface-2 p-7 sm:p-12 md:grid-cols-[1fr_1fr] md:gap-14">
        <div>
          <p className="text-[13px] font-semibold uppercase tracking-[0.12em] text-gold">{PLAN.name}</p>
          <p className="mt-4 font-display text-[54px] font-bold leading-none tracking-[-0.03em] text-ink">
            {PLAN.price}
            <span className="ml-1.5 text-[17px] font-medium tracking-normal text-ink-3">{PLAN.period}</span>
          </p>
          <p className="mt-4 text-[15px] leading-[1.55] text-ink-2">
            Plus a one-time setup from {PLAN_GROWTH.oneTime.amount}. 90 days, then month-to-month.
          </p>
          <p className="mt-6 text-[15px] font-semibold leading-[1.55] text-ink">{GUARANTEE.short}</p>
          <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
            <a href="/growth-score" onClick={cta('offer', 'growth_score')} className={`${GOLD_CTA} w-full sm:w-auto`}>
              Start with the free score
              <span aria-hidden className="transition-transform group-hover:translate-x-0.5">→</span>
            </a>
            <a
              href={START}
              onClick={cta('offer', 'pricing')}
              className="text-center text-[15px] font-semibold text-gold underline decoration-gold/35 underline-offset-[6px] hover:decoration-gold"
            >
              See full pricing
            </a>
          </div>
        </div>

        <ul className="space-y-3.5 self-center">
          {PLAN.includes.map((line) => (
            <li key={line} className="flex items-start gap-3 text-[15.5px] leading-[1.5] text-ink-2">
              <span aria-hidden className="mt-[3px] text-gold">✓</span>
              <span>{line}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ── CLOSE ───────────────────────────────────────────────────────────────── */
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
        <div className="mt-9 flex flex-col items-center justify-center gap-4 sm:flex-row sm:gap-6">
          <a href="/growth-score" onClick={cta('final', 'growth_score')} className={GOLD_CTA}>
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
