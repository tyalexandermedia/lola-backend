/**
 * Coach Ty Leads — marketing homepage at `/`.
 *
 * 2026-12-29: cut to one path. Ty, on the live page: "there's a lot, and it
 * doesn't seem the most clear"; he likes the look and "Get my price". So the
 * page answers five things in order and every gold button goes to /price:
 *
 *   what I do + the video → try it → proof → the one plan and its price →
 *   four folded questions → the button again.
 *
 * What left and where it lives: the full included list is on /price and
 * /pricing, the agency promises are on /pricing, the calendar is on /book. Add
 * nothing here without taking something out.
 *
 * Honesty rules hold: the only result shown is Sandbar's, counted in its own
 * HighLevel account; the Jay Miller line is his public Google review, quoted
 * exactly, with no star rating or review count; the demo shows SAMPLE prices
 * for a made-up company and never Sandbar's. No number of leads is promised.
 */

import { FOUNDER } from './lib/lola';

import AnswerBlock from './AnswerBlock';
import { HOME_QA } from './lib/pageMeta';
import { PLAN, PLAN_GROWTH } from './lib/pricing';
import { FROM_MONTHLY, TERM_LINE } from './lib/instantPrice';
import { track } from './analytics';
import HomeVideo from './HomeVideo';
import QuoteMachine from './QuoteMachine';
import { usePageMeta } from './lib/seo';
import { useReveal } from './lib/useReveal';

/** Sandbar's real result, re-counted 2026-12-11: 20 won jobs since Sep 29,
 *  $15,109 in all ($8,602 paid in HighLevel + $6,507 Ty confirmed as paid
 *  outside it, now marked won in its pipeline). Re-count before changing. */
const SANDBAR_RESULT = { jobs: 20, booked: 15109, weeks: 10 };
const AVERAGE_JOB = `$${Math.round(SANDBAR_RESULT.booked / SANDBAR_RESULT.jobs).toLocaleString('en-US')}`;

function cta(location: string, name: string) {
  return () => {
    try { track('home_cta_click', { location, cta: name }); } catch { /* noop */ }
  };
}

const COL = 'mx-auto w-full max-w-[760px]';
/** Full-width dark band; the rest of the page is the warm light ground. */
const BAND = 'relative left-1/2 right-1/2 -mx-[50vw] w-screen overflow-hidden qm-night';
const H2 = 'text-balance font-display text-[32px] font-bold leading-[1.08] tracking-[-0.025em] sm:text-[44px]';

/** The one ask on the page. */
function PriceButton({ id, location, className = '' }: { id: string; location: string; className?: string }) {
  return (
    <a
      id={id}
      href="/price"
      onClick={cta(location, 'price')}
      className={
        'group inline-flex min-h-[58px] items-center justify-center gap-2 whitespace-nowrap rounded-lg px-9 py-3 ' +
        'bg-gradient-to-r from-gold via-gold-bright to-gold bg-[length:200%_100%] bg-left ' +
        'text-[16px] font-bold uppercase tracking-[0.04em] text-on-gold ' +
        'shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_6px_20px_rgba(212,175,55,0.28)] ' +
        `transition-all duration-200 hover:bg-right active:scale-[0.99] ${className}`
      }
    >
      Get my price
      <span aria-hidden className="transition-transform group-hover:translate-x-0.5">→</span>
    </a>
  );
}

function GridTexture() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 opacity-[0.06] [background-image:linear-gradient(#fff_1px,transparent_1px),linear-gradient(90deg,#fff_1px,transparent_1px)] [background-size:44px_44px]"
    />
  );
}

export default function Homepage() {
  usePageMeta('/');
  useReveal();

  return (
    <main className="flex flex-1 flex-col">
      <Hero />
      <Proof />
      <Offer />
      <div className={COL}>
        <AnswerBlock items={HOME_QA} heading="Quick answers" collapsible />
      </div>
      <Close />
    </main>
  );
}

