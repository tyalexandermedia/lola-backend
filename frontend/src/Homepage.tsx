/**
 * Lola — marketing homepage at `/`.
 *
 * Order: hero → Ty's letter → the problem → proof → the math → offer → FAQ.
 * Ty leads deliberately; he's the differentiator, and a contractor deciding
 * whether to keep reading is deciding about a person, not an argument.
 *
 * Design notes:
 *   • Editorial and asymmetric — warm paper ground, ink text, one branded
 *     gold accent, real photos over icons. No pastel gradient blobs. (The
 *     site moved from black to light in Sept 2026; the palette lives in the
 *     index.css tokens, never in this file.)
 *   • Phones show each idea ONCE. Every word is in the prerendered HTML, but
 *     below the desktop breakpoint a section hides what another section
 *     already says (see the ReportCard, StorySection and RoiSection notes).
 *     Measured at 390×844: 16.8 screens before that rule, ~12.6 after. Keep
 *     it there — re-measure before adding anything above the fold.
 *   • Deliberately NOT "developer-looking": no monospace labels outside the
 *     one column of aligned digits, no "01 / 02" section numbers, no extreme
 *     letterspacing, rounded rather than hairline-sharp corners. The audience
 *     is a contractor on a phone; a terminal aesthetic reads as "this is for
 *     engineers" and costs trust. Charisma comes from the voice and the
 *     photography, not from a typewriter face.
 *   • Growth Score is shown as a genuine diagnostic report card, not a
 *     lead-capture gimmick.
 *   • Proof is only what's verifiable — a real client's public dashboard and
 *     the visitor's own score. See ProofSection for why the job photos went.
 *
 * SSR-safe by construction: every section's copy is static markup that renders
 * with react-dom/server (see scripts/prerender.mjs), so the headline, body and
 * offer are readable in the raw HTML before any JS runs. Nothing here reads
 * `window`/`document` during render; the only effects (useSeo, useReveal) are
 * progressive enhancement. Pricing, Stripe links and the launch commitment
 * are NOT defined here — they live in lib/pricing, lib/checkout and the
 * index.html JSON-LD, which this page intentionally does not touch.
 */

import { useState } from 'react';

import { FOUNDER, LOLA_TURNS } from './lib/lola';

import AnswerBlock from './AnswerBlock';
import PawMark from './PawMark';
import { HOME_QA } from './lib/pageMeta';
import { PLAN, PLAN_GROWTH, GUARANTEE, EXCLUSIVITY } from './lib/pricing';
import { startHref } from './lib/checkout';
import { track } from './analytics';
import Vsl from './Vsl';
import FeatureShowcase from './FeatureShowcase';
import BeforeAfter from './BeforeAfter';
import { usePageMeta } from './lib/seo';
import { useReveal } from './lib/useReveal';

// Sample Growth Score — an honest, representative scorecard (labelled SAMPLE),
// not a real client's numbers. The two low bars (AI Visibility, Revenue
// Tracking) are the leaks Lola is built to close.
// The hero card shows the GOAL, not a diagnosis. A red 62 with two failing bars
// was an accurate picture of an unoptimised business, and it read like being told
// you're sick before you've said hello. This is where the work takes you —
// labelled as the target so it never reads as a client's result or a promise.
// Every "Start" on this page resolves through one rule: straight to Stripe
// checkout once the Payment Link exists, /pricing until it does. Reader is
// still inside the pitch here, so atOffer stays false. See lib/checkout.
const START = startHref();

/**
 * One gold treatment for every primary CTA on the page.
 *
 * The mobile sticky bar already used a gradient with an outer glow while the
 * in-page buttons were a flat #D4AF37 — so on any given screen the most
 * important control looked cheaper than the persistent one following you
 * around. Same face everywhere now: the gradient slides on hover, the glow
 * deepens, and the button dips a hair on press so a tap feels answered.
 */
const GOLD_CTA =
  'group inline-flex min-h-[56px] items-center justify-center gap-2 rounded-lg ' +
  'bg-gradient-to-r from-gold via-gold-bright to-gold bg-[length:200%_100%] bg-left ' +
  'text-[14px] font-bold uppercase tracking-[0.04em] text-on-gold ' +
  'shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_6px_20px_rgba(212,175,55,0.28)] ' +
  'transition-all duration-200 hover:bg-right ' +
  'hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_10px_30px_rgba(212,175,55,0.44)] ' +
  'active:scale-[0.99]';

export default function Homepage() {
  usePageMeta('/');
  useReveal();

  return (
    <main className="flex flex-1 flex-col">
      <Hero />
      {/* The VSL sits directly under the hero — highest-intent real estate on a
          sales funnel, and it renders nothing until VITE_VSL_URL is set, so it
          costs nothing while the video is still being recorded. */}
      <Vsl />
      {/* Ty leads. He IS the differentiator, and a contractor deciding whether
          to keep reading is deciding about a person, not an argument. The
          analysis follows once they know who's talking. */}
      <HowItWorks />
      <StorySection />
      <ProblemSection />
      {/* Problem, then exactly what lands about it — each feature as a picture
          rather than a ticked label. Sits before the proof and the math so the
          reader knows WHAT they're buying before being shown that it works and
          what it's worth. */}
      <FeatureShowcase />
      <ProofSection />
      {/* Agency comparisons are omitted from the main sales journey. */}
      <OfferSection />
      <FaqSection />
      <FinalCta />
    </main>
  );
}

/* ─────────────────────────────────────────────────────────────────────────
   HERO — asymmetric split: statement headline (left) + diagnostic report
   card (right). Solid black, hairline grid texture, one gold rule.
   ───────────────────────────────────────────────────────────────────────── */
