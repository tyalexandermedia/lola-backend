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
import JobWorth from './JobWorth';
import { usePageMeta } from './lib/seo';
import { useReveal } from './lib/useReveal';
import { useEffect, useRef, useState } from 'react';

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
      <CheckMe />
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
          <div className="animate-slide-up lg:order-1">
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
              You do the jobs. I run the{' '}
              <span className="text-[#F4D47C]">marketing that brings them in.</span>
            </h1>

            <p className="mt-5 max-w-[540px] text-[16.5px] leading-[1.55] text-[#C9CED8] sm:text-[18.5px]">
              I build you more ways to get found, so more people nearby ask you for a price. Your website, your prices online, your Google profile, and a text back when you miss a call.{' '}
              <span className="font-semibold text-[#FFFFFF]">You don&apos;t set up, learn or manage any of it.</span>
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
              <a
                id="hero-cta"
                href="/price"
                onClick={cta('hero', 'price')}
                className={`${GOLD_CTA} w-full whitespace-nowrap px-7 py-3 sm:w-auto`}
              >
                Get my price
                <span aria-hidden className="transition-transform group-hover:translate-x-0.5">→</span>
              </a>
              <a
                href="#book"
                onClick={cta('hero', 'book')}
                className="text-center text-[14.5px] font-semibold text-[#F4D47C] underline decoration-[#F4D47C]/35 underline-offset-[6px] hover:decoration-[#F4D47C]"
              >
                or book a free 20-minute call
              </a>
            </div>

            <p className="mt-4 text-[14px] text-[#AEB5C2]">
              <span className="font-semibold text-[#FFFFFF]">From {FROM_MONTHLY}{PLAN.period}</span>
              {' '}plus setup from {PLAN_GROWTH.oneTime.amount}. {TERM_LINE}
            </p>
          </div>

          {/* THE 60-SECOND VIDEO — under the top buttons on a phone, full width
              under both columns on a desktop. */}
          <div className="lg:order-3 lg:col-span-2">
            <HomeVideo />
          </div>

          {/* RIGHT — try it */}
          <div className="animate-slide-up lg:order-2">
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
            pick a day and can prepay. All 20 jobs above came through that page. I built it and I run it.
          </p>
          <a href="/case-studies/sandbar" onClick={cta('proof', 'case_study')} className={`${LINK} mt-6 inline-block text-[15px]`}>
            What I did for Sandbar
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

/** Small line icons for the four offer groups, in the order of WHAT_YOU_GET. */
const OFFER_ICONS: ReadonlyArray<JSX.Element> = [
  // website
  <svg key="w" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5"><rect x="3" y="4" width="18" height="16" rx="2.5" /><path d="M3 9h18" /><path d="M7 6.5h.01M10 6.5h.01" /></svg>,
  // instant price
  <svg key="p" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5"><path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" /></svg>,
  // follow-up
  <svg key="f" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1 1 21 12Z" /></svg>,
  // run every month
  <svg key="m" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5"><path d="M20 12a8 8 0 1 1-2.3-5.7" /><path d="M20 4v4h-4" /></svg>,
];