/* ── WHAT I DO, THE VIDEO, AND A TRY OF IT ── */
function Hero() {
  return (
    <section className={`${BAND} -mt-8 pb-16 pt-9 sm:-mt-12 sm:pb-24 sm:pt-16`}>
      <GridTexture />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-40 -top-40 h-[620px] w-[620px] rounded-full bg-[radial-gradient(circle,rgba(244,212,124,0.18)_0%,transparent_65%)] blur-2xl"
      />

      <div className="relative mx-auto max-w-[1080px] px-4 sm:px-6">
        <div className="grid grid-cols-1 gap-9 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:gap-16">
          <div className="animate-slide-up">
            <div className="flex items-center gap-3">
              <img
                src="/images/ty-lola-avatar.jpg"
                alt=""
                width={96}
                height={96}
                loading="eager"
                className="h-11 w-11 shrink-0 rounded-full border border-[#F4D47C]/50 object-cover"
              />
              <p className="text-[15px] font-semibold leading-tight text-[#FFFFFF]">
                {FOUNDER.knownAs}
                <span className="block font-medium text-[#F4D47C]">Marketing for Tampa Bay contractors</span>
              </p>
            </div>

            <h1 className="mt-5 text-balance font-display text-[38px] font-bold leading-[1.0] tracking-[-0.035em] text-[#FFFFFF] sm:text-[56px] lg:text-[64px]">
              You do the jobs. I run the{' '}
              <span className="text-[#F4D47C]">marketing that brings them in.</span>
            </h1>

            <p className="mt-5 max-w-[500px] text-[18px] leading-[1.5] text-[#D5D9E2] sm:text-[20px]">
              I build you a website that shows your price and books the job. Then I run it for you, every month.
            </p>

            <PriceButton id="hero-cta" location="hero" className="mt-7 w-full sm:w-auto" />
            <p className="mt-4 text-[15px] leading-[1.5] text-[#AEB5C2]">
              <span className="font-semibold text-[#FFFFFF]">From {FROM_MONTHLY}{PLAN.period}</span>
              {' '}plus setup from {PLAN_GROWTH.oneTime.amount}. {TERM_LINE}
            </p>
          </div>

          <HomeVideo />
        </div>

        <div className="mt-16 grid grid-cols-1 gap-8 sm:mt-24 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:gap-16">
          <div>
            <h2 className={`${H2} text-[#FFFFFF]`}>
              Try it like <span className="text-[#F4D47C]">your customer would.</span>
            </h2>
            <p className="mt-4 max-w-[460px] text-[18px] leading-[1.55] text-[#D5D9E2]">
              They type an address, see your price and pick a day. You get the job on your phone.
            </p>
          </div>
          <QuoteMachine />
        </div>
      </div>
    </section>
  );
}

/* ── PROOF ── one client's result, their customer's words and the real site. */
function Proof() {
  return (
    <section id="sandbar-results" className="mx-auto w-full max-w-[960px] scroll-mt-20 py-16 sm:py-24">
      <div className="grid grid-cols-1 items-center gap-10 md:grid-cols-[1.3fr_0.7fr] md:gap-16">
        <div>
          <h2 className={`${H2} text-ink`}>
            {SANDBAR_RESULT.jobs} paid jobs. ${SANDBAR_RESULT.booked.toLocaleString('en-US')}. {SANDBAR_RESULT.weeks} weeks.
          </h2>
          <p className="mt-4 max-w-[520px] text-[18px] leading-[1.6] text-ink-2">
            That&apos;s Sandbar Soft Wash in Holiday, FL, counted in their own records. Every job came through the website I built and run.
          </p>
          <blockquote className="mt-8 border-l-[3px] border-gold pl-5">
            <p className="text-[19px] font-medium leading-[1.5] text-ink sm:text-[21px]">
              “The price was very reasonable, and his new online quoting system makes Sandbar Soft Wash
              stand out among its competitors.”
            </p>
            <footer className="mt-3 text-[15px] text-ink-3">Jay Miller, Sandbar customer, on Google</footer>
          </blockquote>
          <a
            href="/case-studies/sandbar"
            onClick={cta('proof', 'case_study')}
            className="mt-6 inline-flex min-h-[44px] items-center text-[16px] font-semibold text-gold underline decoration-gold/35 underline-offset-[6px] transition hover:decoration-gold"
          >
            See what I did for Sandbar
          </a>
        </div>

        <div className="mx-auto w-full max-w-[250px] overflow-hidden rounded-[30px] border-[6px] border-[#16171B] bg-[#16171B] shadow-[0_24px_50px_-24px_rgba(20,20,30,0.4)] md:max-w-[290px]">
          <img
            src="/images/sandbar-live-site.webp"
            alt="Sandbar Soft Wash's live website on a phone: enter your property address, see your instant price"
            width={488}
            height={820}
            loading="lazy"
            className="block aspect-[488/640] w-full rounded-[24px] object-cover object-top"
          />
        </div>
      </div>
    </section>
  );
}

/* ── THE ONE PLAN ── four things, the price, the terms. The full list is on
   /price and /pricing; every line here is on one of them too. */
const WHAT_I_DO: ReadonlyArray<{ title: string; body: string }> = [
  { title: 'Your website, with your prices on it', body: 'Customers see a price and pick a day.' },
  { title: 'Missed calls texted back', body: 'New leads get followed up and sent to your phone.' },
  { title: 'Reviews asked for', body: 'Your customers get a text after the job.' },
  { title: 'Your Google profile kept active', body: 'Posts, photos and updates every month.' },
];