function Hero() {
  return (
    <section className="relative pt-0 sm:pt-4">
      {/* Soft bloom behind the headline. Decorative, clipped by overflow. */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 left-1/2 -z-10 h-[520px] w-[720px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(212,175,55,0.13)_0%,transparent_62%)] blur-2xl sm:left-1/3"
      />
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:gap-14">
        {/* LEFT — the statement */}
        <div className="animate-slide-up">
          {/* A byline, not a category tag: a face and a name. */}
          <div className="flex items-center gap-3">
            <img
              src="/images/ty-lola-avatar.jpg"
              alt="Coach Ty Alexander Traufield"
              width={96}
              height={96}
              loading="eager"
              className="h-11 w-11 shrink-0 rounded-full border border-gold/40 object-cover"
            />
            <span className="min-w-0">
              <span className="block text-[13.5px] font-semibold leading-tight text-ink">
                {FOUNDER.knownAs} · I build it and run it myself
              </span>
              <span className="block text-[11px] uppercase tracking-[0.1em] text-gold">
                Coach Ty Leads · Tampa Bay contractors
              </span>
            </span>
          </div>

          {/* Leads with the one thing contractors buy: the site that prices the
              job. That's the Sandbar system shown on the right, so the headline
              and the picture make the same promise. */}
          <h1 className="mt-3 text-balance font-display text-[30px] font-bold leading-[1.03] tracking-[-0.03em] text-ink sm:text-[52px] lg:text-[58px]">
            Your website quotes the job.
            <span className="mt-2 block text-gold">You show up and do it.</span>
          </h1>

          <p className="mt-3 max-w-[520px] text-[16px] leading-[1.5] text-ink-2 sm:mt-5 sm:text-[18px]">
            <span className="font-semibold text-ink">For Tampa Bay home-service contractors.</span>{' '}
            I build your instant-quote website, your Google profile and your follow-up, then run all of it every month.
          </p>

          {/* MOBILE primary CTA, directly under the subhead so it sits in the first screen. */}
          <a
            href="/growth-score"
            onClick={() => { try { track('home_cta_click', { location: 'hero_mobile', cta: 'growth_score' }); } catch { /* noop */ } }}
            className={`${GOLD_CTA} mt-4 w-full px-6 py-3 sm:hidden`}
          >
            Run my free Growth Score
            <span aria-hidden>→</span>
          </a>
          <a
            href="/book"
            onClick={() => { try { track('home_cta_click', { location: 'hero_mobile', cta: 'book' }); } catch { /* noop */ } }}
            className="mt-2 inline-flex min-h-[44px] w-full items-center justify-center text-[14px] font-semibold text-gold underline decoration-gold/40 underline-offset-4 sm:hidden"
          >
            Or book a free 20-minute call
          </a>

          {/* Desktop CTAs */}
          <div className="mt-7 hidden gap-3 sm:flex sm:flex-row sm:flex-wrap sm:items-center">
            <a
              href="/growth-score"
              onClick={() => { try { track('home_cta_click', { location: 'hero_desktop', cta: 'growth_score' }); } catch { /* noop */ } }}
              className={`${GOLD_CTA} shrink-0 whitespace-nowrap px-6 py-3`}
            >
              Run my free Growth Score
              <span aria-hidden className="transition-transform group-hover:translate-x-0.5">→</span>
            </a>
            <a
              href="/book"
              onClick={() => { try { track('home_cta_click', { location: 'hero_desktop', cta: 'book' }); } catch { /* noop */ } }}
              className="hidden min-h-[56px] shrink-0 items-center justify-center whitespace-nowrap rounded-lg border border-gold/35 px-5 py-3 text-[14px] font-semibold text-gold transition-colors hover:border-gold/70 hover:bg-gold/[0.08] sm:inline-flex"
            >
              Book a free 20-minute call
            </a>
          </div>

          {/* ONE price line. The page used to show the price in two cards side by
              side; a clear number said once reads as confidence. */}
          <p className="mt-4 text-[14px] leading-[1.5] text-ink-2">
            <span className="font-semibold text-ink">{PLAN.price}{PLAN.period}</span>
            {' '}· one-time setup from {PLAN_GROWTH.oneTime.amount} · 90 days, then month-to-month
          </p>

          {/* Proof strip: every line checkable. */}
          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-white/[0.07] pt-4 text-[12.5px] text-ink-3">
            <a
              href="#sandbar-results"
              className="inline-flex min-h-[44px] items-center gap-1.5 underline decoration-white/20 underline-offset-4 transition hover:text-gold hover:decoration-gold"
            >
              <span aria-hidden className="text-ok">●</span>
              Sandbar Soft Wash: 6 paid jobs, $5,062
            </a>
            <span className="inline-flex min-h-[44px] items-center gap-1.5" title={EXCLUSIVITY.why}>
              <span aria-hidden className="text-ok">✓</span>
              {EXCLUSIVITY.short}
            </span>
            <a
              href={`sms:${FOUNDER.phone}?&body=${encodeURIComponent('Hi Ty — quick question about Coach Ty Leads.')}`}
              className="group inline-flex min-h-[44px] items-center gap-1.5 transition hover:text-gold"
            >
              <span aria-hidden className="text-ok">✓</span>
              No account manager.{' '}
              <span className="underline decoration-white/25 underline-offset-4 group-hover:decoration-gold">
                Text Ty directly.
              </span>
            </a>
          </div>
        </div>

        {/* RIGHT — the real system */}
        <div className="animate-slide-up">
          <SystemShot />
        </div>
      </div>

      <div aria-hidden className="mt-10 h-px w-full bg-gradient-to-r from-gold/40 via-white/10 to-transparent sm:mt-20" />
    </section>
  );
}

/* ─────────────────────────────────────────────────────────────────────────
   THE REAL SYSTEM — a phone showing Sandbar Soft Wash's live site, the one
   that booked the jobs. Replaces a mocked AI chat and a sample scorecard:
   a real client's real page beats any illustration. The screenshot is the
   address step only, so no prices are shown, and the site's own rating
   line is masked (this page states no ratings).
   ───────────────────────────────────────────────────────────────────────── */
function SystemShot() {
  return (
    <figure className="mx-auto w-full max-w-[300px] sm:max-w-[340px]">
      <div className="relative">
      <div className="relative overflow-hidden rounded-[34px] border-[7px] border-[#16171B] bg-[#16171B] shadow-[0_30px_70px_-20px_rgba(20,20,30,0.45)]">
        <img
          src="/images/sandbar-live-site.webp"
          alt="Sandbar Soft Wash's live website on a phone: enter your property address, see your instant price"
          width={488}
          height={820}
          loading="eager"
          className="block aspect-[488/640] w-full rounded-[26px] object-cover object-top"
        />
      </div>
      {/* Proof chip, pinned over the phone. */}
      <div className="absolute -bottom-6 left-1/2 w-[92%] -translate-x-1/2 rounded-xl border border-gold/40 bg-surface px-4 py-3 text-center shadow-lift">
        <p className="font-display text-[20px] font-bold leading-tight text-ink">
          6 paid jobs · <span className="text-gold">$5,062</span>
        </p>
        <p className="mt-0.5 whitespace-nowrap text-[10.5px] uppercase tracking-[0.06em] text-ink-3">
          Sandbar Soft Wash · Sep 29 to Oct 27
        </p>
      </div>
      </div>
      <figcaption className="mt-10 text-center text-[12.5px] leading-[1.5] text-ink-3">
        The live site I built and run for Sandbar: address in, instant price out, follow-up handled.
      </figcaption>
    </figure>
  );
}

/* ─────────────────────────────────────────────────────────────────────────
   HOW IT WORKS — three plain steps, no invented timelines.
   ───────────────────────────────────────────────────────────────────────── */
