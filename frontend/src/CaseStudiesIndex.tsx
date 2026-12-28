/// <reference types="vite/client" />
/**
 * /case-studies — index page listing all published Lola case studies.
 *
 * Currently 1 published (Sandbar), 2 placeholders honestly framed as "coming
 * soon." This page is the SEO + trust anchor — internal-link target for
 * /sandbar, gives the homepage somewhere to send "see proof" traffic, and
 * signals the case-study slot for future publishes.
 *
 * No fake "Coming soon — Brand X" placeholders. Either we have a real client
 * with a public-shareable story, or we frame the slot honestly without
 * naming a client that hasn't agreed to be public.
 */

import { useEffect } from 'react';
import { useReveal } from './lib/useReveal';
import { track } from './analytics';
import { SITE_ORIGIN, usePageMeta } from './lib/seo';

// D-014 released 2026-08-20 (see App.tsx): the Sandbar case study is published,
// so its card shows by default, matching the route. Set
// VITE_SHOW_SANDBAR_CASE_STUDY=false to pull the card and page together.
const SHOW_SANDBAR_CASE_STUDY =
  (import.meta.env.VITE_SHOW_SANDBAR_CASE_STUDY as string | undefined) !== 'false';

export default function CaseStudiesIndex() {
  usePageMeta('/case-studies');
  useReveal();
  useEffect(() => {
    if (typeof document === 'undefined') return;

    const block = {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'Coach Ty Leads — Case Studies',
      url: `${SITE_ORIGIN}/case-studies`,
      mainEntity: {
        '@type': 'ItemList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            url: `${SITE_ORIGIN}/case-studies/sandbar`,
            name: 'Sandbar Soft Wash — Holiday, FL',
          },
        ],
      },
    };
    const tag = document.createElement('script');
    tag.type = 'application/ld+json';
    tag.dataset.lola = 'case-studies-index';
    tag.textContent = JSON.stringify(block);
    document.head.appendChild(tag);

    track('case_studies_index_viewed');

    return () => {
      tag.parentNode?.removeChild(tag);
    };
  }, []);

  return (
    <main className="flex flex-1 flex-col">
      {/* ── HERO ───────────────────────────────────────────── */}
      <section className="pt-2 sm:pt-6">
        <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-gold">
          Case Studies · Real Wins
        </p>
        <h1
          className="mt-4 font-bold leading-[1.05] tracking-[-0.02em] text-white"
          style={{ fontSize: 'clamp(2.25rem, 5vw, 4rem)' }}
        >
          The{' '}
          <span className="bg-gradient-to-br from-gold-hi via-gold-bright to-gold bg-clip-text text-transparent">
            proof
          </span>{' '}
          file.
        </h1>
        <p className="mt-5 max-w-[720px] text-[16px] leading-[1.6] text-ink-2 sm:text-[18px]">
          Each case study uses only claims we already publish elsewhere on the site —
          no fabricated metrics. Every result says when it was counted
          and where the number came from.
        </p>
      </section>

      {/* ── PUBLISHED ─────────────────────────────────────── */}
      <section className="mt-12 sm:mt-16">
        <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-gold">
          Published
        </p>
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
          {SHOW_SANDBAR_CASE_STUDY && (
            <a
              href="/case-studies/sandbar"
              onClick={() => track('case_studies_card_clicked', { slug: 'sandbar' })}
              className="group relative flex flex-col rounded-[14px] border border-gold/30 bg-gradient-to-br from-surface via-surface to-[#15110A] p-6 shadow-[0_0_28px_rgba(212,175,55,0.10)] transition-all hover:-translate-y-1 hover:border-gold/60 hover:shadow-[0_0_44px_rgba(212,175,55,0.22)] sm:p-7"
            >
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-gold">
                Pressure Washing · Holiday, FL
              </p>
              <h2 className="mt-3 text-[24px] font-bold tracking-[-0.01em] text-white sm:text-[28px]">
                Sandbar Soft Wash
              </h2>
              <p className="mt-3 flex-1 text-[14px] leading-[1.6] text-ink-2 sm:text-[15px]">
                The original proof story — a 15+ year soft-wash business in
                Holiday, FL, and the first one Ty did this for. 20 paid jobs, $15,109 in
                paid work since Sep 29.
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-gold/30 bg-gold/[0.08] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-gold">
                  20 paid jobs · $15,109
                </span>
                <span className="rounded-full border border-gold/30 bg-gold/[0.08] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-gold">
                  20+ cities
                </span>
                <span className="rounded-full border border-gold/30 bg-gold/[0.08] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-gold">
                  15+ years
                </span>
              </div>
              <p className="mt-5 text-[13px] font-bold uppercase tracking-[0.06em] text-gold transition group-hover:translate-x-1">
                Read the case study →
              </p>
            </a>
          )}

          {/* Honest placeholder card — we're explicit it's coming, no
              fake business names or fabricated numbers. */}
          <div className="flex flex-col rounded-[14px] border border-dashed border-white/[0.10] bg-white/[0.01] p-6 sm:p-7">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-ink-3">
              Next publish — coming
            </p>
            <h2 className="mt-3 text-[24px] font-bold tracking-[-0.01em] text-ink-3 sm:text-[28px]">
              Your business?
            </h2>
            <p className="mt-3 flex-1 text-[14px] leading-[1.6] text-ink-3 sm:text-[15px]">
              When a client agrees to go public, this is where their story lands.
              Real numbers and what got done,
              week by week. Want to be next?
            </p>
            <a
              href="/growth-score"
              className="mt-5 inline-flex h-11 items-center justify-center gap-2 self-start rounded-[10px] border border-gold/40 bg-white/[0.02] px-5 text-[12px] font-bold uppercase tracking-[0.06em] text-gold transition hover:border-gold/70 hover:bg-gold/[0.08]"
            >
              Get my free Growth Score →
            </a>
          </div>
        </div>
      </section>

      {/* ── HOW WE WRITE THESE ─────────────────────────── */}
      <section className="mt-14 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-6 sm:mt-20 sm:p-8">
        <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-gold">
          How we write these
        </p>
        <h2
          className="mt-3 font-bold leading-[1.1] tracking-[-0.02em] text-white"
          style={{ fontSize: 'clamp(1.5rem, 3vw, 2rem)' }}
        >
          The rules.
        </h2>
        <ul className="mt-5 flex flex-col gap-3 text-[14px] leading-[1.6] text-ink-2 sm:text-[15px]">
          <li className="flex items-start gap-3">
            <span aria-hidden className="mt-1 text-gold">→</span>
            <span>
              <span className="font-semibold text-white">No fabricated metrics.</span>{' '}
              Every number in a case study comes from a claim we already make
              elsewhere on the site or the client&apos;s own records.
            </span>
          </li>
          <li className="flex items-start gap-3">
            <span aria-hidden className="mt-1 text-gold">→</span>
            <span>
              <span className="font-semibold text-white">Client written consent.</span>{' '}
              We don&apos;t name a client publicly until they&apos;ve agreed in writing.
            </span>
          </li>
          <li className="flex items-start gap-3">
            <span aria-hidden className="mt-1 text-gold">→</span>
            <span>
              <span className="font-semibold text-white">Where it started.</span>{' '}
              Sandbar was the first business Ty did this for, and the case study says so
              up front.
            </span>
          </li>
          <li className="flex items-start gap-3">
            <span aria-hidden className="mt-1 text-gold">→</span>
            <span>
              <span className="font-semibold text-white">Dated results.</span>{' '}
              Each result says when it was counted and whose records it came from. No
              before-and-after we can&apos;t show.
            </span>
          </li>
        </ul>
      </section>

      <div className="mt-12 pb-10 text-center text-[12px] leading-[1.6] text-ink-4 sm:mt-16">
        <p>Ty Alexander Media · Tampa Bay</p>
        <p className="mt-1">© 2026 · Coach Ty Leads · Tampa Bay</p>
      </div>
    </main>
  );
}
