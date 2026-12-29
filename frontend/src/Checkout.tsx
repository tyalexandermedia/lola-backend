/// <reference types="vite/client" />
/**
 * /checkout: an owner starts the Done-For-You Plan without waiting for Ty.
 *
 * Until now the $497 checkout could only be opened with Ty's admin key, so an
 * owner who was ready at 9 PM had nothing to press. Here they see what they
 * pay today and what comes later, give six details, tick the terms and go to
 * Stripe. The details are saved first, so Ty hears about anyone who stops at
 * the card form.
 *
 * Money rules:
 *   • Every amount comes from lib/pricing through lib/checkoutPlan.
 *   • No card details touch this site. Stripe's own page takes them.
 *   • A taken area is refused before payment, not refunded after.
 */
import { useState } from 'react';

import { track } from './analytics';
import { MONTHLY, PLAN_PAY_URL, SETUP, SPLIT_DAYS, TRADES, areaTaken, payHref } from './lib/checkoutPlan';
import { FOUNDER } from './lib/lola';
import { PLAN_GROWTH } from './lib/pricing';
import { useSeo } from './lib/seo';
import { HONEYPOT_CLASS } from './lib/siteLead';

const usd = (x: number) => `$${x.toLocaleString('en-US')}`;

const INPUT =
  'mt-2 block w-full rounded-lg border border-ink/15 bg-[#FFFFFF] px-4 py-3 text-[16px] text-ink focus:border-gold focus:outline-none';

const STEPS = [
  ['Within 1 business day', 'I send your plan in writing: what I build, your area, and what I need from you.'],
  ['You say yes or no', "If it isn't right, I refund all of it."],
  ['I build it', 'You get a private preview to click through. Nothing goes live until you say so.'],
  ['It runs every month', 'Your site, your Google profile, your follow-up and a plain report. You do the jobs.'],
] as const;