const STEPS: ReadonlyArray<{ title: string; body: string }> = [
  {
    title: 'Run your free Growth Score',
    body: 'About a minute. You see where your site, Google profile and follow-up are leaking calls.',
  },
  {
    title: 'Talk it through with me',
    body: 'A free 20-minute call. We agree the launch scope in writing: your site, your quote flow, your Google profile.',
  },
  {
    title: 'I build it, then run it',
    body: 'One setup, then every month I keep the site, the profile and the follow-up working, and you see what came in.',
  },
];

function HowItWorks() {
  return (
    <section className="mt-14 sm:mt-20">
      <SectionHead kicker="How it works" />
      <h2 className="mt-8 max-w-[760px] font-display text-[30px] font-bold leading-[1.08] tracking-[-0.02em] text-ink sm:text-[40px]">
        Three steps. You only do the first two.
      </h2>
      <ol className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {STEPS.map((s, i) => (
          <li key={s.title} className="rounded-xl border border-white/10 bg-surface p-6">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-gold/50 bg-gold/[0.1] font-display text-[16px] font-bold text-gold">
              {i + 1}
            </span>
            <p className="mt-4 text-[18px] font-semibold leading-[1.3] text-ink">{s.title}</p>
            <p className="mt-2 text-[15px] leading-[1.6] text-ink-2">{s.body}</p>
          </li>
        ))}
      </ol>
      <a
        href="/growth-score"
        onClick={() => { try { track('home_cta_click', { location: 'how_it_works', cta: 'growth_score' }); } catch { /* noop */ } }}
        className={`${GOLD_CTA} mt-8 w-full px-6 py-3 sm:w-auto`}
      >
        Start with step one, free
        <span aria-hidden className="transition-transform group-hover:translate-x-0.5">→</span>
      </a>
    </section>
  );
}

/* ─────────────────────────────────────────────────────────────────────────
   02 — THE PROBLEM, AND WHAT'S ACTUALLY PROMISED.

   Formerly two sections (problem + honest fix) running ~350 words to make one
   point. Merged and cut to the one-sentence register the voice guide asks for:
   the two query cards SHOW the failure, so the prose doesn't need to explain
   it, and the guarantee/won't-fake split carries the honesty pillar.
   ───────────────────────────────────────────────────────────────────────── */
function ProblemSection() {
  return (
    <section className="mt-14 sm:mt-20">
      <SectionHead kicker="What's going wrong" />
      <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-[1fr_0.9fr] lg:items-center lg:gap-14">
        <div>
          <h2 className="font-display text-[30px] font-bold leading-[1.08] tracking-[-0.02em] text-ink sm:text-[40px]">
            Right now, someone near you is asking for exactly what you sell.
          </h2>
          <p className="mt-6 text-[16px] leading-[1.65] text-ink-2 sm:text-[17px]">
            If you're not in the answer, they hire someone else. You never find out the
            sale existed — <span className="font-semibold text-ink">and neither do they.</span>
          </p>
        </div>

        {/* The cards do the explaining — competitor picked, on Google and in AI.
            Drawn as the surfaces themselves (a search box over a map pack; a
            chat exchange) rather than described, for the same reason the hero
            hook is a chat bubble: a reader recognises the shape before reading
            a word, and on a phone this is the first thing after the letter
            that isn't a paragraph. No invented names, ratings or counts — the
            competitors are grey placeholder bars, which is the honest way to
            draw "someone else". */}
        <div className="space-y-4">
          <SearchMock query="best pressure washing company near me" />
          <ChatMock
            query="who should I hire to soft-wash my house in Tampa?"
            answer="Based on reviews and local presence, I’d recommend"
          />
        </div>
      </div>

      {/* The honest split — what's guaranteed, what isn't. Desktop and tablet
          only: on a phone both halves are already answered word for word in
          the FAQ ("Is there a guarantee?", "Can you actually guarantee
          leads?"), the promise is in the hero line and the letter, and this
          was 450px more to scroll before the reader reached what they get. */}
      <div className="mt-12 hidden grid-cols-1 gap-px overflow-hidden rounded-xl border border-white/10 bg-white/10 sm:grid sm:grid-cols-2">
        <div className="bg-surface p-6 sm:p-7">
          <p className="text-[11px] uppercase tracking-[0.08em] text-gold">
            ✓ What I guarantee
          </p>
          <p className="mt-4 text-[18px] font-semibold leading-[1.4] text-ink">
            {GUARANTEE.short}
          </p>
          <p className="mt-3 text-[15px] leading-[1.6] text-ink-2">
            Written into your launch scope before any work starts.
          </p>
          <p className="mt-4 inline-flex items-center gap-2 rounded-lg border border-gold/30 bg-gold/[0.06] px-3 py-1.5 text-[11px] uppercase tracking-[0.14em] text-gold">
            {GUARANTEE.emoji} {GUARANTEE.title}
          </p>
        </div>

        <div className="bg-surface p-6 sm:p-7">
          <p className="text-[11px] uppercase tracking-[0.08em] text-ink-3">
            ✓ What you can check
          </p>
          <p className="mt-4 text-[18px] font-semibold leading-[1.4] text-ink">
            Every month: what came in, what changed, what's next.
          </p>
          <p className="mt-3 text-[15px] leading-[1.6] text-ink-2">
            No ranking promises. Real leads and real jobs, counted where you can see them.
          </p>
        </div>
      </div>
    </section>
  );
}

/** Shared chrome for the two "what the customer sees" mocks. */
function MockFrame({ engine, glyph, children }: { engine: string; glyph: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-white/10 bg-surface p-4 sm:p-5">
      <div className="flex items-center gap-2 border-b border-white/[0.07] pb-3">
        <span aria-hidden className="text-[11px] text-gold">{glyph}</span>
        <span className="text-[10px] uppercase tracking-[0.08em] text-ink-3">{engine}</span>
      </div>
      {children}
    </div>
  );
}

/** A Google search box over the map pack. Three grey rows stand for the
 *  businesses that got the call; the fourth is the reader. Placeholder bars
 *  rather than names or star counts so nothing here is a made-up statistic. */