const TERMS: ReadonlyArray<string> = [
  'In writing before you pay',
  'The website is yours, even if you leave',
  'One client per trade, per area',
];

function Offer() {
  return (
    <section id="offer" className={`${BAND} scroll-mt-16 py-16 sm:py-24`}>
      <GridTexture />
      <div className="relative mx-auto grid w-full max-w-[1000px] grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:gap-16">
        <div>
          <h2 className={`${H2} text-[#FFFFFF]`}>
            One plan. <span className="text-[#F4D47C]">I do all of it.</span>
          </h2>
          <ul className="mt-7 space-y-5">
            {WHAT_I_DO.map((w) => (
              <li key={w.title} className="flex items-start gap-4">
                <span
                  aria-hidden
                  className="mt-[3px] flex h-[24px] w-[24px] shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-gold-bright to-gold text-[13px] font-bold text-on-gold"
                >
                  ✓
                </span>
                <p className="text-[17px] leading-[1.45] text-[#C9CED8]">
                  <span className="block text-[19px] font-semibold text-[#FFFFFF]">{w.title}</span>
                  {w.body}
                </p>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl bg-gradient-to-br from-[#F4D47C]/70 via-[#F4D47C]/15 to-[#F4D47C]/60 p-px">
          <div className="rounded-[15px] qm-night px-5 py-8 sm:px-8">
            <p className="font-display text-[52px] font-bold leading-none tracking-[-0.035em] text-[#F4D47C] sm:text-[60px]">
              <span className="mr-1.5 text-[0.34em] font-semibold tracking-normal text-[#AEB5C2]">from</span>
              {FROM_MONTHLY}
              <span className="text-[0.34em] font-semibold tracking-normal text-[#AEB5C2]">{PLAN.period}</span>
            </p>
            <p className="mt-3 text-[16px] leading-[1.55] text-[#D5D9E2]">
              Plus setup from {PLAN_GROWTH.oneTime.amount}, once. {TERM_LINE} Sandbar&apos;s average paid job was {AVERAGE_JOB}.
            </p>
            <PriceButton id="offer-cta" location="offer" className="mt-6 w-full" />
            <ul className="mt-6 space-y-2 text-[15px] leading-[1.45] text-[#C9CED8]">
              {TERMS.map((t) => <li key={t}>{t}</li>)}
            </ul>
            <p className="mt-5 border-t border-white/10 pt-5 text-[16px] font-semibold leading-[1.5] text-[#FFFFFF]">
              I won&apos;t promise a number of leads. I promise the work gets done.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ── THE BUTTON AGAIN ── with the person behind it. The call is still there
   for whoever wants one, on its own page. */
function Close() {
  return (
    <section id="founder" className={`${BAND} mt-16 scroll-mt-14 py-16 text-center sm:mt-24 sm:py-24`}>
      <div className="relative mx-auto max-w-[640px] px-4 sm:px-6">
        <img
          src="/images/ty-coaching-gym.jpg"
          alt="Ty Alexander Traufield, Coach Ty"
          loading="lazy"
          width={360}
          height={450}
          className="mx-auto mb-6 h-[84px] w-[84px] rounded-full object-cover object-top ring-2 ring-[#F4D47C]/60 ring-offset-4 ring-offset-[#0B0D12]"
        />
        <h2 className={`${H2} text-[#FFFFFF]`}>See what yours would cost.</h2>
        <p className="mx-auto mt-4 max-w-[440px] text-[18px] leading-[1.55] text-[#D5D9E2]">
          Five quick questions, no call needed. I&apos;m Ty. I do the work myself and answer my own phone.
        </p>
        <PriceButton id="final-cta" location="close" className="mt-7 w-full sm:w-auto" />
        <p className="mt-6 text-[15px] leading-[1.7] text-[#AEB5C2]">
          Rather talk?{' '}
          <a href="/book" onClick={cta('close', 'book')} className="font-semibold text-[#F4D47C] underline decoration-[#F4D47C]/35 underline-offset-4 hover:decoration-[#F4D47C]">
            Book a free call
          </a>{' '}
          or text{' '}
          <a
            href={`sms:${FOUNDER.phone}?&body=${encodeURIComponent('Hi Ty, I have a question about your service.')}`}
            className="whitespace-nowrap font-semibold text-[#F4D47C] underline decoration-[#F4D47C]/35 underline-offset-4 hover:decoration-[#F4D47C]"
          >
            {FOUNDER.phoneDisplay}
          </a>
        </p>
      </div>
    </section>
  );
}