export default function Checkout() {
  useSeo({
    title: 'Start your Done-For-You Plan | Coach Ty Leads',
    description: 'See what you pay today, what comes later, and start.',
    robots: 'noindex',
  });

  const q = typeof window === 'undefined' ? new URLSearchParams() : new URLSearchParams(window.location.search);
  // Before the payment link exists this page is only a preview, so both ways
  // of paying can be looked at. Once it's live the link decides.
  const splitDays = !PLAN_PAY_URL && q.get('first') === 'full' ? 0 : SPLIT_DAYS;
  const split = splitDays > 0;
  const today = split ? SETUP : SETUP + MONTHLY;
  const next = new Date();
  if (split) next.setDate(next.getDate() + splitDays);
  else next.setMonth(next.getMonth() + 1);
  const nextDate = next.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });

  const [business, setBusiness] = useState((q.get('business') || '').slice(0, 80));
  const [trade, setTrade] = useState(TRADES.find((t) => t === q.get('trade')) ?? '');
  const [zip, setZip] = useState((q.get('zip') || '').replace(/\D/g, '').slice(0, 5));
  const [firstName, setFirstName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [agree, setAgree] = useState(false);
  const [company, setCompany] = useState('');
  const [state, setState] = useState<'idle' | 'saving' | 'held' | 'failed'>('idle');

  const taken = zip.length === 5 && areaTaken(trade, zip);
  const ok =
    business.trim() && trade && /^\d{5}$/.test(zip) && !taken && firstName.trim() &&
    /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email.trim()) &&
    phone.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '').length === 10 && agree;

  async function pay(e: React.FormEvent) {
    e.preventDefault();
    if (!ok || state === 'saving') return;
    setState('saving');
    const details = {
      kind: 'checkout', business, trade, zip, firstName, email, phone, company,
      today: `${usd(today)} today, ${usd(MONTHLY)} on ${nextDate}, then ${usd(MONTHLY)} a month`,
      from: q.get('utm_source') || '', campaign: q.get('utm_campaign') || '', ad: q.get('utm_content') || '',
    };
    let saved = false;
    try {
      const r = await fetch('/api/checkout-lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(details),
      });
      saved = r.ok && (await r.json().catch(() => null))?.ok === true;
    } catch { /* paying matters more than the note */ }
    track('checkout_started', { trade, split, saved });
    if (PLAN_PAY_URL) {
      // The page they land on after paying sends the next step to this address.
      try { sessionStorage.setItem('ctl_buyer', JSON.stringify({ business, firstName, email, phone })); } catch { /* private mode */ }
      window.location.href = payHref(email);
      return;
    }
    setState(saved ? 'held' : 'failed');
  }

  if (state === 'held') {
    return (
      <main className="mx-auto w-full max-w-[560px] py-16 text-center">
        <h1 className="font-display text-[32px] font-bold leading-[1.1] text-ink">Got it, {firstName.trim()}.</h1>
        <p className="mt-4 text-[17px] leading-[1.6] text-ink-2">
          I&rsquo;ll text your payment link to {phone.trim()}. You haven&rsquo;t been charged.
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-[1000px] flex-1">
      <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-gold">{PLAN_GROWTH.name}</p>
      <h1 className="mt-3 max-w-[720px] text-balance font-display text-[34px] font-bold leading-[1.05] tracking-[-0.03em] text-ink sm:text-[46px]">
        {business.trim() ? `Let’s build it for ${business.trim()}.` : 'Let’s build yours.'}
      </h1>
      <p className="mt-4 max-w-[600px] text-[17px] leading-[1.6] text-ink-2">
        {usd(today)} today starts it. If you don&rsquo;t like the written plan I send you, you get all of it back.
      </p>

      <div className="mt-9 grid items-start gap-8 lg:grid-cols-[1.05fr_1fr]">
        <form onSubmit={pay} noValidate className="order-2 rounded-2xl border border-ink/12 bg-surface p-5 shadow-lift sm:p-7 lg:order-1">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Business name" value={business} set={setBusiness} max={80} auto="organization" wide />
            <label className="block">
              <span className="text-[14px] font-semibold text-ink-2">What you do</span>
              <select value={trade} onChange={(e) => setTrade(e.target.value as typeof trade)} className={INPUT}>
                <option value="">Pick one</option>
                {TRADES.map((t) => <option key={t}>{t}</option>)}
              </select>
            </label>
            <Field label="ZIP code you work from" value={zip} set={(v) => setZip(v.replace(/\D/g, ''))} max={5} auto="postal-code" mode="numeric" />
            {taken && (
              <p role="alert" className="rounded-lg bg-gold/10 p-4 text-[15px] leading-[1.55] text-ink sm:col-span-2">
                I already work with a soft wash company in that area, and I take one per area. So I can&rsquo;t take your
                money for this one. If most of your work is somewhere else,{' '}
                <a className="font-semibold text-gold underline underline-offset-2" href={`sms:${FOUNDER.phone}`}>text me</a>.
              </p>
            )}
            <Field label="First name" value={firstName} set={setFirstName} max={40} auto="given-name" />
            <Field label="Mobile number" value={phone} set={setPhone} max={20} auto="tel" type="tel" mode="tel" />
            <Field label="Email" value={email} set={setEmail} max={120} auto="email" type="email" mode="email" wide />
            <label aria-hidden="true" className={HONEYPOT_CLASS}>
              Company
              <input tabIndex={-1} autoComplete="off" value={company} onChange={(e) => setCompany(e.target.value)} />
            </label>
          </div>

          <label className="mt-5 flex cursor-pointer items-start gap-3 text-[14.5px] leading-[1.55] text-ink-2">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-[#9B781A]" />
            <span>
              I agree to the <a href="/terms" target="_blank" rel="noopener" className="font-semibold text-gold underline underline-offset-2">terms</a>:{' '}
              {usd(today)} today, {usd(MONTHLY)} on {nextDate}, then {usd(MONTHLY)} a month until I cancel. The first 90 days are the minimum.
            </span>
          </label>

          <button
            type="submit"
            disabled={!ok || state === 'saving'}
            className="mt-6 inline-flex min-h-[56px] w-full items-center justify-center rounded-xl bg-gradient-to-r from-gold via-gold-bright to-gold px-6 text-[16px] font-bold text-on-gold shadow-glow transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {state === 'saving' ? 'One second…' : `Pay ${usd(today)} and start`}
          </button>
          {state === 'failed' && (
            <p role="alert" className="mt-3 text-[14.5px] font-semibold text-ink">
              That didn&rsquo;t go through on my end, and you haven&rsquo;t been charged. Text me at {FOUNDER.phoneDisplay}.
            </p>
          )}
          <p className="mt-3 text-[13px] leading-[1.55] text-ink-3">
            Stripe takes your card on its own page. I never see the number. I&rsquo;ll text and email you about your order.
          </p>
        </form>

        <div className="order-1 lg:order-2">
          <div className="rounded-2xl bg-navy p-6 text-on-navy sm:p-7">
            <Row label="Setup, one time" value={usd(SETUP)} />
            {!split && <Row label="First month" value={usd(MONTHLY)} />}
            <div className="mt-3 flex items-baseline justify-between border-t border-on-navy/20 pt-4">
              <span className="text-[16px] font-semibold">Today</span>
              <span className="font-display text-[38px] font-bold leading-none">{usd(today)}</span>
            </div>
            <p className="mt-4 text-[14.5px] leading-[1.6] text-on-navy-2">
              Then {usd(MONTHLY)} on {nextDate} and every month after. 90 days, then cancel any month. The website and
              domain are yours if you leave.
            </p>
          </div>
          <ol className="mt-6 space-y-4">
            {STEPS.map(([t, d]) => (
              <li key={t} className="border-l-2 border-gold/50 pl-4">
                <p className="text-[15.5px] font-bold text-ink">{t}</p>
                <p className="mt-0.5 text-[14.5px] leading-[1.55] text-ink-2">{d}</p>
              </li>
            ))}
          </ol>
          <p className="mt-6 rounded-xl bg-surface-2 p-4 text-[14.5px] leading-[1.6] text-ink-2">
            My first soft wash client got <b className="text-ink">20 paid jobs worth $15,109</b> through the website I
            built, in about 10 weeks. That&rsquo;s one client, counted in their own records. I can&rsquo;t promise you the
            same number.
          </p>
          <p className="mt-4 text-[14.5px] text-ink-3">
            Question first?{' '}
            <a href={`sms:${FOUNDER.phone}`} className="font-semibold text-gold underline underline-offset-2">Text {FOUNDER.phoneDisplay}</a>
          </p>
        </div>
      </div>
    </main>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between py-1 text-[15.5px]">
      <span className="text-on-navy-2">{label}</span>
      <span className="font-semibold">{value}</span>
    </div>
  );
}

function Field(p: {
  label: string; value: string; set: (v: string) => void; max: number; auto: string;
  type?: string; mode?: 'numeric' | 'tel' | 'email'; wide?: boolean;
}) {
  return (
    <label className={`block ${p.wide ? 'sm:col-span-2' : ''}`}>
      <span className="text-[14px] font-semibold text-ink-2">{p.label}</span>
      <input
        value={p.value} onChange={(e) => p.set(e.target.value.slice(0, p.max))}
        type={p.type ?? 'text'} inputMode={p.mode} autoComplete={p.auto} className={INPUT}
      />
    </label>
  );
}