function OfferSection() {
  return (
    // Full-bleed dark band, the hero's look returning for the one thing we sell.
    <section
      id="offer"
      className="relative left-1/2 right-1/2 -mx-[50vw] mt-16 w-screen scroll-mt-16 overflow-hidden qm-night py-14 sm:mt-28 sm:py-20"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.06] [background-image:linear-gradient(#fff_1px,transparent_1px),linear-gradient(90deg,#fff_1px,transparent_1px)] [background-size:44px_44px]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -left-40 top-1/3 h-[560px] w-[560px] rounded-full bg-[radial-gradient(circle,rgba(244,212,124,0.16)_0%,transparent_65%)] blur-2xl"
      />

      <div className="relative mx-auto w-full max-w-[960px] px-4 sm:px-6">
        <p className="text-[11.5px] font-semibold uppercase tracking-[0.18em] text-[#F4D47C]">What I do for you</p>
        <h2 className="mt-3 text-balance font-display text-[32px] font-bold leading-[1.05] tracking-[-0.03em] text-[#FFFFFF] sm:text-[46px]">
          One offer: <span className="text-[#F4D47C]">the same work I do for Sandbar.</span>
        </h2>
        <p className="mt-4 max-w-[560px] text-[16.5px] leading-[1.6] text-[#C9CED8] sm:text-[18px]">
          The point is more chances to quote. I build it, then I run it every month. When something needs to change, you text me and I do it.
        </p>

        <div className="mt-9 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
          {WHAT_YOU_GET.map((g, i) => (
            <div
              key={g.group}
              className="group/tile relative rounded-2xl border border-[#262B36] qm-panel p-5 transition duration-300 hover:-translate-y-0.5 hover:border-[#F4D47C]/45 sm:p-6"
            >
              <div className="flex items-center gap-3">
                <span
                  aria-hidden
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#F4D47C]/30 bg-[#F4D47C]/10 text-[#F4D47C]"
                >
                  {OFFER_ICONS[i]}
                </span>
                <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-[#F4D47C]">{g.group}</p>
                <span aria-hidden className="ml-auto font-display text-[13px] font-bold text-[#3A4050]">
                  0{i + 1}
                </span>
              </div>
              <ul className="mt-4 space-y-2.5">
                {g.rows.map((r) => (
                  <li key={r.item} className="flex items-start gap-3">
                    <span
                      aria-hidden
                      className="mt-[3px] flex h-[20px] w-[20px] shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-gold-bright to-gold text-[11px] font-bold text-on-gold"
                    >
                      ✓
                    </span>
                    <span>
                      <span className="block text-[16px] font-semibold leading-[1.4] text-[#FFFFFF]">{r.item}</span>
                      {/* Detail lines show on laptops; phones get the item names only. */}
                      <span className="mt-0.5 hidden text-[14.5px] leading-[1.5] text-[#9AA2B1] sm:block">{r.detail}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Price card with a gold edge, and the owner's own numbers beside it */}
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="rounded-2xl bg-gradient-to-br from-[#F4D47C]/70 via-[#F4D47C]/15 to-[#F4D47C]/60 p-px">
          <div className="flex h-full flex-col justify-between rounded-[15px] qm-night px-5 py-7 sm:px-8 sm:py-8">
            <div>
              <p className="font-display text-[46px] font-bold leading-none tracking-[-0.035em] text-[#FFFFFF] sm:text-[56px]">
                <span className="mr-1 text-[0.36em] font-semibold tracking-normal text-[#AEB5C2]">from</span>
                <span className="bg-gradient-to-r from-[#F4D47C] via-[#FFF1C2] to-[#D4AF37] bg-clip-text text-transparent">
                  {FROM_MONTHLY}
                </span>
                <span className="text-[0.4em] font-semibold tracking-normal text-[#AEB5C2]">{PLAN.period}</span>
              </p>
              <p className="mt-4 text-[15px] leading-[1.6] text-[#C9CED8]">
                Plus a one-time setup from {PLAN_GROWTH.oneTime.amount}. {TERM_LINE}
              </p>
              <p className="mt-3 text-[15px] font-semibold leading-[1.5] text-[#F4D47C]">
                Sandbar&apos;s average paid job was ${Math.round(SANDBAR_RESULT.booked / SANDBAR_RESULT.jobs).toLocaleString('en-US')}.
              </p>
              <p className="mt-2 text-[14.5px] leading-[1.6] text-[#9AA2B1]">{GUARANTEE.short}</p>
            </div>
            <div className="mt-7 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:gap-6">
              <a
                href="/price"
                onClick={cta('offer', 'price')}
                className={`${GOLD_CTA} w-full whitespace-nowrap px-8 py-3 sm:w-auto`}
              >
                Get my price
                <span aria-hidden className="transition-transform group-hover:translate-x-0.5">→</span>
              </a>
              <a
                href="#book"
                onClick={cta('offer', 'book')}
                className="text-center text-[14px] font-semibold text-[#F4D47C] underline decoration-[#F4D47C]/35 underline-offset-[6px] hover:decoration-[#F4D47C]"
              >
                or book a free call
              </a>
            </div>
          </div>
        </div>
        <JobWorth />
        </div>
      </div>
    </section>
  );
}

/* ── HOW IT WORKS ── four lines, starting with the call. ─────────────── */
const STEPS: ReadonlyArray<{ title: string; body: string }> = [
  { title: 'See your price, then talk to me.', body: 'Get your price online, then a free 20-minute call where we look at your site and Google profile together.' },
  { title: 'We agree what I’ll do.', body: 'In writing, before you pay for anything.' },
  { title: 'You send me the basics.', body: 'Your services and prices, your towns, your logo and a few job photos.' },
  { title: 'I build it, then run it.', body: 'You look over a preview first. Once it’s live, customers can see your prices and missed calls get a text back. Then I run it every month.' },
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

/* ── CHECK ME ── for the owner an agency has burned before. Every line is a
   term already published on /price, /pricing or /book; add nothing new here. */
const CHECKS: ReadonlyArray<{ title: string; body: string }> = [
  { title: 'It’s in writing before you pay.', body: 'What I’ll build and what I’ll do each month. If I don’t finish what we agreed for launch, I keep working at no extra management charge until it’s done.' },
  { title: 'You can check my work.', body: 'You see every lead and booked job, and you get a report each month in plain English.' },
  { title: 'The website is yours.', body: 'If you leave, I hand you the site and the domain.' },
  { title: 'No long contract.', body: '90 days, then month to month.' },
  { title: 'I don’t work for your competitor.', body: 'One client per trade, per area.' },
  { title: 'I won’t promise you a number of leads.', body: 'Nobody honestly can. I promise the work gets done.' },
];

function CheckMe() {
  return (
    <section id="check-me" className={`${COL} mt-16 scroll-mt-24 sm:mt-28`}>
      <h2 className={H2}>Been burned by an agency before?</h2>
      <ul className="mt-8">
        {CHECKS.map((c) => (
          <li key={c.title} className="border-t border-ink/12 py-5 text-[17px] leading-[1.6] text-ink-2">
            <span className="font-semibold text-ink">{c.title}</span> {c.body}
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ── FROM TY ── the bio, two sentences and a face. ────────────────────── */
function FromTy() {
  return (
    <section id="founder" className={`${COL} mt-14 scroll-mt-24 sm:mt-20`}>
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
          I'm Ty. I've coached basketball since 2012, and I run your marketing the way I run a
          team: a clear plan, every rep checked. I built this for Sandbar first, and now I build
          it for contractors around Tampa Bay. I answer my own phone and do the work myself.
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


/* ── THE 60-SECOND VIDEO ──────────────────────────────────────────────────
   Dec 29: Ty's 60-second video, results first, one ask (Get my price).
   Two cuts of the same film: an upright one laid out for phones and a wide
   one for computers, picked by screen width when the page loads. Fast on a
   phone: nothing downloads until the video scrolls into view (preload="none"
   plus a poster), then it plays muted and inline. One tap turns the sound on
   and starts it from the top. It never autoplays for people who ask for
   reduced motion or data saving. A button inside a video can't be pressed,
   so the real Get my price button sits right under it. */
const HOME_VIDEO = {
  wide: { src: '/video/coach-ty-leads-wide.mp4', poster: '/video/coach-ty-leads-wide-poster.webp' },
  phone: { src: '/video/coach-ty-leads-phone.mp4', poster: '/video/coach-ty-leads-phone-poster.webp' },
};
const PHONE_QUERY = '(max-width: 767px)';

const HOME_VIDEO_LINES: ReadonlyArray<{ at: string; text: string }> = [
  { at: '0:00', text: 'My first soft wash client got 20 paid jobs, $15,109 in 10 weeks. Counted in their CRM. Every job came through the website I built.' },
  { at: '0:08', text: 'Homeowners want a price tonight, not a callback tomorrow.' },
  { at: '0:12', text: 'On a site I build for you, they pick the job, see your price and book a day. The job lands on your phone.' },
  { at: '0:22', text: "While you're on a roof, missed calls get a text back, every lead goes to your phone, and reviews get asked for." },
  { at: '0:29', text: 'See what yours would cost. Tap Get my price.' },
  { at: '0:35', text: "What's one more job a month worth to you? My first client's average paid job was $755." },
  { at: '0:42', text: "I won't promise a number of leads. I promise the work gets done." },
  { at: '0:50', text: 'You do the jobs. I run the marketing that brings them in. Get my price.' },
];

function HomeVideo() {
  const ref = useRef<HTMLVideoElement>(null);
  const [cut, setCut] = useState<'wide' | 'phone' | null>(null);
  const [sound, setSound] = useState(false);

  useEffect(() => {
    setCut(window.matchMedia?.(PHONE_QUERY).matches ? 'phone' : 'wide');
  }, []);

  useEffect(() => {
    const v = ref.current;
    if (!v || !cut || typeof IntersectionObserver === 'undefined') return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (reduce || saveData) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          v.play().catch(() => { /* autoplay refused: the poster and the sound button stay */ });
        } else if (v.muted) {
          v.pause();
        }
      },
      { threshold: 0.5 },
    );
    io.observe(v);
    return () => io.disconnect();
  }, [cut]);

  function turnSoundOn() {
    const v = ref.current;
    if (!v) return;
    v.muted = false;
    v.loop = false;
    v.currentTime = 0;
    v.controls = true;
    v.play().catch(() => { /* noop */ });
    setSound(true);
    try { track('home_video', { action: 'sound_on', cut: cut || 'unknown' }); } catch { /* noop */ }
  }

  const media = cut ? HOME_VIDEO[cut] : null;

  return (
    <div className="mx-auto w-full max-w-[min(420px,calc(74svh*0.5625))] md:max-w-[960px]">
      <div className="relative aspect-[9/16] overflow-hidden rounded-xl border border-[#F4D47C]/25 bg-black shadow-[0_24px_60px_-20px_rgba(0,0,0,0.8)] md:aspect-video">
        {media && (
          <video
            key={cut || 'none'}
            ref={ref}
            src={media.src}
            poster={media.poster}
            muted
            loop
            playsInline
            preload="none"
            aria-label="Coach Ty Leads in 60 seconds: how the website gets soft wash owners paid jobs"
            className="block h-full w-full bg-black object-cover"
          />
        )}
        {!sound && media && (
          <button
            type="button"
            onClick={turnSoundOn}
            className="absolute right-3 top-3 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-black/75 px-4 text-[13.5px] font-semibold text-[#FFFFFF] ring-1 ring-[#F4D47C]/50 backdrop-blur transition hover:bg-black/90 md:bottom-4 md:left-4 md:right-auto md:top-auto"
          >
            <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="#F4D47C" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5z" /><path d="M15.5 8.5a5 5 0 0 1 0 7" /><path d="M18.5 5.5a9 9 0 0 1 0 13" /></svg>
            Tap for sound
          </button>
        )}
      </div>

      <div className="mt-5 flex flex-col items-center gap-2">
        <a
          href="/price"
          onClick={cta('video', 'price')}
          className={`${GOLD_CTA} w-full whitespace-nowrap px-7 py-3 sm:w-auto`}
        >
          Get my price
          <span aria-hidden className="transition-transform group-hover:translate-x-0.5">→</span>
        </a>
      </div>

      <details className="mt-4 rounded-xl border border-white/[0.08]">
        <summary className="cursor-pointer list-none px-4 py-3 text-center text-[13px] font-semibold text-[#AEB5C2] transition hover:text-[#FFFFFF]">
          Read what the video says
        </summary>
        <div className="space-y-2.5 border-t border-white/[0.07] px-4 py-4">
          {HOME_VIDEO_LINES.map((l) => (
            <p key={l.at} className="text-[14px] leading-[1.6] text-[#C9CED8]">
              <span className="mr-2 font-mono text-[11px] tabular-nums text-[#8B93A3]">{l.at}</span>
              {l.text}
            </p>
          ))}
        </div>
      </details>
    </div>
  );
}
