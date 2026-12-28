/// <reference types="vite/client" />
/**
 * Growth Score — /growth-score
 *
 * The signature lead magnet for the roadmap model. Same proven pipeline as
 * /grader (POST /audit → route to /r/{audit_id}, the existing SharedReport),
 * re-framed as the LOLA OS **Growth Score**: a 0–100 score across the six
 * roadmap dimensions (Foundation, Growth, Authority, AI Visibility,
 * Reputation, Revenue Tracking).
 *
 * Why it exists: it's the front door of the funnel. The score creates the gap
 * ("you're at 42 — here's the fastest fix"), and from there the owner can do it
 * themselves ($397/month) or have us handle it ($397/month plan).
 *
 * Critical: reuse the audit funnel logic verbatim — only the framing changes.
 */

import { useEffect, useState } from 'react';
import { useReveal } from './lib/useReveal';
import type { BusinessAuditRequest, AuditResult } from './types';
import { API_URL } from './api';
import { track } from './analytics';
import { usePageMeta } from './lib/seo';
import { GROWTH_SCORE_CHECKS, GUARANTEE, PLAN, TIERS } from './lib/pricing';
import { startHref, startSmsHref } from './lib/checkout';
import { HONEYPOT_CLASS, saveSiteLead } from './lib/siteLead';
import { FOUNDER } from './lib/lola';
import AnswerBlock from './AnswerBlock';
import { SITE_ORIGIN, SCORE_QA } from './lib/pageMeta';

const TRADE_TO_SERVICE: Record<string, string> = {
  'Soft Wash / Pressure Wash': 'soft wash',
  Plumber: 'plumbing',
  HVAC: 'hvac',
  Roofer: 'roofing',
  'Pool Services': 'pool service',
};

const BUSINESS_TYPES = [
  { value: 'soft wash', label: '🌊 Pressure Washing' },
  { value: 'plumbing', label: '🔧 Plumbing' },
  { value: 'hvac', label: '❄️ HVAC' },
  { value: 'roofing', label: '🏠 Roofing' },
  { value: 'pool service', label: '🏊 Pool Service' },
  { value: 'other', label: '🛠️ Other local service business' },
] as const;

/** Answers that mean "I don't have a website", which the page invites. */
const noWebsite = (v: string) => /^(none|no|nope|n\/?a|no (web)?site( yet)?)$/i.test(v.trim());

const websiteError = (v: string): string | undefined => {
  const w = v.trim();
  if (noWebsite(w) || (w.length >= 4 && /\./.test(w))) return undefined;
  return "That doesn't look like a URL. No site yet? Type none.";
};

/** A phone or an email is enough to reach someone; both must look right. */
const contactError = (rawPhone: string, rawEmail: string): string | undefined => {
  const phone = rawPhone.trim();
  const email = rawEmail.trim();
  const phoneOk = phone.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '').length === 10;
  const emailOk = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email);
  if (!phone && !email) return 'Add a phone or an email so I can reach you.';
  if (phone && !phoneOk) return 'That phone number needs 10 digits.';
  if (email && !emailOk) return 'That email looks off.';
  return undefined;
};

type Phase = 'idle' | 'scoring' | 'error';
type LookupState = 'idle' | 'searching' | 'found' | 'no_match';

interface Errors {
  business_name?: string;
  city?: string;
  website?: string;
  email?: string;
  phone?: string;
  consent?: string;
}

const SCORING_LINES = [
  'Pulling your Google Business Profile…',
  'Checking available review and contact information…',
  'Checking mobile speed, SEO basics and accessibility…',
  'Checking site safety…',
  'Calculating a score from available signals…',
];

// Maps each dimension to what we actually measure + a short plain-English tag
// for what it gets you. Keeps the marketing honest: the score is built from the
// same audit signals the report already returns.
const DIMENSION_DETAIL: Record<string, { measures: string; stage: string }> = {
  'Business profile match': { measures: 'Confidence that the returned public business listing matches your business', stage: 'Listing match' },
  Reviews: { measures: 'Available Google rating and review count', stage: 'Public reputation' },
  'Mobile speed': { measures: 'Lighthouse mobile performance', stage: 'Website performance' },
  'SEO basics': { measures: 'Lighthouse SEO checks', stage: 'Technical basics' },
  Accessibility: { measures: 'Lighthouse accessibility checks', stage: 'Website usability' },
  'Local contact information': { measures: 'Address and phone presence in returned business data; not a service-area-business eligibility judgment', stage: 'Contact information' },
  'Site safety': { measures: 'Available Safe Browsing response', stage: 'Safety snapshot' },
};