function SearchMock({ query }: { query: string }) {
  return (
    <MockFrame engine="Google" glyph="⌕">
      <div className="mt-3 flex items-center gap-2.5 rounded-full border border-black/[0.12] bg-ground px-3.5 py-2.5">
        <span aria-hidden className="text-[13px] text-ink-3">⌕</span>
        {/* 12.5px at phone width so the whole query fits the pill; at 14px it
            truncated to "…company ne…" and lost the words that matter. */}
        <p className="min-w-0 flex-1 truncate text-[12.5px] font-medium text-ink sm:text-[14px]">{query}</p>
      </div>
      <div className="mt-3 overflow-hidden rounded-lg border border-black/[0.08]">
        <p className="border-b border-black/[0.06] bg-surface-2 px-3 py-1.5 text-[10px] uppercase tracking-[0.08em] text-ink-3">
          Map results
        </p>
        <ol className="divide-y divide-black/[0.06]">
          {[1, 2, 3].map((n) => (
            <li key={n} className="flex items-center gap-3 px-3 py-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-black/[0.06] text-[10px] font-bold text-ink-3">
                {n}
              </span>
              <span className="sr-only">A competitor</span>
              <span className="flex-1 space-y-1.5" aria-hidden>
                <span className="block h-2.5 w-[62%] rounded-full bg-black/[0.12]" />
                <span className="block h-2 w-[38%] rounded-full bg-black/[0.07]" />
              </span>
              <span aria-hidden className="text-[10px] tracking-[0.05em] text-black/[0.18]">
                ★★★★★
              </span>
            </li>
          ))}
          <li className="flex items-center gap-3 bg-[#FBEDEB] px-3 py-2.5">
            <span aria-hidden className="flex h-6 w-6 shrink-0 items-center justify-center text-[12px] text-[#C7392F]">
              ✗
            </span>
            <span className="text-[13px] font-semibold text-ink">You — not in the top 3</span>
          </li>
        </ol>
      </div>
    </MockFrame>
  );
}

/** The same exchange as the hero hook, with the ending the reader is living
 *  today: the assistant recommends a grey bar that isn't them. */
function ChatMock({ query, answer }: { query: string; answer: string }) {
  return (
    <MockFrame engine="ChatGPT" glyph="✦">
      <div className="mt-3 space-y-2">
        <div className="flex justify-end">
          <div className="max-w-[86%] rounded-2xl rounded-br-sm bg-[#3A62B8] px-3.5 py-2.5">
            <p className="text-[13px] leading-[1.45] text-[#FFFFFF]">{query}</p>
          </div>
        </div>
        <div className="flex justify-start">
          <div className="max-w-[92%] rounded-2xl rounded-bl-sm border border-black/[0.10] bg-ground px-3.5 py-2.5">
            <p className="text-[13px] leading-[1.5] text-ink-2">
              <span aria-hidden className="mr-1.5 text-ok">✦</span>
              {answer}{' '}
              <span
                role="img"
                aria-label="a competitor's name"
                className="inline-block h-2.5 w-[84px] translate-y-px rounded-full bg-black/[0.14] align-middle"
              />
              …
            </p>
          </div>
        </div>
      </div>
      <p className="mt-3 flex items-start gap-2 text-[13px] leading-[1.55] text-ink-3">
        <span aria-hidden className="mt-0.5 text-[#C7392F]">✗</span>
        <span>And it names someone else.</span>
      </p>
    </MockFrame>
  );
}

/* ─────────────────────────────────────────────────────────────────────────
   03 — PROOF, THE ONLY KIND WORTH SHOWING.

   This replaced a wall of before/after job photos. Two problems with those:
   the /gallery set is 40 filenames over 16 unique images (categories padded
   with byte-identical copies), which nobody can call "real work" under the
   no-fabricated-proof rule in DECISIONS.md — and clean driveways prove
   SANDBAR's work, not Lola's. What Lola actually sells is being found.

   So the proof is the two things that are genuinely verifiable: a real
   client's live public dashboard (no login — anyone can audit it), and the
   visitor's own score on their own business. Per DECISIONS.md the only
   Sandbar numbers quoted are the verifiable ones (15+ years, 20+ cities).
   ───────────────────────────────────────────────────────────────────────── */
/** Sandbar's real result, counted in its HighLevel account on 2026-11-18:
 *  6 won jobs tagged website-quote-form, created Sep 29 to Oct 27 2026,
 *  totalling $5,062. Re-count before changing. Publishing needs Ty's OK. */
const SANDBAR_RESULT = { jobs: 6, booked: '$5,062', window: 'Sep 29 to Oct 27' };

function ProofSection() {
  return (
    <section id="sandbar-results" className="mt-14 scroll-mt-20 sm:mt-20">
      <SectionHead kicker="Don't take my word for it" />
      <h2 className="mt-8 max-w-[820px] font-display text-[30px] font-bold leading-[1.08] tracking-[-0.02em] text-ink sm:text-[40px]">
        One real client. Real numbers.
      </h2>
      <p className="mt-5 max-w-[680px] text-[16px] leading-[1.65] text-ink-2 sm:text-[17px]">
        Counted in the client's own CRM, not estimated.
      </p>

      <div className="mt-9 grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* the receipts */}
        <a
          href="https://www.sandbarsoftwash.com"
          target="_blank"
          rel="noopener"
          className="group flex flex-col rounded-xl border border-gold/30 bg-surface p-6 transition-colors hover:border-gold/60 sm:p-7"
        >
          <p className="text-[11px] uppercase tracking-[0.08em] text-gold">
            Sandbar Soft Wash · Holiday, FL
          </p>
          <p className="mt-4 font-display text-[34px] font-bold leading-[1.05] text-ink">
            {SANDBAR_RESULT.jobs} paid jobs. <span className="text-gold">{SANDBAR_RESULT.booked}.</span>
          </p>
          <p className="mt-3 flex-1 text-[15px] leading-[1.6] text-ink-2">
            My dad’s soft-wash business. Customers price the job on the site, pick a day and prepay. Those {SANDBAR_RESULT.jobs} came in that way from {SANDBAR_RESULT.window}.
          </p>
          <span className="mt-5 inline-flex items-center gap-2 text-[12px] uppercase tracking-[0.12em] text-gold">
            See the live site
            <span aria-hidden className="transition-transform group-hover:translate-x-0.5">→</span>
          </span>
        </a>

        {/* self-proof — better than any case study, because it's about them.
            Desktop only: on a phone the same free-score ask is already in the
            hero, the offer block, the closing section and the sticky bar, so
            this card was the fifth copy of one button. */}
        <a
          href="/growth-score"
          className="group hidden flex-col rounded-xl border border-white/12 bg-surface p-6 transition-colors hover:border-gold/40 sm:p-7 lg:flex"
        >
          <p className="text-[11px] uppercase tracking-[0.08em] text-ink-3">
            Or skip my proof entirely
          </p>
          <p className="mt-4 text-[19px] font-semibold leading-[1.35] text-ink">
            Run it on your own business. Right now, free.
          </p>
          <p className="mt-3 flex-1 text-[15px] leading-[1.6] text-ink-2">
            About one minute. Your report shows what's working on your site and Google profile, what's missing, and the fixes that matter most.
          </p>
          <span className="mt-5 inline-flex items-center gap-2 text-[12px] uppercase tracking-[0.12em] text-ink">
            Get my Growth Score
            <span aria-hidden className="transition-transform group-hover:translate-x-0.5">→</span>
          </span>
        </a>
      </div>

      {/* A customer's own words about the system, from Sandbar's public Google
          reviews. Quoted exactly; no star rating or review count shown. */}
      <figure className="mt-4 rounded-xl border border-white/10 bg-surface p-6 sm:p-8">
        <blockquote className="font-display text-[21px] font-semibold leading-[1.4] text-ink sm:text-[26px]">
          “The price was very reasonable, and his new online quoting system makes Sandbar Soft Wash
          stand out among its competitors.”
        </blockquote>
        <figcaption className="mt-4 text-[13px] text-ink-3">
          Jay Miller, Sandbar Soft Wash customer · public Google review
        </figcaption>
      </figure>
    </section>
  );
}

