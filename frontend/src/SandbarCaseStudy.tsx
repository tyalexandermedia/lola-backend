/// <reference types="vite/client" />
/**
 * /case-studies/sandbar — the proof story.
 *
 * Constraint: ONLY claims already in production elsewhere on the site (so
 * the lola-auditor's no-fake-stats rule holds). New numbers stay out until
 * the live ranking tracker for Sandbar has enough history to publish.
 *
 * What this page does: tells the story behind those existing claims in a
 * Sterling-Sky-style published case study format — the methodology applied,
 * the timeline, what the work actually looked like. Earns trust + indexes
 * for "sandbar soft wash" branded queries + the proof play competitors
 * with sales-only "case studies" can't match.
 */

import { useEffect } from 'react';
import { useReveal } from './lib/useReveal';
import { SITE_ORIGIN, usePageMeta } from './lib/seo';
import { track } from './analytics';
import BeforeAfterSlider from './BeforeAfterSlider';
import { SANDBAR_JOBS } from './lib/sandbarJobs';
import { startHref } from './lib/checkout';
import { PLAN } from './lib/pricing';

export default function SandbarCaseStudy() {
  usePageMeta('/case-studies/sandbar');
  useReveal();
  useEffect(() => {
    if (typeof document === 'undefined') return;

    const blocks: object[] = [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Sandbar Soft Wash — Local Visibility Case Study',
        description: 'How Coach Ty Leads rebuilt local visibility for Sandbar Soft Wash in Holiday, FL — 20 paid jobs, $15,109 in paid work since Sep 29.',
        author: { '@type': 'Person', '@id': `${SITE_ORIGIN}/#coach-ty`, name: 'Ty Alexander Traufield' },
        publisher: { '@id': `${SITE_ORIGIN}/#business` },
        about: 'Sandbar Soft Wash',
        mentions: [
          { '@type': 'LocalBusiness', name: 'Sandbar Soft Wash', url: 'https://www.sandbarsoftwash.com', address: { '@type': 'PostalAddress', addressLocality: 'Holiday', addressRegion: 'FL', addressCountry: 'US' } },
        ],
        url: `${SITE_ORIGIN}/case-studies/sandbar`,
        inLanguage: 'en-US',
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_ORIGIN}/` },
          { '@type': 'ListItem', position: 2, name: 'Case Studies', item: `${SITE_ORIGIN}/case-studies` },
          { '@type': 'ListItem', position: 3, name: 'Sandbar Soft Wash', item: `${SITE_ORIGIN}/case-studies/sandbar` },
        ],
      },
    ];
    const tags = blocks.map((b) => {
      const t = document.createElement('script');
      t.type = 'application/ld+json';
      t.dataset.lola = 'case-study';
      t.textContent = JSON.stringify(b);
      document.head.appendChild(t);
      return t;
    });

    track('case_study_viewed', { slug: 'sandbar' });

    return () => {
      tags.forEach((t) => t.parentNode?.removeChild(t));
    };
  }, []);

  return (
    <main className="flex flex-1 flex-col">
      {/* ── HERO ───────────────────────────────────────────── */}
      <section className="animate-slide-up relative pt-2 sm:pt-6">
        {/* Ambient aurora — shared premium glow across all page heroes. */}
        <div
          aria-hidden
          className="animate-aurora pointer-events-none absolute left-1/2 top-[-10%] -z-10 h-[600px] w-[min(1000px,124vw)] -translate-x-1/2 blur-[64px]"
          style={{
            background:
              'radial-gradient(38% 50% at 22% 12%, rgba(111,155,255,0.12), transparent 70%), radial-gradient(46% 56% at 82% 6%, rgba(212,175,55,0.20), transparent 70%), radial-gradient(42% 46% at 56% 36%, rgba(165,96,231,0.10), transparent 70%)',
          }}
        />

        <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-gold">
          Case Study · Holiday, FL · Pressure Washing
        </p>
        <h1
          className="mt-4 font-bold leading-[1.05] tracking-[-0.02em] text-white"
          style={{ fontSize: 'clamp(2.25rem, 5vw, 4rem)' }}
        >
          Sandbar Soft Wash —{' '}
          <span className="bg-gradient-to-br from-gold-hi via-gold-bright to-gold bg-clip-text text-transparent">
            the first business Ty did this for
          </span>
          .
        </h1>
        <p className="mt-5 max-w-[720px] text-[16px] leading-[1.6] text-ink-2 sm:text-[18px]">
          Sandbar is a 15+ year pressure-washing business in Holiday, FL, Trident Master Certified for pavers. Great
          work, dialed crew, near-invisible on Google. Here&apos;s what Ty did for them
          while they stayed on the job. See the live site at{' '}
          <a href="https://www.sandbarsoftwash.com" target="_blank" rel="noreferrer" className="text-gold underline-offset-2 hover:underline">sandbarsoftwash.com</a>.
        </p>

        {/* Stat bar — verifiable business facts + the live tracker only.
            Ranking-result numbers stay OFF this page until the measurement
            doc has real day-0 → day-30 snapshots to cite (D-014). */}
        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          {[
            { v: '20', l: 'paid jobs since Sep 29' },
            { v: '$15,109', l: 'paid work, counted in their CRM' },
            { v: '20+', l: 'cities served' },
            { v: '15+', l: 'years in business' },
          ].map((s) => (
            <div key={s.l} className="rounded-[12px] border border-gold/20 bg-white/[0.02] p-5">
              <p className="bg-gradient-to-br from-gold-hi via-gold-bright to-gold bg-clip-text text-[28px] font-extrabold leading-none tracking-[-0.02em] text-transparent sm:text-[34px]">
                {s.v}
              </p>
              <p className="mt-3 text-[12px] uppercase tracking-[0.18em] text-ink-2 sm:text-[13px]">
                {s.l}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* ── THE CLIENT ─────────────────────────────────────── */}
      <section className="mt-14 sm:mt-20">
        <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-gold">
          The client
        </p>
        <h2
          className="mt-3 font-bold leading-[1.1] tracking-[-0.02em] text-white"
          style={{ fontSize: 'clamp(1.6rem, 3.2vw, 2.25rem)' }}
        >
          15 years of great work. Almost zero Google.
        </h2>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
          <div className="rounded-[14px] border border-white/[0.08] bg-white/[0.02] p-5 sm:p-6">
            <p className="text-[12px] font-bold uppercase tracking-[0.18em] text-ink-3">
              Who they are
            </p>
            <ul className="mt-3 flex flex-col gap-2.5 text-[14px] leading-[1.55] text-ink-2 sm:text-[15px]">
              <li className="flex items-start gap-2"><span aria-hidden className="mt-1 text-gold">→</span><span>Family-owned soft wash + pressure washing operation in Holiday, FL</span></li>
              <li className="flex items-start gap-2"><span aria-hidden className="mt-1 text-gold">→</span><span>Trident Master Certified for pavers · eco-friendly chemicals · fully insured</span></li>
              <li className="flex items-start gap-2"><span aria-hidden className="mt-1 text-gold">→</span><span>The first business Ty did this for</span></li>
              <li className="flex items-start gap-2"><span aria-hidden className="mt-1 text-gold">→</span><span>Service area covers 20+ cities across Tampa Bay + Pinellas County</span></li>
            </ul>
          </div>

          <div className="rounded-[14px] border border-gold/25 bg-gold/[0.04] p-5 sm:p-6">
            <p className="text-[12px] font-bold uppercase tracking-[0.18em] text-gold">
              What was leaking
            </p>
            <ul className="mt-3 flex flex-col gap-2.5 text-[14px] leading-[1.55] text-white sm:text-[15px]">
              <li className="flex items-start gap-2"><span aria-hidden className="mt-1 text-gold">→</span><span>Every job came from word of mouth and referrals, almost none from Google</span></li>
              <li className="flex items-start gap-2"><span aria-hidden className="mt-1 text-gold">→</span><span>A bare Google profile: few categories, few photos, no posts</span></li>
              <li className="flex items-start gap-2"><span aria-hidden className="mt-1 text-gold">→</span><span>Name, address and phone didn&apos;t match across the directories Google checks</span></li>
              <li className="flex items-start gap-2"><span aria-hidden className="mt-1 text-gold">→</span><span>The website never told Google or AI, in a form they can read, what the business was</span></li>
            </ul>
          </div>
        </div>
      </section>

      {/* ── THE PLAYBOOK ──────────────────────────────────── */}
      <section className="mt-14 sm:mt-20">
        <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-gold">
          What Ty did for them
        </p>
        <h2
          className="mt-3 font-bold leading-[1.1] tracking-[-0.02em] text-white"
          style={{ fontSize: 'clamp(1.6rem, 3.2vw, 2.25rem)' }}
        >
          The first 30 days, step by step.
        </h2>

        <div className="mt-8 flex flex-col gap-5">
          {[
            {
              w: 'Week 1',
              h: 'Rebuilt their Google profile',
              body: 'Ran a Growth Score to see what was wrong. Rebuilt the Google profile: the right categories, the full service list, hours, photos and first posts. Then found every listing with the wrong name, address or phone.',
              moves: ['Growth Score run', 'Categories and services rebuilt', 'Photos added', 'Wrong listings found'],
            },
            {
              w: 'Week 2',
              h: 'Fixed the listings and the website',
              body: 'Corrected the name, address and phone on the top 10 directories for soft washing and pressure washing. Set up the website so Google and AI can read what the business does and where, and rewrote the page titles to match what people nearby search for.',
              moves: ['Top 10 directories corrected', 'Business details readable by Google and AI', 'Page titles rewritten for local searches'],
            },
            {
              w: 'Week 3',
              h: 'Set up the review requests',
              body: 'Set it up so customers get asked for a review after the job without anyone having to remember. Started checking what AI says when someone asks for the "best pressure washer in Palm Harbor."',
              moves: ['Customers asked for reviews after the job', 'AI answers checked on 6 searches'],
            },
            {
              w: 'Ongoing',
              h: 'Still running it',
              body: 'Ty didn’t hand over a login and leave. He put their prices online so customers can price the job by address, pick a day and prepay, and he still runs the site and the follow-up.',
              moves: ['Prices online by address', 'Missed calls texted back', 'Review requests after jobs', 'Paid jobs counted in their CRM'],
            },
          ].map((p) => (
            <div key={p.w} className="rounded-[14px] border border-white/[0.08] bg-white/[0.02] p-5 sm:p-7">
              <div className="flex flex-wrap items-baseline gap-3">
                <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-gold/70">{p.w}</p>
                <h3 className="text-[20px] font-bold text-white sm:text-[22px]">{p.h}</h3>
              </div>
              <p className="mt-3 text-[14px] leading-[1.6] text-ink-2 sm:text-[15px]">
                {p.body}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {p.moves.map((m) => (
                  <span
                    key={m}
                    className="inline-flex items-center rounded-full border border-gold/25 bg-gold/[0.05] px-3 py-1 text-[11px] font-medium text-gold"
                  >
                    {m}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── THE RESULT ────────────────────────────────────── */}
      <section className="mt-14 rounded-2xl border border-gold/40 bg-gradient-to-br from-gold/[0.08] via-transparent to-transparent p-6 sm:mt-20 sm:p-8">
        <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-gold">
          The result
        </p>
        <h2
          className="mt-3 font-bold leading-[1.1] tracking-[-0.02em] text-white"
          style={{ fontSize: 'clamp(1.6rem, 3.2vw, 2.25rem)' }}
        >
          The same work you&apos;d get.
        </h2>
        <p className="mt-4 max-w-[720px] text-[15px] leading-[1.6] text-ink-2 sm:text-[16px]">
          What we promised at the start of the engagement: <span className="text-white font-semibold">visibility, clicks, calls,
          form fills.</span> What the first month built: a Google Business Profile that
          finally looks like a 15-year operation, matching listings, business details Google and AI
          can actually read, and a site with prices on it that turns visits into booked
          jobs. Since Sep 29 that has come to 20 paid jobs worth $15,109, counted in
          Sandbar&apos;s own CRM. All 20 came through the quote page on the website, three of them from past customers. Closing the leads is still on
          the crew — that&apos;s the craft, and they&apos;re great at it.
        </p>
      </section>

      {/* ── REAL JOBS (before/after) ──────────────────────── */}
      {/* Auto-hides while the manifest is empty — only real Sandbar job
          photos ever render here (no stock, no third-party watermarks). */}
      {SANDBAR_JOBS.length > 0 && (
        <section className="mt-14 sm:mt-20">
          <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-gold">
            The craft itself
          </p>
          <h2
            className="mt-3 font-bold leading-[1.1] tracking-[-0.02em] text-white"
            style={{ fontSize: 'clamp(1.6rem, 3.2vw, 2.25rem)' }}
          >
            Real jobs. Drag to see the difference.
          </h2>
          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2">
            {SANDBAR_JOBS.map((j) => (
              <figure key={j.before}>
                <BeforeAfterSlider before={j.before} after={j.after} alt={j.alt} />
                <figcaption className="mt-2.5 text-[12px] uppercase tracking-[0.14em] text-ink-3">
                  {j.label}
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      {/* ── SEE IT LIVE ───────────────────────────────────── */}
      {/* ── HONESTY NOTE ──────────────────────────────────── */}
      <section className="mt-6 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-6 sm:p-7">
        <p className="text-[12px] font-bold uppercase tracking-[0.18em] text-ink-3">
          Honest fine print
        </p>
        <p className="mt-3 text-[14px] leading-[1.6] text-ink-2 sm:text-[15px]">
          Sandbar was the first business Ty did this for. We
          built and tested everything there before offering it to anyone else. The numbers on this page are facts about the business itself (20+ cities,
          15+ years) and the 20 paid jobs worth $15,109 counted in Sandbar&apos;s own CRM since
          Sep 29. Ranking and review results stay off this page until we have
          before-and-after snapshots to show.
        </p>
      </section>

      {/* ── CTA ───────────────────────────────────────────── */}
      <section className="mt-12 rounded-3xl border border-gold/40 bg-gradient-to-br from-gold/[0.10] via-gold-deep/[0.05] to-gold/[0.16] p-7 text-center shadow-[0_0_44px_rgba(212,175,55,0.15)] sm:mt-16 sm:p-12">
        <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-gold">
          Your turn
        </p>
        <h2
          className="mt-4 font-bold leading-[1.1] tracking-[-0.02em] text-white"
          style={{ fontSize: 'clamp(1.75rem, 4vw, 2.75rem)' }}
        >
          Want this done for your business?
        </h2>
        <p className="mx-auto mt-4 max-w-[560px] text-[15px] leading-[1.55] text-ink-2 sm:text-[16px]">
          Get your free Growth Score to see what needs fixing. Then Ty does the work,
          the same way he did it for Sandbar.
        </p>
        <div className="mt-7 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
          <a
            href="/growth-score"
            className="inline-flex h-14 items-center justify-center gap-2 rounded-[12px] bg-gradient-to-r from-gold via-gold-bright to-gold bg-[length:200%_100%] bg-left px-7 text-[14px] font-bold uppercase tracking-[0.05em] text-on-gold shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_6px_20px_rgba(212,175,55,0.32)] transition-all hover:bg-right hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_10px_32px_rgba(212,175,55,0.55)] sm:h-16 sm:text-[15px]"
          >
            Get my free Growth Score →
          </a>
          <a
            href={startHref()}
            className="inline-flex h-14 items-center justify-center gap-2 rounded-[12px] border border-white/[0.15] bg-white/[0.02] px-7 text-[14px] font-semibold uppercase tracking-[0.05em] text-gold transition hover:border-gold/40 hover:bg-gold/[0.06] sm:h-16 sm:text-[15px]"
          >
            {PLAN.cta} — {PLAN.price}{PLAN.period}
          </a>
        </div>
      </section>

      <div className="mt-12 pb-10 text-center text-[12px] leading-[1.6] text-ink-4 sm:mt-16">
        <p>Ty Alexander Media · Tampa Bay</p>
        <p className="mt-1">© 2026 · Coach Ty Leads · Tampa Bay</p>
      </div>
    </main>
  );
}