export default function GrowthScore() {
  usePageMeta('/growth-score');
  useReveal();
  const [form, setForm] = useState<BusinessAuditRequest>({
    business_name: '',
    city: '',
    business_type: 'other',
    website: '',
    email: '',
    phone: '',
  });
  const [consent, setConsent] = useState(false);
  const [company, setCompany] = useState(''); // honeypot
  /** True once the lead is in HighLevel, so the error screen can say so. */
  const [leadSaved, setLeadSaved] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [phase, setPhase] = useState<Phase>('idle');
  const [apiError, setApiError] = useState<string | null>(null);
  const [scoringLine, setScoringLine] = useState(SCORING_LINES[0]);
  const [lookup, setLookup] = useState<LookupState>('idle');
  /** Fields the Google lookup answered for them — safe to skip past. */
  const [autofilled, setAutofilled] = useState<Set<string>>(new Set());

  // Pre-fill from URL (?biz=, ?trade=) + localStorage, mirroring /grader so
  // deep-links from the homepage land mid-form with lower drop-off.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const params = new URLSearchParams(window.location.search);
      const biz = params.get('biz');
      const urlTrade = params.get('trade');
      const ls = window.localStorage.getItem('lolaTrade');
      const t = urlTrade || ls || '';
      setForm((p) => ({
        ...p,
        business_name: biz?.trim() || p.business_name,
        business_type: t && TRADE_TO_SERVICE[t] ? TRADE_TO_SERVICE[t] : p.business_type,
      }));
      if (biz && biz.trim().length >= 2) runLookup(biz.trim());
    } catch { /* ignore */ }
  }, []);

  const runLookup = async (bizName: string): Promise<Set<string>> => {
    if (lookup === 'searching') return new Set<string>();
    setLookup('searching');
    try {
      const r = await fetch(`${API_URL}/grader/lookup?name=${encodeURIComponent(bizName)}`);
      if (!r.ok) { setLookup('no_match'); return new Set<string>(); }
      const data = await r.json();
      if (data?.ok && data?.matched) {
        // Compute synchronously from the CURRENT form and return the result.
        // Building this inside a setForm updater looked equivalent but isn't:
        // React runs the updater later, so the set was still empty by the time
        // the caller read it — and the caller's `autofilled` closure would have
        // been a render behind regardless. Returning the value sidesteps both.
        const website = form.website.trim() ? form.website : (data.website || '').trim();
        const city = form.city.trim() ? form.city : extractCity(data.address || '');
        const filled = new Set<string>();
        // Only claim a field is answered if the value would actually pass the
        // same check the step applies — otherwise we'd skip past a bad value.
        if (!form.city.trim() && city.trim().length >= 2) filled.add('city');
        if (!form.website.trim() && website.length >= 4 && /\./.test(website)) filled.add('website');
        setForm((p) => ({ ...p, website: website || p.website, city: city || p.city }));
        setAutofilled(filled);
        setLookup('found');
        track('growth_score_autofill_hit', { filled: [...filled].join(',') });
        return filled;
      }
      setLookup('no_match');
    } catch {
      setLookup('no_match');
    }
    return new Set<string>();
  };

  // SoftwareApplication + HowTo JSON-LD — free-tool rich result + AI-quotable
  // steps. Cleaned on unmount.
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const blocks = [
      {
        '@context': 'https://schema.org',
        '@type': 'Service',
        name: 'Free Growth Score',
        serviceType: 'Website and Google listing check for contractors',
        url: `${SITE_ORIGIN}/growth-score`,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        provider: { '@id': `${SITE_ORIGIN}/#business` },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'HowTo',
        name: 'How the free Growth Score works',
        description: 'Complete a one-minute form for an on-screen snapshot of available website and business checks, plus recommended fixes.',
        totalTime: 'PT1M',
        step: [
          { '@type': 'HowToStep', name: 'Enter your business', text: 'Business name, city, website, and a phone or email. No account required.' },
          { '@type': 'HowToStep', name: 'We check your business', text: 'We check business profile match, reviews, mobile speed, SEO basics, accessibility, local contact information and site safety.' },
          { '@type': 'HowToStep', name: 'See what to fix first', text: 'Your report shows available checks, unavailable signals and recommended fixes. It is not a search ranking or AI recommendation measurement.' },
          { '@type': 'HowToStep', name: 'Get your results', text: 'Your report opens on screen after successful checks.' },
        ],
      },
    ];
    const tags = blocks.map((b) => {
      const tag = document.createElement('script');
      tag.type = 'application/ld+json';
      tag.dataset.lola = 'growth-score';
      tag.textContent = JSON.stringify(b);
      document.head.appendChild(tag);
      return tag;
    });
    return () => { tags.forEach((t) => t.parentNode?.removeChild(t)); };
  }, []);

  useEffect(() => {
    if (phase !== 'scoring') return;
    let i = 0;
    const id = setInterval(() => {
      i = (i + 1) % SCORING_LINES.length;
      setScoringLine(SCORING_LINES[i]);
    }, 2400);
    return () => clearInterval(id);
  }, [phase]);

  const update = (k: keyof BusinessAuditRequest, v: string) => {
    setForm((p) => ({ ...p, [k]: v }));
    if (errors[k as keyof Errors]) setErrors((e) => ({ ...e, [k]: undefined }));
  };

  /**
   * ONE QUESTION AT A TIME.
   *
   * Six fields stacked on a phone give a contractor six reasons to bail before
   * he's answered one. Asking them in sequence means each screen is a single
   * decision with a thumb-sized target, and the progress bar makes the end
   * visible from the first step.
   *
   * The order is deliberate: business name first, because the Google lookup it
   * triggers pre-fills city AND website — so two of the five steps usually
   * arrive already answered, and the flow feels faster than the form it
   * replaced rather than longer.
   */
  const STEPS = ['business_name', 'city', 'business_type', 'website', 'phone'] as const;
  type StepKey = (typeof STEPS)[number];
  const [step, setStep] = useState(0);
  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;

  /** Validate only the field on screen, so errors appear where the eye is. */
  const validateField = (k: StepKey): string | undefined => {
    if (k === 'business_name' && form.business_name.trim().length < 2)
      return 'Real business name, please.';
    if (k === 'city' && form.city.trim().length < 2) return 'City + state works best.';
    if (k === 'website') return websiteError(form.website);
    if (k === 'phone') {
      return (
        contactError(form.phone ?? '', form.email) ??
        (consent ? undefined : 'Please check the box so I can contact you about your results.')
      );
    }
    return undefined;
  };

  /**
   * Skip forward over anything the Google lookup already answered correctly.
   * Re-asking a contractor to confirm a city Lola just found is a screen that
   * costs completions and buys nothing — the summary on the final step still
   * shows every value, and Back still reaches them, so nothing is hidden.
   */
  const nextStepIndex = (from: number, filled: Set<string>): number => {
    let i = from + 1;
    // Only ever skips fields the lookup itself answered, and the last step is
    // never skippable — contact details are always asked for explicitly.
    while (i < STEPS.length - 1 && filled.has(STEPS[i])) i += 1;
    return Math.min(i, STEPS.length - 1);
  };

  const goNext = async () => {
    const err = validateField(current);
    if (err) {
      setErrors((e) => ({ ...e, [current]: err }));
      return;
    }
    if (isLast) {
      score();
      return;
    }

    // Fire the Google lookup when they finish the name. It previously ran ONLY
    // for ?biz= deep links, so a visitor who typed their own name never got the
    // autofill this page advertises. Awaiting it here is what lets the next two
    // steps be skipped — capped so a slow API can't stall the flow.
    let filled = autofilled;
    if (current === 'business_name' && lookup === 'idle') {
      const found = await Promise.race([
        runLookup(form.business_name.trim()),
        new Promise<Set<string>>((res) => setTimeout(() => res(new Set<string>()), 3500)),
      ]);
      filled = found;
    }

    const target = nextStepIndex(step, filled);
    // Step-level events are how "did this convert better" becomes answerable
    // instead of a hunch — each one fires with the furthest step reached.
    track('growth_score_step', { step: target + 1, field: STEPS[target], skipped: target - step - 1 });
    setStep(target);
  };

  const goBack = () => setStep((s) => Math.max(s - 1, 0));

  const validate = (): boolean => {
    const e: Errors = {};
    if (form.business_name.trim().length < 2) e.business_name = 'Real business name, please.';
    if (form.city.trim().length < 2) e.city = 'City + state works best.';
    e.website = websiteError(form.website);
    e.phone = validateField('phone');
    setErrors(e);
    return !Object.values(e).some(Boolean);
  };

  const score = async () => {
    if (!validate()) return;
    setPhase('scoring');
    setApiError(null);
    track('growth_score_submit', { business_type: form.business_type });
    // Save the lead before scoring starts, so a slow or failed score never
    // costs Ty the person who asked for it.
    const lead = {
      business: form.business_name,
      phone: form.phone ?? '',
      email: form.email,
      company,
    };
    const saving = saveSiteLead({
      ...lead,
      kind: 'score',
      city: form.city,
      trade: BUSINESS_TYPES.find((t) => t.value === form.business_type)?.label.replace(/^\S+\s/, '') ?? form.business_type,
      website: noWebsite(form.website) ? '' : form.website,
      consent,
    }).then((ok) => {
      setLeadSaved(ok);
      track(ok ? 'growth_score_lead_saved' : 'growth_score_lead_failed');
      return ok;
    });
    try {
      const r = await fetch(`${API_URL}/audit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (!r.ok) {
        const body = await r.json().catch(() => null);
        throw new Error(body?.detail || `Failed (HTTP ${r.status})`);
      }
      const data: AuditResult = await r.json();
      track('growth_score_success', { score: data.total_score, grade: data.grade });
      const auditId = data.audit_id || '';
      if (auditId) {
        // Wait for the first save so both notes land on the same contact.
        if (await saving) {
          void saveSiteLead({
            ...lead,
            kind: 'score_done',
            score: data.total_score,
            reportUrl: `${SITE_ORIGIN}/r/${encodeURIComponent(auditId)}`,
          });
        }
        window.location.assign(`/r/${encodeURIComponent(auditId)}?from=growth-score`);
      } else {
        setApiError('No score returned. Try again — or text Ty and he’ll run it for you.');
        setPhase('error');
      }
    } catch (err) {
      track('growth_score_error');
      setApiError(err instanceof Error ? err.message : 'Unable to score right now.');
      setPhase('error');
    }
  };

  if (phase === 'scoring') {
    return (
      <main className="flex flex-1 flex-col items-center justify-center py-20 text-center">
        <div className="flex items-center gap-3">
          <span className="h-3 w-3 animate-sniff rounded-full bg-gold" style={{ animationDelay: '0ms' }} />
          <span className="h-3 w-3 animate-sniff rounded-full bg-gold" style={{ animationDelay: '180ms' }} />
          <span className="h-3 w-3 animate-sniff rounded-full bg-gold" style={{ animationDelay: '360ms' }} />
        </div>
        <h2 className="mt-8 text-[26px] font-bold text-ink sm:text-[32px]">Calculating your Growth Score…</h2>
        <p key={scoringLine} className="mt-4 max-w-md animate-fade-in text-[15px] text-ink-3 sm:text-[16px]">
          {scoringLine}
        </p>
        <p className="mt-10 text-[11px] uppercase tracking-[0.28em] text-ink-4">Usually 10–20 seconds</p>
      </main>
    );
  }

  if (phase === 'error') {
    return (
      <main className="flex flex-1 flex-col items-center justify-center py-20 text-center">
        <h2 className="text-[26px] font-bold text-ink">That check didn&apos;t finish.</h2>
        <p className="mt-3 max-w-md text-[15px] text-ink-3">{apiError}</p>
        <p className="mt-3 max-w-md text-[15px] text-ink-2">
          {leadSaved
            ? "I have your details, so nothing's lost. I'll look at your business myself and get back to you."
            : `Text me at ${FOUNDER.phoneDisplay} and I'll run it for you myself.`}
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <button
            type="button"
            onClick={() => { setPhase('idle'); setApiError(null); }}
            className="inline-flex h-12 items-center justify-center rounded-[12px] bg-gradient-to-r from-gold via-gold-bright to-gold px-6 text-[13px] font-bold uppercase tracking-[0.05em] text-on-gold"
          >
            Try again
          </button>
          <a
            href={startSmsHref(`Hi Ty, can you run my Growth Score? My business is ${form.business_name.trim()}.`)}
            className="text-[14px] font-semibold text-gold underline underline-offset-4"
          >
            Text Ty
          </a>
        </div>
      </main>
    );
  }

  return (
    <main className="flex flex-1 flex-col">
      {/* ── HERO + FORM ───────────────────────────────────────────── */}
      <section className="animate-slide-up relative pt-2 sm:pt-6">
        {/* Ambient aurora — premium multi-tone glow shared with the homepage
            and pricing heroes so the funnel feels like one system. */}
        <div
          aria-hidden
          className="animate-aurora pointer-events-none absolute left-1/2 top-[-10%] -z-10 h-[600px] w-[min(1000px,124vw)] -translate-x-1/2 blur-[64px]"
          style={{
            background:
              'radial-gradient(38% 50% at 22% 12%, rgba(111,155,255,0.12), transparent 70%), radial-gradient(46% 56% at 82% 6%, rgba(212,175,55,0.20), transparent 70%), radial-gradient(42% 46% at 56% 36%, rgba(165,96,231,0.10), transparent 70%)',
          }}
        />

        <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-gold">
          Free check · About a minute · No account
        </p>

        {/* The pitch earns the first answer; after that it's just furniture
            pushing the live question below the fold on a phone. Shrink it once
            they're moving. */}
        <h1
          className="mt-4 font-bold leading-[1.05] tracking-[-0.02em] text-ink"
          style={{ fontSize: step === 0 ? 'clamp(2.25rem, 5vw, 4rem)' : 'clamp(1.5rem, 3vw, 2rem)' }}
        >
          What&apos;s your{' '}
          <span className="bg-gradient-to-br from-gold-hi via-gold-bright to-gold bg-clip-text text-transparent">
            Growth Score
          </span>
          ?
        </h1>

        {step === 0 && (
          <p className="mt-6 max-w-[680px] text-[16px] leading-[1.55] text-ink-2 sm:text-[18px]">
            Answer five quick questions and see what needs fixing on your website and Google listing. If you want it fixed, I do the work. Anything I can&apos;t check is labeled, and this doesn&apos;t measure missed calls, response times or revenue.
          </p>
        )}

        {/* Enter advances the step rather than submitting the whole form —
            goNext() calls score() itself once the last question is answered. */}
        <form
          onSubmit={(e) => { e.preventDefault(); goNext(); }}
          className="mt-8 rounded-[16px] border border-gold/25 bg-white/[0.02] p-5 sm:p-7"
        >
          {lookup === 'searching' && (
            <p className="mb-4 flex items-center gap-2 text-[12px] text-gold">
              <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-gold" />
              Looking up your business on Google…
            </p>
          )}
          {lookup === 'found' && (
            <p className="mb-4 flex items-center gap-2 text-[12px] text-emerald-300">
              <span aria-hidden>✓</span>
              Found you on Google — website + city pre-filled below.
            </p>
          )}
          {lookup === 'no_match' && (
            <p className="mb-4 text-[12px] text-ink-4">
              No Google match — fill the fields manually and we&apos;ll still score you.
            </p>
          )}

          {/* Progress — makes the end visible from step one. */}
          <div className="mb-6">
            <div className="flex items-baseline justify-between">
              <p className="text-[12px] font-semibold text-gold">
                Question {step + 1} of {STEPS.length}
              </p>
              <p className="text-[12px] text-ink-3">about 60 seconds</p>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
              <div
                className="h-full rounded-full bg-gold transition-[width] duration-300 ease-out"
                style={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
              />
            </div>
          </div>

          {current === 'business_name' && (
            <StepShell question="What's your business called?" hint="I'll look you up on Google and fill in what I can find.">
              <input
                autoFocus
                type="text"
                value={form.business_name}
                onChange={(e) => update('business_name', e.target.value)}
                placeholder="Sandbar Soft Wash"
                autoComplete="organization"
                className={inputCls(!!errors.business_name)}
              />
              {errors.business_name && <StepError msg={errors.business_name} />}
            </StepShell>
          )}

          {current === 'city' && (
            <StepShell question="Which city do you work in?" hint="Where your customers actually are — city and state.">
              <input
                autoFocus
                type="text"
                value={form.city}
                onChange={(e) => update('city', e.target.value)}
                placeholder="Tampa, FL"
                autoComplete="address-level2"
                className={inputCls(!!errors.city)}
              />
              {errors.city && <StepError msg={errors.city} />}
            </StepShell>
          )}

          {/* Tap-to-answer, and it advances itself — the one step that should
              never need the keyboard. */}
          {current === 'business_type' && (
            <StepShell question="What kind of work do you do?" hint="Pick the closest one.">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {BUSINESS_TYPES.map((t) => {
                  const selected = form.business_type === t.value;
                  return (
                    <button
                      key={t.value}
                      type="button"
                      onClick={() => {
                        update('business_type', t.value);
                        // Route through the same skip-aware advance as the Next
                        // button; a bare s+1 here landed people back on the
                        // website step the lookup had already answered.
                        setStep(nextStepIndex(step, autofilled));
                      }}
                      className={`inline-flex min-h-[56px] items-center gap-3 rounded-[12px] border px-4 py-3 text-left text-[15px] font-medium transition ${
                        selected
                          ? 'border-gold bg-gold/[0.12] text-ink'
                          : 'border-gold/25 bg-surface text-ink-2 hover:border-gold/60 hover:text-ink'
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </StepShell>
          )}

          {current === 'website' && (
            <StepShell question="What's your website?" hint="No site yet? Type “none” — that's part of the score.">
              <input
                autoFocus
                type="text"
                inputMode="url"
                value={form.website}
                onChange={(e) => update('website', e.target.value)}
                placeholder="https://yourbusiness.com"
                autoComplete="url"
                className={inputCls(!!errors.website)}
              />
              {errors.website && <StepError msg={errors.website} />}
            </StepShell>
          )}

          {current === 'phone' && (
            <StepShell question="Last one. How can I reach you?" hint="Your score opens on the next screen. A phone or an email is enough.">
              <input
                autoFocus
                type="tel"
                value={form.phone ?? ''}
                onChange={(e) => update('phone', e.target.value)}
                placeholder="(727) 555-0142"
                autoComplete="tel"
                className={inputCls(!!errors.phone)}
              />
              <input
                type="email"
                value={form.email}
                onChange={(e) => update('email', e.target.value)}
                placeholder="or you@business.com"
                autoComplete="email"
                className={`mt-3 ${inputCls(!!errors.email)}`}
              />
              <label aria-hidden="true" className={HONEYPOT_CLASS}>
                Company
                <input tabIndex={-1} autoComplete="off" value={company} onChange={(e) => setCompany(e.target.value)} />
              </label>
              <label className="mt-4 flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => {
                    setConsent(e.target.checked);
                    if (errors.phone) setErrors((prev) => ({ ...prev, phone: undefined }));
                  }}
                  className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer rounded border-gold/40 bg-surface accent-gold"
                />
                <span className="text-[13px] leading-[1.5] text-ink-2">
                  OK to text and email me about my results.
                </span>
              </label>
              {errors.phone && <StepError msg={errors.phone} />}

              {/* What they've told me so far — control, and a last chance to fix. */}
              <dl className="mt-5 space-y-1.5 border-t border-white/10 pt-4">
                {[
                  ['Business', form.business_name],
                  ['City', form.city],
                  ['Website', form.website],
                ].map(([label, value]) => (
                  <div key={label} className="flex items-baseline justify-between gap-3">
                    <dt className="text-[12px] text-ink-3">{label}</dt>
                    <dd className="truncate text-right text-[13px] text-ink-2">{value || '—'}</dd>
                  </div>
                ))}
              </dl>
            </StepShell>
          )}

          <div className="mt-6 flex items-center gap-3">
            {step > 0 && (
              <button
                type="button"
                onClick={goBack}
                className="inline-flex min-h-[52px] items-center justify-center rounded-[12px] border border-white/15 px-5 text-[14px] font-semibold text-ink-2 transition hover:border-gold/50 hover:text-ink"
              >
                Back
              </button>
            )}
            <button
              type="submit"
              className="inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-[12px] bg-gradient-to-r from-gold via-gold-bright to-gold bg-[length:200%_100%] bg-left px-7 py-3 text-[14px] font-bold uppercase tracking-[0.05em] text-on-gold shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_6px_20px_rgba(212,175,55,0.32)] transition-all duration-[400ms] ease-out hover:bg-right active:scale-[0.98] sm:text-[15px]"
            >
              {isLast ? 'Get my free Growth Score →' : 'Next →'}
            </button>
          </div>

          <p className="mt-4 text-center text-[12px] text-ink-4">
            Free, with no account. Your report opens on screen when the checks finish. Reply STOP to any text to opt out.
          </p>
        </form>
      </section>

      {/* ── THE SIX DIMENSIONS — the signature visual ─────────────── */}
      <section className="mt-16 sm:mt-20">
        <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-gold">
          What the score measures
        </p>
        <h2
          className="mt-3 font-bold leading-[1.1] tracking-[-0.02em] text-ink"
          style={{ fontSize: 'clamp(1.75rem, 3.5vw, 2.5rem)' }}
        >
          Seven checks. Then a clear list of what to fix.
        </h2>
        <p className="mt-4 max-w-[680px] text-[15px] leading-[1.6] text-ink-2 sm:text-[16px]">
          Your Growth Score combines available checks into a 0–100 snapshot. With too little data, the result is incomplete. You see what to fix first, and I can do the fixing.
        </p>

        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {GROWTH_SCORE_CHECKS.map((dim, i) => {
            const d = DIMENSION_DETAIL[dim];
            return (
              <div key={dim} className="rounded-[12px] border border-white/[0.08] bg-white/[0.02] p-5 sm:p-6">
                <p className="text-[12px] font-bold uppercase tracking-[0.22em] text-gold/70">
                  {String(i + 1).padStart(2, '0')}
                </p>
                <p className="mt-2 text-[18px] font-bold text-ink sm:text-[20px]">{dim}</p>
                <p className="mt-2 text-[14px] leading-[1.55] text-ink-2">{d?.measures}</p>
                {d?.stage && (
                  <p className="mt-3 inline-block rounded-full border border-gold/30 bg-gold/[0.06] px-3 py-1 text-[11px] font-semibold text-gold">
                    {d.stage}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* ── AFTER YOUR SCORE — two ways to act ─────────────────────── */}
      <section className="mt-16 sm:mt-20">
        <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-gold">
          After your score
        </p>
        <h2
          className="mt-3 font-bold leading-[1.1] tracking-[-0.02em] text-ink"
          style={{ fontSize: 'clamp(1.75rem, 3.5vw, 2.5rem)' }}
        >
          See what&apos;s wrong. I&apos;ll fix it.
        </h2>
        <p className="mt-4 max-w-[680px] text-[15px] leading-[1.6] text-ink-2 sm:text-[16px]">
          Your score shows where to start. If you want it handled, I build the website, run your
          Google profile and get your leads followed up.
        </p>

        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {TIERS.map((t) => (
            <div
              key={t.id}
              className={`rounded-[14px] border p-5 sm:p-6 ${
                false ? 'border-gold bg-gold/[0.05]' : 'border-white/[0.10] bg-white/[0.02]'
              }`}
            >
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-gold">{t.tagline}</p>
              <p className="mt-2 text-[18px] font-bold text-ink">{t.name}</p>
              <p className="mt-1 text-[15px] font-extrabold text-gold">
                {t.price}<span className="text-[12px] font-medium text-ink-3"> {t.period}</span>
              </p>
              <p className="mt-3 text-[13px] leading-[1.5] text-ink-2">
                {false
                  ? 'Your full Growth Score plus a simple 5-step fix-it checklist. Fix it on your own time.'
                  : 'I build the site, run your Google profile and handle the follow-up, every month. Backed by our launch commitment.'}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* ── CTA ───────────────────────────────────────────────────── */}
      <section className="mt-16 rounded-2xl border border-gold/25 bg-white/[0.02] p-6 sm:mt-20 sm:p-8">
        <h2 className="text-[22px] font-bold leading-[1.15] text-ink sm:text-[28px]">
          Get your score first. Then decide if you want me to fix it.
        </h2>
        <p className="mt-3 text-[15px] leading-[1.6] text-ink-2 sm:text-[16px]">
          Use the free form above to get your score. Or skip it and have me start on the
          work: <span className="font-semibold text-ink">{PLAN.price}{PLAN.period}</span>{' '}
          with your website included. Backed by {GUARANTEE.title}: {GUARANTEE.short.toLowerCase()}{' '}
          <a href="/#founder" className="text-gold underline underline-offset-2 decoration-gold/50 hover:decoration-gold">
            Who&apos;s behind it →
          </a>
        </p>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <a
            href={startHref()}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-[12px] bg-gradient-to-r from-gold via-gold-bright to-gold px-5 text-[13px] font-bold uppercase tracking-[0.05em] text-on-gold shadow-[0_4px_16px_rgba(212,175,55,0.3)] transition hover:scale-[1.02]"
          >
            {PLAN.cta} — {PLAN.price}{PLAN.period}
          </a>
          <a
            href="/pricing"
            className="inline-flex h-12 items-center justify-center gap-2 rounded-[12px] border border-white/[0.15] bg-white/[0.02] px-5 text-[13px] font-semibold uppercase tracking-[0.05em] text-ink transition hover:border-white/[0.3]"
          >
            See what&apos;s included
          </a>
          <a
            href="/book"
            className="inline-flex h-12 items-center justify-center gap-2 rounded-[12px] border border-gold/40 bg-gold/[0.06] px-5 text-[13px] font-semibold uppercase tracking-[0.05em] text-gold transition hover:border-gold/70 hover:bg-gold/[0.12]"
          >
            Book a Free Call
          </a>
        </div>
      </section>

      {/* Visible Q&A. SCORE_QA is the same array pageMeta turns into this
          route's FAQPage — and scripts/check-seo.mjs fails the build if a
          question in the schema isn't in the page's visible text, so these
          cannot drift apart. Rendered as flow content rather than a collapsed
          accordion because the point is being quotable: "what is a Growth
          Score" is a question people genuinely type, and the answer here is
          written to be lifted whole. */}
      <AnswerBlock
        items={SCORE_QA}
        kicker="Common questions"
        heading="What a Growth Score is, and how you get found"
        // Collapsed: this page's job is the form above it, and open these were
        // the tallest section on the page — 240 words of supporting copy
        // between the reader and the footer. The answers stay in the HTML, so
        // nothing is lost for search or AI citation.
        collapsible
      />

      <div className="mt-16 pb-10 text-center text-[12px] leading-[1.6] text-ink-4 sm:mt-24">
        <p>Ty Alexander Media · Tampa Bay</p>
        <p className="mt-1">© 2026 · Coach Ty Leads · Tampa Bay</p>
      </div>
    </main>
  );
}

/** One question, asked the way Ty would ask it out loud. */
function StepShell({
  question,
  hint,
  children,
}: { question: string; hint: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="text-[21px] font-bold leading-[1.25] text-ink sm:text-[24px]">{question}</h2>
      <p className="mt-1.5 text-[14px] leading-[1.5] text-ink-3">{hint}</p>
      <div className="mt-5">{children}</div>
    </div>
  );
}

function StepError({ msg }: { msg: string }) {
  return <p className="mt-2 text-[13px] text-[#E5A95B]">{msg}</p>;
}

function Field({
  label,
  error,
  children,
}: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-[11px] font-bold uppercase tracking-[0.22em] text-gold/85">
        {label}
      </label>
      <div className="mt-2">{children}</div>
      {error && <p className="mt-1.5 text-[12px] text-[#E5A95B]">{error}</p>}
    </div>
  );
}

function extractCity(address: string): string {
  if (!address) return '';
  const parts = address.split(',').map((s) => s.trim()).filter(Boolean);
  if (parts.length < 3) return '';
  const countryDrop = /usa|united states/i.test(parts[parts.length - 1]) ? 1 : 0;
  const stateZipPart = parts[parts.length - 1 - countryDrop] || '';
  const cityPart = parts[parts.length - 2 - countryDrop] || '';
  const stateMatch = stateZipPart.match(/^([A-Z]{2})\b/i);
  if (cityPart && stateMatch) return `${cityPart}, ${stateMatch[1].toUpperCase()}`;
  return cityPart || '';
}

function inputCls(hasError: boolean): string {
  return [
    'block w-full rounded-[12px] border bg-surface px-4 py-3 text-[15px] font-medium text-ink outline-none transition',
    hasError
      ? 'border-[#E5A95B] focus:border-[#E5A95B] focus:shadow-[0_0_0_3px_rgba(229,169,91,0.12)]'
      : 'border-gold/25 focus:border-gold focus:shadow-[0_0_0_3px_rgba(212,175,55,0.18)]',
  ].join(' ');
}