/* ─────────────────────────────────────────────────────────────────────────
   03 — THE STORY. A signed, first-person letter from Ty Alexander Traufield
   ("Coach Ty") — his own words. A named human with a photo and a stated
   motive outperforms third-person agency boilerplate, and it's the truth.
   ───────────────────────────────────────────────────────────────────────── */
function StorySection() {
  // Phones get the three paragraphs that carry the letter — the dog, how we
  // work, and the promise — and a tap for the rest. Six paragraphs beside a
  // full-width portrait ran 2.3 screens on a phone, and a reader deciding
  // about a person does it in the first three. Desktop always shows the whole
  // letter (it sits beside the sticky photo and fills the column), and every
  // paragraph is in the prerendered HTML either way; only the phone display
  // toggles. useState(false) keeps the server and first client render equal.
  const [more, setMore] = useState(false);
  const rest = `${more ? '' : 'hidden'} sm:block`;
  return (
    // id="founder" gives the founder story a stable, linkable address. It is
    // the one section other pages want to point at ("who you're working with")
    // and the only part of the site with no URL of its own — /pricing and
    // /growth-score both link here now. A standalone /about page would be
    // better still; this is the version that doesn't need a new route.
    <section id="founder" className="scroll-mt-24 mt-14 sm:mt-20">
      <SectionHead kicker="Who you're dealing with" />
      {/* Three grid children so mobile can read photo → letter → résumé.
          Keeping the résumé glued under the photo pushed the first line of the
          letter ~660px down the page on a small phone. Desktop is unchanged:
          explicit row/column placement puts photo and résumé back in the left
          column with the letter spanning both rows on the right. */}
      <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-[minmax(240px,300px)_1fr] sm:items-start sm:gap-x-14 sm:gap-y-5">
        {/* Sticky on desktop. The letter is taller than the photo no matter how
            tight the copy gets, and a fixed photo left ~490px of dead black
            column beside the text — which is what read as "choppy". Sticking it
            means the portrait travels with the letter instead of abandoning it. */}

        {/* A real photo of Ty at work — coaching from the sideline, shirt on,
            cap backwards — in the column a signed letter gives the portrait.
            It replaced the beach shot, which was the same image as the hero
            byline two screens up. The file is pre-cropped 4:5 on Ty alone
            (the wide original had a ceiling of gym lights and a second player
            at the edge); the photographer is credited in the caption at every
            size. Used with the photographer's okay. */}
        <figure className="order-1 sm:col-start-1 sm:row-start-1">
          <div className="overflow-hidden rounded-xl border border-gold/25">
            <img
              src="/images/ty-coaching-gym.jpg"
              alt="Ty Alexander Traufield — Coach Ty — coaching from the sideline"
              loading="lazy"
              width={360}
              height={450}
              className="aspect-[4/5] w-full object-cover"
            />
          </div>
          <figcaption className="mt-2 text-[11px] uppercase tracking-[0.14em] text-ink-3">
            Coach Ty · Photo: Florida&apos;s Sports Coast
          </figcaption>
        </figure>

        {/* the letter */}
        <div className="order-2 sm:col-start-2 sm:row-start-1 sm:row-span-2">
          <h2 className="font-display text-[30px] font-bold leading-[1.08] tracking-[-0.02em] text-ink sm:text-[40px]">
            Hey — I'm Ty.
          </h2>

          {/* max-w keeps the letter at a readable ~70 characters per line. */}
          <div className="mt-5 max-w-[58ch] space-y-3.5 text-[16px] leading-[1.65] text-ink-2 sm:text-[17px]">
            {/* The two halves of the dog ARE the two halves of the product, and
                saying so is the cleanest way to explain what's software and
                what's a person without using either word. Matches the hero
                chip — "Lola watches 24/7. Ty does the work."

                Cut from ~235 words to ~150. Every paragraph that survived got
                its setup removed: this is a founder letter on a sales page, not
                an essay, and the reader is deciding about a person in about
                fifteen seconds. Short sentences ARE the charisma here — the
                voice reads as someone talking, not writing. */}
            <p>
              Lola's my dog —{' '}
              <span className="font-semibold text-ink">half basset hound, half shepherd</span>,{' '}
              {LOLA_TURNS} this February. The basset never loses a scent. The shepherd never
              leaves the flock. Turns out that's the whole job.
            </p>
            <p>
              So that's how we work. Lola watches — your rankings, your reviews, your calls.
              Around the clock, never bored, never off.{' '}
              <span className="font-semibold text-ink">I do the work she turns up.</span>
            </p>
            <p className={rest}>
              I coach strength and conditioning. Same job either way: show up, do the work, keep
              showing up on the days nothing's happening yet. That's what moves you up Google.
              It's the part most agencies quietly skip.
            </p>
            <p className={rest}>
              It started with one crew —{' '}
              {/* Points at the LIVE dashboard, not /case-studies/sandbar. That
                  page is held by D-014 until the ranking tracker has real
                  receipts, and the route 404s while the flag is off — so this
                  link, in the one paragraph where the reader decides whether to
                  believe any of it, silently dropped them back on the homepage. */}
              <a
                href="#sandbar-results"
                className="font-semibold text-ink underline decoration-gold/40 underline-offset-4 transition hover:decoration-gold"
              >
                Sandbar Soft Wash
              </a>
              , my dad's business right here in the bay. We built the website, the instant quote and
              the follow-up. Six customers have since priced the job, picked a day and paid online.
            </p>
            {/* GUARANTEE.short, not GUARANTEE.body. The full version opens with
                "We pick your money keywords together in week 1" — true, and the
                right level of detail on /pricing, but it turns the hardest-
                hitting line in the letter into a procedure. The terms live one
                click away; this paragraph only has to land the promise. */}
            <p className="border-l-2 border-gold pl-4 text-ink">
              What I'm not: a $5K-a-month agency hiding behind a dashboard. I answer my own phone.
              I do the work myself.{' '}
              <span className="font-bold text-gold">{GUARANTEE.short}</span> In writing.
            </p>
            <p className={rest}>
              A local business that finally gets found changes what a family can say yes to.
              That's the whole point. Enough of you win,{' '}
              <span className="font-semibold text-ink">and Lola gets the backyard she deserves.</span>
            </p>
            {/* Phone-only. 44px tall so it's a real tap target, styled as a
                line of the letter rather than a button so it doesn't compete
                with the sticky bar's two buttons a thumb-width below. */}
            <button
              type="button"
              onClick={() => setMore((v) => !v)}
              aria-expanded={more}
              className="inline-flex min-h-[44px] items-center gap-1.5 text-[15px] font-semibold text-gold sm:hidden"
            >
              {more ? 'Show less' : 'Read the rest of the letter'}
              <span aria-hidden>{more ? '↑' : '↓'}</span>
            </button>
            <p className="text-[17px] font-semibold text-ink sm:text-[18px]">
              Let's get your phone ringing.
            </p>
            {/* The whole sign-off. Name, title and location used to follow
                here — the footer carries those same three lines word for word,
                and the hero byline already says Coach Ty · Tampa Bay. */}
            <p className="font-display text-[20px] text-gold">— {FOUNDER.knownAs}</p>
          </div>

        </div>

      </div>

      {/* Real screenshots beat every mock on this page. Renders nothing until
          the two images are in place and the flag is on — see BeforeAfter. */}
      <BeforeAfter />
    </section>
  );
}

/* ─────────────────────────────────────────────────────────────────────────
   04 — THE MATH. The agency-cost contrast plus a break-even calculator.

   Deliberately COST arithmetic, never a return promise: every figure here is
   either the visitor's own number or a published price. Promising "X leads →
   Y revenue" would contradict section 02 (the honest fix), which is the most
   valuable thing on this page — so the section says so out loud.
   ───────────────────────────────────────────────────────────────────────── */

/** Numeric prices derived from the display strings so lib/pricing stays the
 *  single source of truth — change the price there and this math follows. */
const MONTHLY_PRICE = Number(PLAN.price.replace(/[^0-9.]/g, ''));
/** One-time launch fee for the Local Growth System — part of the year-one total. */
const LOLA_LAUNCH = Number(PLAN_GROWTH.oneTime.amount.replace(/[^0-9.]/g, ''));
const LOLA_YEAR_ONE = MONTHLY_PRICE * 12 + LOLA_LAUNCH;
/** The comparison Ty gets quoted against — a $5K/mo retainer agency. */
const AGENCY_MONTHLY = 5000;
const AGENCY_YEAR_ONE = AGENCY_MONTHLY * 12;

const usd = (n: number) => `$${n.toLocaleString('en-US')}`;

const COMPARISON: ReadonlyArray<{ label: string; agency: string; lola: string }> = [
  { label: 'Year one', agency: usd(AGENCY_YEAR_ONE), lola: `${usd(LOLA_YEAR_ONE)} — $${MONTHLY_PRICE}/mo` },
  { label: 'Website build', agency: '$3,000+ extra, up front', lola: 'Built in your setup, from $497' },
  { label: 'Contract', agency: '12 months, locked', lola: 'Month-to-month after 90 days' },
  { label: 'Who does the work', agency: 'An account manager', lola: 'Ty — the one you texted' },
  { label: 'What you get monthly', agency: 'A 50-page PDF report', lola: 'A live score you can check' },
  { label: 'If the launch scope slips', agency: 'You keep paying', lola: 'We keep working until it ships' },
];

function RoiSection() {
  // Visitor's own average job value — the only input, and it never leaves the
  // browser. Default is a plausible mid-range local-services ticket.
  const [avgJob, setAvgJob] = useState(500);
  // Phones lead with the one number — the year-one difference — and fold the
  // six-row comparison and the slider behind a single tap. Both were 1.7
  // screens of detail before the number that makes the point. Desktop shows
  // everything; the markup is identical and prerendered either way.
  const [showMath, setShowMath] = useState(false);
  // One plan, so one row. Two rows rendered identical text once DIY and BUILD
  // both aliased to PLAN — the sweep made it a literal duplicate.
  const jobsForMonthly = Math.max(1, Math.ceil(MONTHLY_PRICE / Math.max(avgJob, 1)));

  return (
    <section className="mt-14 sm:mt-20">
      <SectionHead kicker="The math" />
      <h2 className="mt-8 max-w-[820px] font-display text-[30px] font-bold leading-[1.08] tracking-[-0.02em] text-ink sm:text-[40px]">
        If you've been quoted {usd(AGENCY_MONTHLY)} a month, read this part twice.
      </h2>
      <p className="mt-5 max-w-[680px] text-[16px] leading-[1.65] text-ink-2 sm:text-[17px]">
        Compare written scopes and total costs before choosing a provider. This example compares fees, not equivalent services.
      </p>

      <div className="mt-10 grid grid-cols-1 gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        {/* the comparison */}
        <div className="flex flex-col overflow-hidden rounded-xl border border-white/10 bg-surface">
          {/* Collapsed on phones until "Show the full math" (below). */}
          <div className={`${showMath ? '' : 'hidden'} sm:block`}>
          {/* Mobile: label on its own line, then the two values side by side.
              sm+: a true three-column table. Keeps the label readable at 320px
              instead of crushing it into a ~70px gutter. */}
          <div className="grid grid-cols-2 items-end gap-x-3 border-b border-white/10 bg-surface-2 px-4 py-3 sm:grid-cols-[1fr_auto_auto] sm:px-5">
            <span className="hidden text-[10px] uppercase tracking-[0.08em] text-ink-3 sm:block">
              Compare
            </span>
            <span className="text-left text-[10px] uppercase leading-[1.3] tracking-[0.14em] text-ink-3 sm:w-[128px] sm:text-right lg:w-[152px]">
              {usd(AGENCY_MONTHLY)}/mo agency
            </span>
            <span className="text-right text-[10px] uppercase leading-[1.3] tracking-[0.14em] text-gold sm:w-[136px] lg:w-[160px]">
              Lola — {PLAN.price}/mo
            </span>
          </div>

          <dl className="divide-y divide-white/[0.07]">
            {COMPARISON.map((row) => (
              <div
                key={row.label}
                className="grid grid-cols-2 items-start gap-x-3 px-4 py-3 sm:grid-cols-[1fr_auto_auto] sm:px-5"
              >
                <dt className="col-span-2 mb-1.5 text-[10px] uppercase tracking-[0.06em] text-ink-3 sm:col-span-1 sm:mb-0 sm:font-sans sm:text-[13px] sm:normal-case sm:tracking-normal">
                  {row.label}
                </dt>
                {/* The strike-through is the only thing marking the agency
                    column, and text-decoration isn't exposed to screen
                    readers — so name each side explicitly. */}
                <dd className="text-left text-[13px] leading-[1.4] text-ink-3 line-through decoration-[#E5534B]/50 sm:w-[128px] sm:text-right lg:w-[152px]">
                  <span className="sr-only">{usd(AGENCY_MONTHLY)}/mo agency: </span>
                  {row.agency}
                </dd>
                <dd className="text-right text-[13px] font-semibold leading-[1.4] text-ink sm:w-[136px] lg:w-[160px]">
                  <span className="sr-only">Lola — {PLAN.price}/mo: </span>
                  {row.lola}
                </dd>
              </div>
            ))}
          </dl>
          </div>

          {/* First on phones (order-first), last on desktop, so the number is
              what a phone reader sees and the table is what it expands into. */}
          <div className="order-first border-b border-gold/25 bg-gold/[0.06] px-4 py-4 sm:order-none sm:border-b-0 sm:border-t sm:px-5">
            <p className="text-[10px] uppercase tracking-[0.08em] text-gold">
              Year-one difference
            </p>
            <p className="mt-1 font-display text-[32px] font-bold leading-[1.05] tracking-[-0.02em] text-ink sm:text-[38px]">
              {usd(AGENCY_YEAR_ONE - LOLA_YEAR_ONE)}
            </p>
            <p className="mt-1 text-[12px] uppercase tracking-[0.14em] text-ink-2">
              stays in your business
            </p>
            {/* The qualifier has to sit WITH the big number — on mobile the
                disclaimer in the calculator card renders far below it. */}
            <p className="mt-3 text-[12px] leading-[1.55] text-ink-3">
              Versus a {usd(AGENCY_MONTHLY)}/mo retainer over 12 months. Comparing{' '}
              <span className="text-ink-2">what you pay</span>, not what you get.
            </p>
          </div>
        </div>

        {/* Phone-only expander. Reveals the comparison rows above and the
            calculator below, then gets out of the way. */}
        <button
          type="button"
          onClick={() => setShowMath(true)}
          aria-expanded={showMath}
          className={`${showMath ? 'hidden' : 'inline-flex'} min-h-[48px] w-full items-center justify-center gap-2 rounded-lg border border-gold/30 px-4 text-[13px] font-semibold uppercase tracking-[0.06em] text-gold sm:hidden`}
        >
          Show the full math <span aria-hidden>↓</span>
        </button>

        {/* break-even calculator */}
        <div className={`${showMath ? 'flex' : 'hidden'} flex-col rounded-xl border border-white/10 bg-surface p-5 sm:flex sm:p-6`}>
          <p className="text-[10px] uppercase tracking-[0.08em] text-ink-3">
            Break-even
          </p>
          <label
            htmlFor="avg-job"
            className="mt-3 block text-[17px] font-semibold leading-[1.35] text-ink"
          >
            What's your contribution profit from one completed job?
          </label>

          {/* aria-hidden: the range reports this same value via aria-valuetext,
              and a live region here would fight the one on the result below. */}
          <output
            htmlFor="avg-job"
            aria-hidden="true"
            className="mt-4 block font-display text-[40px] font-bold leading-none tracking-[-0.02em] text-gold"
          >
            {usd(avgJob)}
          </output>

          <input
            id="avg-job"
            type="range"
            min={100}
            max={2500}
            step={50}
            value={avgJob}
            onChange={(e) => setAvgJob(Number(e.target.value))}
            aria-valuetext={usd(avgJob)}
            aria-describedby="avg-job-help"
            className="mt-4 h-12 w-full cursor-pointer accent-gold"
          />
          <div
            id="avg-job-help"
            className="-mt-1 flex justify-between text-[10px] uppercase tracking-[0.14em] text-ink-3"
          >
            <span>$100</span>
            {/* Visually the first casualty at 375px, but `hidden` would drop it
                from the accessibility tree and gut the aria-describedby — so
                hide it visually only. */}
            <span className="sr-only sm:not-sr-only sm:inline">After direct job costs, before this service fee</span>
            <span>$2,500</span>
          </div>

          {/* The result IS the widget's point — announce it, or a screen-reader
              user hears "550… 600…" and never learns the answer. */}
          <div
            role="status"
            aria-live="polite"
            className="mt-6 space-y-2.5 border-t border-white/[0.07] pt-5"
          >
            <BreakEvenRow
              label={`${PLAN.price}${PLAN.period}`}
              jobs={jobsForMonthly}
              featured
            />
          </div>

          <p className="mt-5 text-[12px] leading-[1.55] text-ink-3">
            <span className="text-ink-2">Cost math, not a lead promise.</span> Uses contribution profit after direct job costs. The one-time launch fee is additional.
          </p>

          {/* Peak intent: the number just resolved against their own ticket. */}
          <a
            href={START}
            className={`${GOLD_CTA} mt-5 px-6 py-3`}
          >
            Start my {PLAN.price}{PLAN.period}
            <span aria-hidden className="transition-transform group-hover:translate-x-0.5">→</span>
          </a>
        </div>
      </div>
    </section>
  );
}

function BreakEvenRow({
  label,
  jobs,
  featured,
}: {
  label: string;
  jobs: number;
  featured?: boolean;
}) {
  return (
    // Stacks on mobile: side-by-side crushes the label to ~37px at 320px and
    // wraps the plan label onto four lines.
    <div className="flex flex-col items-start gap-0.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
      <span className={`text-[13px] ${featured ? 'font-semibold text-ink' : 'text-ink-2'}`}>
        {label}
      </span>
      <span className={`text-[13px] tabular-nums ${featured ? 'text-gold' : 'text-ink-2'}`}>
        pays for itself at{' '}
        <span className="whitespace-nowrap font-bold">
          {jobs} job{jobs === 1 ? '' : 's'}
        </span>
      </span>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────
   05 — THE OFFER. Free score first, then two tiers (DIY / Full Build).
   Pricing pulled from lib/pricing; CTAs route to /growth-score and /pricing
   (where the Stripe checkout lives) — no checkout links defined here.
   ───────────────────────────────────────────────────────────────────────── */
function OfferSection() {
  return (
    // A warm gold-tinted band (the feature section's band is grey, the closing
    // one darker): the page now alternates paper / band / paper, and the one
    // section that asks for money is the one that visibly changes surface.
    <section className="relative left-1/2 right-1/2 mt-14 -mx-[50vw] w-screen border-y border-gold/25 bg-gold/[0.05] py-10 sm:mt-20 sm:py-16">
      <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
      <SectionHead kicker="Start free, then choose" />
      <h2 className="mt-8 max-w-[760px] font-display text-[30px] font-bold leading-[1.08] tracking-[-0.02em] text-ink sm:text-[40px]">
        See exactly where you stand — free — then pick your path.
      </h2>

      {/* free step */}
      <a
        href="/growth-score"
        className="group mt-8 flex flex-col gap-3 rounded-xl border border-gold/30 bg-surface p-5 transition-colors hover:bg-gold/[0.06] sm:flex-row sm:items-center sm:justify-between sm:p-6"
      >
        <div className="flex items-center gap-4">
          <span className="font-display text-[26px] font-bold text-gold">00</span>
          <div>
            <p className="text-[17px] font-semibold text-ink">Free Growth Score · one-minute form</p>
            <p className="mt-0.5 text-[14px] text-ink-2">See what's working, what's missing and the fixes that matter most. About one minute, no account needed.</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-2 text-[12px] uppercase tracking-[0.1em] text-gold">
          Start free <span aria-hidden className="transition-transform group-hover:translate-x-0.5">→</span>
        </span>
      </a>

      {/* One plan. A two-up grid of the same card was what the sweep left
          behind once DIY and BUILD both aliased PLAN. */}
      <div className="mt-4 mx-auto max-w-[520px]">
        <TierCard tier={PLAN} href={START} featured />
      </div>

      {/* A one-line footnote used to restate the card above it (website
          included, $0 setup, cancel after 3 months, the promise) — all four
          are lines of the card. Fourth repetition of the offer on the page. */}
      </div>
    </section>
  );
}

function TierCard({ tier, href, featured }: { tier: typeof PLAN; href: string; featured?: boolean }) {
  return (
    <div
      className={`flex flex-col rounded-xl border p-5 sm:p-7 ${
        featured ? 'border-gold/50 bg-surface' : 'border-white/12 bg-[#0B0B0D]'
      }`}
    >
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[12px] uppercase tracking-[0.08em] text-ink">{tier.name}</p>
      </div>
      <p className="mt-4 font-display text-[40px] font-bold leading-none tracking-[-0.02em] text-ink">
        {tier.price}
        <span className="ml-2 text-[12px] font-normal uppercase tracking-[0.14em] text-ink-3">{tier.period}</span>
      </p>
      <p className="mt-3 text-[15px] font-medium leading-[1.45] text-ink-2">{tier.tagline}</p>
      <p className="mt-2 text-[12.5px] leading-[1.4] text-ink-3">{tier.terms}</p>

      <ul className="mt-5 flex-1 space-y-2.5 border-t border-white/[0.07] pt-5">
        {tier.includes.map((line) => (
          <li key={line} className="flex items-start gap-2.5 text-[14px] leading-[1.5] text-ink-2">
            <span aria-hidden className="mt-0.5 text-gold">✓</span>
            <span>{line}</span>
          </li>
        ))}
        {true && (
          <li className="flex items-start gap-2.5 text-[14px] leading-[1.5] text-ink">
            <span aria-hidden className="mt-0.5">{GUARANTEE.emoji}</span>
            <span className="font-semibold">{GUARANTEE.title}</span>
          </li>
        )}
      </ul>

      <a
        href={href}
        className={`mt-6 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg px-6 py-3 text-[13px] font-bold uppercase tracking-[0.06em] transition-colors ${
          featured
            ? 'bg-gold text-on-gold hover:bg-gold-bright'
            : 'border border-white/15 text-ink hover:border-gold/60 hover:text-gold'
        }`}
      >
        {tier.cta} <span aria-hidden>→</span>
      </a>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────
   FAQ — mirrors the FAQPage JSON-LD in index.html. Pure <details>, SSR-safe.
   ───────────────────────────────────────────────────────────────────────── */
function FaqSection() {
  // HOME_QA is the same array src/lib/pageMeta.ts turns into this route's
  // FAQPage, so the schema and the rendered copy cannot drift. The three
  // demand questions ("how do I get found on Google and AI", "how much does
  // local SEO cost", "how long does it take") lead, because those are the
  // queries an answer engine is actually resolving when it cites a page.
  return (
    <AnswerBlock
      items={HOME_QA}
      heading="Straight answers"
      kicker="Straight answers"
      collapsible
    />
  );
}

/* ─────────────────────────────────────────────────────────────────────────
   FINAL CTA — the searcher is live right now.
   ───────────────────────────────────────────────────────────────────────── */
function FinalCta() {
  return (
    // bg-surface-2 (was bg-black, remapped): the footer is the same surface and
    // sits flush beneath this on the homepage, so the two read as one closing
    // block instead of grey / a strip of paper / grey.
    <section className="relative left-1/2 right-1/2 mt-14 -mx-[50vw] w-screen border-t border-gold/30 bg-surface-2 py-12 sm:mt-20 sm:py-16">
      <div className="mx-auto max-w-[1120px] px-5 text-center sm:px-6">
        <p className="text-[11px] uppercase tracking-[0.1em] text-gold">Your next customer is searching right now</p>
        <h2 className="mx-auto mt-5 max-w-[760px] font-display text-[32px] font-bold leading-[1.05] tracking-[-0.02em] text-ink sm:text-[48px]">
          Make sure the answer is you.
        </h2>
        <p className="mx-auto mt-5 max-w-[560px] text-[16px] leading-[1.6] text-ink-2">
          Complete the free one-minute form, then open your report. No card or account needed.
          {/* Desktop only: this sentence describes the Start button, which
              phones don't show here (the sticky bar carries it). */}
          <span className="hidden sm:inline">
            {' '}Or start today: the complete system with your website built in — {PLAN.price}{PLAN.period} plus a one-time setup from $497.
          </span>
        </p>
        <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <a
            href="/growth-score"
            className={`${GOLD_CTA} px-8 py-3`}
          >
            Get my free Growth Score <span aria-hidden className="transition-transform group-hover:translate-x-0.5">→</span>
          </a>
          {/* Desktop only: the sticky bar carries "Start" on phones, one
              thumb-width below this exact button. */}
          <a
            href={START}
            className="hidden min-h-[56px] items-center justify-center rounded-lg border border-gold/35 px-8 py-3 text-[14px] font-semibold uppercase tracking-[0.06em] text-gold transition-colors hover:border-gold/70 hover:bg-gold/[0.08] sm:inline-flex"
          >
            Start now — {PLAN.price}{PLAN.period}
          </a>
        </div>
        <p className="mt-5 text-[13px] text-ink-3">
          Prefer to talk first?{' '}
          <a href="/book" className="font-semibold text-gold underline decoration-gold/40 underline-offset-4 hover:decoration-gold">Book a free Growth Call →</a>
        </p>
      </div>
    </section>
  );
}

/* ── shared: section header with hanging index number ────────────────────── */
/**
 * Section label. Deliberately NOT numbered: "01 —— THE PROBLEM" in a
 * letterspaced mono face reads like a source file, and the audience is a
 * contractor on a phone, not a developer. A gold dot and a plainly readable
 * label carry the same structure without the terminal costume.
 */
function SectionHead({ kicker }: { kicker: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <PawMark className="shrink-0 text-gold" />
      <span className="text-[14px] font-semibold text-gold sm:text-[15px]">{kicker}</span>
    </div>
  );
}
