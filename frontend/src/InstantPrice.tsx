/**
 * /price — the Coach Ty Leads instant price.
 *
 * The same idea Ty built for his first client, turned on his own offer: an
 * owner answers five quick questions and sees their own price for two ways to
 * work together, with no call needed to see it.
 *
 *   trade (+ optional business name) → biggest headache → website today →
 *   towns → services priced → name, mobile, email → two prices side by side →
 *   "Start with this plan" (no call), with a text to Ty or a call as extras.
 *
 * 2026-12-13: Ty asked for leads without calls. The contact step saves the
 * owner, their answers and both prices into HighLevel through /api/price-lead
 * (see frontend/api/price-lead.ts) and emails them a copy. If that save fails
 * or isn't switched on yet, the price still shows and "Text Ty my price" stays
 * as the way out, so nobody hits a dead end.
 *
 * Honesty rules:
 *   • Prices come only from lib/instantPrice.ts.
 *   • Only say "a copy is on its way" when the function says it emailed.
 *   • The one result shown is the first client's, counted in its own CRM.
 *     No guarantees of rankings or revenue.
 *
 * SSR-safe: the prerender captures step one; everything after is client state.
 */

import { useState } from 'react';
import { FOUNDER } from './lib/lola';
import { quoteFor, usd, TERM_LINE, WHAT_YOU_GET, type IncludedItem, type ServicesTier, type TownsTier } from './lib/instantPrice';
import { BookingCalendar } from './Book';
import { track } from './analytics';
import { usePageMeta } from './lib/seo';

const TRADES = [
  'Soft wash / pressure washing',
  'Pool service',
  'Lawn care',
  'HVAC',
  'Plumbing',
  'Roofing',
  'Other home service',
] as const;

function tradeWord(trade: string) {
  if (trade === 'HVAC') return 'HVAC';
  if (trade === 'Other home service') return 'your trade';
  if (trade.startsWith('Soft wash')) return 'soft wash and pressure washing';
  return trade.toLowerCase();
}

const HEADACHES = [
  {
    key: 'calls',
    label: 'Not enough calls',
    answer: 'I build your site and run your Google profile around what people in your towns actually search for.',
  },
  {
    key: 'slow',
    label: "Leads come in, but I can't answer fast enough",
    answer: 'Missed calls get a text back, new leads get a follow-up, and every lead goes straight to your phone.',
  },
  {
    key: 'quotes',
    label: 'Too much time driving out to give quotes',
    answer: 'I put your prices on your site. Customers price the job by address and pick a day, so you stop driving out for small jobs.',
  },
  {
    key: 'burned',
    label: 'An agency burned me before',
    answer: 'You see the price before any call, and you choose how much I do.',
  },
] as const;

const WEBSITE = [
  { key: 'none', label: 'No website yet', build: 'A new website for your trade and your towns' },
  { key: 'weak', label: "I have one, but it doesn't bring in work", build: 'A new website that replaces the one you have' },
] as const;

const TOWNS = ['1 to 5 towns', '6 to 15 towns', '16 or more'] as const;
const SERVICES = ['1 to 3 services', '4 to 6 services', '7 or more'] as const;

type Headache = (typeof HEADACHES)[number];
type Website = (typeof WEBSITE)[number];

/** The page's gold button (same recipe as the homepage cover). */
const GOLD =
  'inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-lg ' +
  'bg-gradient-to-r from-gold via-gold-bright to-gold bg-[length:200%_100%] bg-left ' +
  'px-6 text-[14px] font-bold uppercase tracking-[0.04em] text-on-gold ' +
  'shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_6px_20px_rgba(212,175,55,0.28)] ' +
  'transition-all duration-200 hover:bg-right active:scale-[0.99]';

const CHOICE =
  'w-full rounded-xl border border-ink/12 bg-[#FFFFFF] px-5 py-4 text-left text-[16.5px] font-semibold ' +
  'text-ink shadow-sm transition hover:border-gold/60 hover:shadow-lift focus:outline-none focus-visible:ring-2 focus-visible:ring-gold';

const STEP_COUNT = 6;

type SaveState = 'idle' | 'saving' | 'saved' | 'failed';

/** Posts to /api/price-lead. Never throws; a slow or failed save resolves. */
async function postLead(payload: Record<string, unknown>): Promise<{ ok: boolean; emailed: boolean }> {
  try {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const t = ctrl ? setTimeout(() => ctrl.abort(), 9000) : null;
    const r = await fetch('/api/price-lead', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: ctrl?.signal,
    });
    if (t) clearTimeout(t);
    const j = await r.json().catch(() => null);
    return { ok: Boolean(r.ok && j?.ok), emailed: Boolean(j?.emailed) };
  } catch {
    return { ok: false, emailed: false };
  }
}

const INPUT =
  'mt-2 block w-full rounded-lg border border-ink/15 bg-[#FFFFFF] px-4 py-3 text-[16px] text-ink focus:border-gold focus:outline-none';

/** Everything the function needs, from the answers. */
function leadPayload(a: {
  kind: 'quote' | 'start'; plan?: 'own' | 'dfy'; firstName: string; biz: string; phone: string; email: string;
  company: string; trade: string; headache: Headache; website: Website; towns: TownsTier; services: ServicesTier;
}) {
  const q = quoteFor(a.towns, a.services);
  return {
    kind: a.kind,
    plan: a.plan,
    firstName: a.firstName.trim(),
    business: a.biz.trim(),
    phone: a.phone.trim(),
    email: a.email.trim(),
    company: a.company,
    trade: a.trade,
    headache: a.headache.label,
    website: a.website.label,
    towns: TOWNS[a.towns],
    services: SERVICES[a.services],
    ownIt: `${usd(q.ownIt.build)} one-time build, then ${usd(q.ownIt.monthly)}/month`,
    doneForYou: `${usd(q.doneForYou.monthly)}/month plus a one-time setup from ${usd(q.doneForYou.setup)}, ${q.doneForYou.term}`,
    dfyMonthly: q.doneForYou.monthly,
  };
}

function ev(name: string, props: Record<string, unknown> = {}) {
  try { track(name, props); } catch { /* noop */ }
}

export default function InstantPrice() {
  usePageMeta('/price');

  const [step, setStep] = useState(0);
  const [biz, setBiz] = useState('');
  const [trade, setTrade] = useState<string>('');
  const [headache, setHeadache] = useState<Headache | null>(null);
  const [website, setWebsite] = useState<Website | null>(null);
  const [towns, setTowns] = useState<TownsTier | null>(null);
  const [services, setServices] = useState<ServicesTier | null>(null);
  const [picked, setPicked] = useState<'own' | 'dfy' | null>(null);
  const [firstName, setFirstName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState(''); // honeypot
  const [save, setSave] = useState<SaveState>('idle');
  const [emailed, setEmailed] = useState(false);

  const phoneOk = phone.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '').length === 10;
  const emailOk = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email.trim());
  const contactOk = firstName.trim().length > 0 && phoneOk && emailOk;

  async function submitContact(e: React.FormEvent) {
    e.preventDefault();
    if (!contactOk || save === 'saving' || !headache || !website || towns === null || services === null) return;
    setSave('saving');
    const r = await postLead(leadPayload({ kind: 'quote', firstName, biz, phone, email, company, trade, headache, website, towns, services }));
    setSave(r.ok ? 'saved' : 'failed');
    setEmailed(r.emailed);
    ev(r.ok ? 'price_lead_saved' : 'price_lead_failed', { emailed: r.emailed });
    next(5, {});
  }

  function next(n: number, props: Record<string, unknown>) {
    ev('price_step', { step: n, ...props });
    setStep(n + 1);
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const done = step >= STEP_COUNT && headache && website && towns !== null && services !== null;

  return (
    <main className="flex flex-1 flex-col">
      {!done && (
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-gold">
            Your price in about a minute
          </p>
          {step === 0 && (
            <h1 className="mt-3 text-balance font-display text-[34px] font-bold leading-[1.05] tracking-[-0.03em] text-ink sm:text-[46px]">
              See what it costs to have it all done for you.
            </h1>
          )}

          {/* progress */}
          <div className="mt-6 flex items-center gap-3">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink/10">
              <div
                className="h-full rounded-full bg-gold transition-all duration-300"
                style={{ width: `${((step + 1) / STEP_COUNT) * 100}%` }}
              />
            </div>
            <span className="text-[13px] font-semibold text-ink-3">
              {step + 1} of {STEP_COUNT}
            </span>
          </div>

          <div className="mt-8">
            {step === 0 && (
              <Question title="What kind of work do you do?">
                <label className="mb-5 block">
                  <span className="text-[14px] font-semibold text-ink-2">Business name (optional)</span>
                  <input
                    value={biz}
                    onChange={(e) => setBiz(e.target.value.slice(0, 60))}
                    placeholder="Your business name"
                    className="mt-2 block w-full rounded-lg border border-ink/15 bg-[#FFFFFF] px-4 py-3 text-[16px] text-ink focus:border-gold focus:outline-none"
                  />
                </label>
                {TRADES.map((t) => (
                  <button key={t} type="button" className={CHOICE} onClick={() => { setTrade(t); next(0, { trade: t }); }}>
                    {t}
                  </button>
                ))}
              </Question>
            )}

            {step === 1 && (
              <Question title="What's costing you the most right now?">
                {HEADACHES.map((h) => (
                  <button key={h.key} type="button" className={CHOICE} onClick={() => { setHeadache(h); next(1, { headache: h.key }); }}>
                    {h.label}
                  </button>
                ))}
              </Question>
            )}

            {step === 2 && (
              <Question title="Where's your website at today?">
                {WEBSITE.map((w) => (
                  <button key={w.key} type="button" className={CHOICE} onClick={() => { setWebsite(w); next(2, { website: w.key }); }}>
                    {w.label}
                  </button>
                ))}
              </Question>
            )}

            {step === 3 && (
              <Question title="How many towns do you want to show up in?" hint="Each town gets its own page.">
                {TOWNS.map((t, i) => (
                  <button key={t} type="button" className={CHOICE} onClick={() => { setTowns(i as TownsTier); next(3, { towns: i }); }}>
                    {t}
                  </button>
                ))}
              </Question>
            )}

            {step === 4 && (
              <Question title="How many services should customers be able to price?" hint="House wash, roof, driveway each count as one.">
                {SERVICES.map((s, i) => (
                  <button key={s} type="button" className={CHOICE} onClick={() => { setServices(i as ServicesTier); next(4, { services: i }); }}>
                    {s}
                  </button>
                ))}
              </Question>
            )}

            {step === 5 && (
              <form onSubmit={submitContact} noValidate>
                <h2 className="font-display text-[24px] font-bold leading-[1.2] tracking-[-0.015em] text-ink sm:text-[28px]">
                  Your price is ready. Where should I send a copy?
                </h2>
                <p className="mt-2 text-[15px] text-ink-3">It shows on the next screen, and I email you a copy to keep.</p>
                <div className="mt-5 flex flex-col gap-4">
                  <label className="block">
                    <span className="text-[14px] font-semibold text-ink-2">First name</span>
                    <input value={firstName} onChange={(e) => setFirstName(e.target.value.slice(0, 40))} autoComplete="given-name" className={INPUT} />
                  </label>
                  <label className="block">
                    <span className="text-[14px] font-semibold text-ink-2">Business name</span>
                    <input value={biz} onChange={(e) => setBiz(e.target.value.slice(0, 60))} autoComplete="organization" placeholder="Optional" className={INPUT} />
                  </label>
                  <label className="block">
                    <span className="text-[14px] font-semibold text-ink-2">Mobile number</span>
                    <input value={phone} onChange={(e) => setPhone(e.target.value.slice(0, 20))} type="tel" inputMode="tel" autoComplete="tel" className={INPUT} />
                  </label>
                  <label className="block">
                    <span className="text-[14px] font-semibold text-ink-2">Email</span>
                    <input value={email} onChange={(e) => setEmail(e.target.value.slice(0, 120))} type="email" inputMode="email" autoComplete="email" className={INPUT} />
                  </label>
                  {/* Honeypot: hidden from people, bots fill it. */}
                  <label aria-hidden="true" className="absolute left-[-9999px] h-0 w-0 overflow-hidden">
                    Company
                    <input tabIndex={-1} autoComplete="off" value={company} onChange={(e) => setCompany(e.target.value)} />
                  </label>
                </div>
                <button type="submit" disabled={!contactOk || save === 'saving'} className={`${GOLD} mt-6 disabled:cursor-not-allowed disabled:opacity-50`}>
                  {save === 'saving' ? 'Getting your price…' : 'Show my price'}
                </button>
                <p className="mt-4 text-[13px] leading-[1.55] text-ink-3">
                  By tapping Show my price, you agree Coach Ty Leads can text and email you about your price. Reply STOP to opt out. No spam, and no sales call unless you ask for one.
                </p>
              </form>
            )}
          </div>

          {step > 0 && (
            <button
              type="button"
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              className="mt-6 text-[14.5px] font-semibold text-ink-3 underline decoration-ink/25 underline-offset-4 hover:text-ink"
            >
              ← Back
            </button>
          )}

          <p className="mt-12 border-t border-ink/10 pt-6 text-[14px] leading-[1.6] text-ink-3">
            No call needed. Answer a few taps and see both prices, side by side.
          </p>
        </div>
      )}

      {done && (
        <Result
          biz={biz.trim()}
          trade={trade}
          headache={headache}
          website={website}
          towns={towns}
          services={services}
          picked={picked}
          contact={{ firstName, phone, email, company }}
          saved={save === 'saved'}
          emailed={emailed}
          onPick={(p) => { setPicked(p); ev('price_pick', { plan: p }); }}
          onRestart={() => { setStep(0); setPicked(null); ev('price_restart'); }}
        />
      )}
    </main>
  );
}

function Question({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="font-display text-[24px] font-bold leading-[1.2] tracking-[-0.015em] text-ink sm:text-[28px]">
        {title}
      </legend>
      {hint && <p className="mt-2 text-[15px] text-ink-3">{hint}</p>}
      <div className="mt-5 flex flex-col gap-3">{children}</div>
    </fieldset>
  );
}

type Row = IncludedItem;

/** The shared what-you-get list, with this owner's answers filled in. */
function includedRows(trade: string, towns: TownsTier, services: ServicesTier, website: Website): ReadonlyArray<{ group: string; rows: Row[] }> {
  const townPages = ['up to 5', '6 to 15', '16 or more'][towns];
  const servicePrices = ['up to 3', '4 to 6', '7 or more'][services];
  const fill: Record<string, Partial<Row>> = {
    'A new website for your business': {
      item: website.key === 'none' ? 'A new website for your business' : 'A new website to replace your current one',
      detail: `I build it for ${tradeWord(trade)}, fast on phones, with your logo, photos and reviews.`,
    },
    'A page for each service and town': { item: `A page for each service and town (${townPages} towns)` },
    'Customers see your price by address': { item: `Customers see your price by address (${servicePrices} services)` },
  };
  return WHAT_YOU_GET.map((g) => ({ group: g.group, rows: g.rows.map((r) => ({ ...r, ...fill[r.item] })) }));
}

const NEXT_STEPS: ReadonlyArray<{ title: string; body: string }> = [
  { title: 'We confirm the plan.', body: 'By text or a short call. What gets built goes in writing before you pay anything.' },
  { title: 'You send the basics.', body: 'Your services and prices, your towns, your logo and a few job photos.' },
  { title: 'I build it and you check it.', body: 'You get a preview link to click through before anything goes live.' },
  { title: 'It goes live.', body: 'Customers can see your price, and missed calls start getting a text back.' },
  { title: 'Then it depends on your pick.', body: 'Done for you: I run it every month. Own it: I walk you through running it and hand you the keys.' },
];

function Result(props: {
  biz: string;
  trade: string;
  headache: Headache;
  website: Website;
  towns: TownsTier;
  services: ServicesTier;
  picked: 'own' | 'dfy' | null;
  contact: { firstName: string; phone: string; email: string; company: string };
  saved: boolean;
  emailed: boolean;
  onPick: (p: 'own' | 'dfy') => void;
  onRestart: () => void;
}) {
  const { biz, trade, headache, website, towns, services, picked, contact, saved, emailed, onPick, onRestart } = props;
  const [start, setStart] = useState<SaveState>('idle');
  const [startedPlan, setStartedPlan] = useState<'own' | 'dfy' | null>(null);

  async function startNow() {
    if (!picked || start === 'saving') return;
    setStart('saving');
    const r = await postLead(leadPayload({
      kind: 'start', plan: picked, firstName: contact.firstName, biz, phone: contact.phone, email: contact.email,
      company: contact.company, trade, headache, website, towns, services,
    }));
    setStart(r.ok ? 'saved' : 'failed');
    setStartedPlan(picked);
    ev(r.ok ? 'price_start_saved' : 'price_start_failed', { plan: picked });
  }
  const q = quoteFor(towns, services);
  const who = biz || 'your business';
  const groups = includedRows(trade, towns, services, website);
  const buildCount = groups.slice(0, 3).reduce((n, g) => n + g.rows.length, 0);
  const runCount = groups[3].rows.length;

  const ownText = `Own it: ${usd(q.ownIt.build)} one-time build, then ${usd(q.ownIt.monthly)}/month`;
  const dfyText = `Done for you: ${usd(q.doneForYou.monthly)}/month plus setup from ${usd(q.doneForYou.setup)}, ${q.doneForYou.term}`;
  const plan = picked === 'own' ? ownText : picked === 'dfy' ? dfyText : '';
  const smsBody =
    `Hi Ty, I got my price on coachtyleads.com. ` +
    `${biz ? `Business: ${biz}. ` : ''}Trade: ${trade}. ${TOWNS[towns]}, ${SERVICES[services]}. ` +
    `I'd like to start with ${plan || 'one of the plans'}.`;
  const smsHref = `sms:${FOUNDER.phone}?&body=${encodeURIComponent(smsBody)}`;

  return (
    <div>
      <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-gold">Your price</p>
      <h1 className="mt-3 text-balance font-display text-[32px] font-bold leading-[1.08] tracking-[-0.03em] text-ink sm:text-[44px]">
        Here's what it costs for {who}.
      </h1>
      {emailed && (
        <p className="mt-3 text-[14.5px] font-semibold text-ink-3">A copy is on its way to {contact.email}.</p>
      )}
      <p className="mt-4 text-[17px] leading-[1.6] text-ink-2">
        You said <span className="font-semibold text-ink">{headache.label.toLowerCase()}</span>. {headache.answer}
      </p>

      {/* Two prices, each with what it buys */}
      <h2 className="mt-10 font-display text-[24px] font-bold tracking-[-0.015em] text-ink sm:text-[28px]">
        Pick how much I do.
      </h2>
      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
        <PriceCard
          name="Done for you"
          tagline="I build it, then I run it every month."
          price={usd(q.doneForYou.monthly)}
          priceNote="/month"
          then={`Plus a one-time setup from ${usd(q.doneForYou.setup)}. ${TERM_LINE}`}
          lines={[
            `All ${buildCount} parts below, built and set up for ${who}`,
            `Plus ${runCount} things I handle every month`,
            'You do the jobs. I run the site, the Google profile and the follow-up.',
            'The website is yours. If you leave, I hand you the site and the domain.',
          ]}
          featured
          active={picked === 'dfy'}
          onPick={() => onPick('dfy')}
        />
        <PriceCard
          name="Own it"
          tagline="I build it and set it up. You take it from there."
          price={usd(q.ownIt.build)}
          priceNote="one-time build"
          then={`Then ${usd(q.ownIt.monthly)}/month for hosting, to keep your site online.`}
          lines={[
            `The same ${buildCount} parts, built and set up for ${who}`,
            'I walk you through it, then you run it yourself',
            'The website is yours on this one too',
          ]}
          active={picked === 'own'}
          onPick={() => onPick('own')}
        />
      </div>

      {picked && (
        <div className="mt-6 rounded-2xl qm-night px-5 py-7 text-center sm:px-8">
          {start === 'saved' && startedPlan === picked ? (
            <>
              <p className="font-display text-[22px] font-bold text-[#FFFFFF] sm:text-[26px]">You're in line, {contact.firstName}.</p>
              <p className="mx-auto mt-2 max-w-[460px] text-[15.5px] leading-[1.6] text-[#C9CED8]">
                I'll text you at {contact.phone} to confirm your plan in writing and send your start link. You don't pay anything until you've seen it in writing.
              </p>
            </>
          ) : (
            <>
              <p className="font-display text-[22px] font-bold text-[#FFFFFF] sm:text-[26px]">Start without a call.</p>
              <p className="mx-auto mt-2 max-w-[460px] text-[15.5px] leading-[1.6] text-[#C9CED8]">{plan}.</p>
              <div className="mx-auto mt-6 max-w-[420px]">
                {saved && start !== 'failed' ? (
                  <button type="button" onClick={startNow} disabled={start === 'saving'} className={`${GOLD} disabled:opacity-60`}>
                    {start === 'saving' ? 'Saving your spot…' : `Start with ${picked === 'own' ? 'own it' : 'done for you'}`}
                  </button>
                ) : (
                  <a href={smsHref} onClick={() => ev('price_text_ty', { plan: picked })} className={GOLD}>
                    Text Ty my price
                  </a>
                )}
                {saved && start !== 'failed' && (
                  <p className="mt-3 text-[13.5px] leading-[1.5] text-[#C9CED8]">No card needed today. I confirm your plan in writing first.</p>
                )}
                <div className="mt-4 flex flex-col items-center gap-2">
                  {saved && start !== 'failed' && (
                    <a href={smsHref} onClick={() => ev('price_text_ty', { plan: picked })} className="text-[14.5px] font-semibold text-[#F4D47C] underline decoration-[#F4D47C]/35 underline-offset-[6px] hover:decoration-[#F4D47C]">
                      Have a question first? Text me
                    </a>
                  )}
                  <a
                    href="#book"
                    onClick={() => ev('price_book_click', { plan: picked })}
                    className="text-[14.5px] font-semibold text-[#F4D47C] underline decoration-[#F4D47C]/35 underline-offset-[6px] hover:decoration-[#F4D47C]"
                  >
                    Rather talk it through? Book a 20-minute call
                  </a>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Everything included, side by side */}
      <section id="included" className="mt-12 scroll-mt-20">
        <h2 className="font-display text-[24px] font-bold tracking-[-0.015em] text-ink sm:text-[28px]">
          Exactly what I do for you
        </h2>
        <p className="mt-2 text-[15.5px] leading-[1.6] text-ink-2">Built for your answers: {TOWNS[towns]}, {SERVICES[services]}.</p>
        <div className="mt-6 overflow-hidden rounded-2xl border border-ink/10 bg-[#FFFFFF] shadow-sm">
          <div className="grid grid-cols-[1fr_64px_64px] items-end gap-2 border-b border-ink/10 bg-ink/[0.03] px-4 py-3 text-[12px] font-bold uppercase tracking-[0.08em] text-ink-3 sm:grid-cols-[1fr_96px_96px] sm:px-6">
            <span>What's included</span>
            <span className="text-center">Own it</span>
            <span className="text-center text-gold">Done for you</span>
          </div>
          {groups.map((g) => (
            <div key={g.group}>
              <p className="border-b border-ink/8 bg-ink/[0.015] px-4 pb-2 pt-4 text-[13px] font-semibold uppercase tracking-[0.1em] text-ink-3 sm:px-6">
                {g.group}
              </p>
              {g.rows.map((r) => (
                <div key={r.item} className="grid grid-cols-[1fr_64px_64px] gap-2 border-b border-ink/8 px-4 py-3.5 sm:grid-cols-[1fr_96px_96px] sm:px-6">
                  <div>
                    <p className="text-[15.5px] font-semibold leading-[1.4] text-ink">{r.item}</p>
                    <p className="mt-1 text-[14px] leading-[1.5] text-ink-3">{r.detail}</p>
                  </div>
                  <Mark on={r.own} />
                  <Mark on={r.dfy} />
                </div>
              ))}
            </div>
          ))}
          <div className="grid grid-cols-[1fr_64px_64px] gap-2 px-4 py-4 sm:grid-cols-[1fr_96px_96px] sm:px-6">
            <p className="text-[15.5px] font-semibold text-ink">Your price</p>
            <p className="text-center text-[13.5px] font-bold leading-[1.3] text-ink">{usd(q.ownIt.build)}<br /><span className="font-semibold text-ink-3">+{usd(q.ownIt.monthly)}/mo</span></p>
            <p className="text-center text-[13.5px] font-bold leading-[1.3] text-gold">{usd(q.doneForYou.monthly)}<span className="font-semibold text-ink-3">/mo</span><br /><span className="font-semibold text-ink-3">+{usd(q.doneForYou.setup)} setup</span></p>
          </div>
        </div>
      </section>

      {/* Proof */}
      <div className="mt-10 rounded-2xl border border-gold/25 bg-gold/[0.06] px-5 py-5 sm:px-7">
        <p className="text-[15.5px] leading-[1.6] text-ink-2">
          The first business I built this for booked{' '}
          <span className="font-semibold text-ink">20 paid jobs worth $15,109 since Sep 29</span>,
          counted in their own CRM.
        </p>
      </div>

      {/* What happens next */}
      <section className="mt-12">
        <h2 className="font-display text-[24px] font-bold tracking-[-0.015em] text-ink sm:text-[28px]">What happens after you pick</h2>
        <ol className="mt-5">
          {NEXT_STEPS.map((s, i) => (
            <li key={s.title} className="flex gap-4 border-t border-ink/10 py-4">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-gold/40 font-display text-[14px] font-bold text-gold">{i + 1}</span>
              <p className="text-[16px] leading-[1.55] text-ink-2">
                <span className="font-semibold text-ink">{s.title}</span> {s.body}
              </p>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-[14.5px] leading-[1.6] text-ink-3">
          No promises on a number of leads. You'll see every lead and booked job, so the results are yours to check.
        </p>
      </section>

      {!picked && (
        <div className="mt-10 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button type="button" className={GOLD} onClick={() => { onPick('dfy'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
            Pick done for you
          </button>
          <button
            type="button"
            className="inline-flex min-h-[52px] w-full items-center justify-center rounded-lg border border-ink/20 bg-[#FFFFFF] px-6 text-[14px] font-bold uppercase tracking-[0.04em] text-ink transition hover:border-gold"
            onClick={() => { onPick('own'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
          >
            Pick own it
          </button>
        </div>
      )}

      <p className="mt-8 text-[14.5px] text-ink-3">
        Not quite right?{' '}
        <button type="button" onClick={onRestart} className="font-semibold text-ink-2 underline decoration-ink/25 underline-offset-4 hover:text-ink">
          Change your answers
        </button>
      </p>

      {picked && (
        <section id="book" className="mt-14 scroll-mt-20">
          <h2 className="font-display text-[24px] font-bold tracking-[-0.015em] text-ink">Book a 20-minute call</h2>
          <p className="mt-2 text-[15.5px] text-ink-2">I'll call you at the time you pick. Bring your price and your questions.</p>
          <div className="mt-6">
            <BookingCalendar title="Book a 20-minute call with Coach Ty" />
          </div>
        </section>
      )}
    </div>
  );
}

function Mark({ on }: { on: boolean }) {
  return on ? (
    <span className="flex justify-center pt-0.5" aria-label="Included">
      <span className="flex h-[22px] w-[22px] items-center justify-center rounded-full bg-gold/15 text-[12px] font-bold text-gold">✓</span>
    </span>
  ) : (
    <span className="flex justify-center pt-0.5 text-[16px] text-ink-4" aria-label="Not included">–</span>
  );
}

function PriceCard(props: {
  name: string;
  tagline: string;
  price: string;
  priceNote: string;
  then: string;
  lines: string[];
  featured?: boolean;
  active: boolean;
  onPick: () => void;
}) {
  const { name, tagline, price, priceNote, then, lines, featured, active, onPick } = props;
  return (
    <div
      className={`relative flex flex-col rounded-2xl border bg-[#FFFFFF] p-6 shadow-sm transition ${
        active ? 'border-gold ring-2 ring-gold/40' : featured ? 'border-gold/50' : 'border-ink/12'
      }`}
    >
      {featured && (
        <span className="absolute -top-3 left-6 rounded-full bg-gold px-3 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-on-gold">
          Least work for you
        </span>
      )}
      <p className="font-display text-[20px] font-bold text-ink">{name}</p>
      <p className="mt-1 text-[14.5px] text-ink-3">{tagline}</p>
      <p className="mt-5 font-display text-[40px] font-bold leading-none tracking-[-0.02em] text-ink">
        {price}
        <span className="ml-1 text-[0.4em] font-semibold text-ink-3">{priceNote}</span>
      </p>
      <p className="mt-3 text-[14.5px] leading-[1.55] text-ink-2">{then}</p>
      <ul className="mt-4 flex-1">
        {lines.map((l) => (
          <li key={l} className="flex gap-2.5 py-1.5 text-[15px] leading-[1.5] text-ink-2">
            <span aria-hidden className="mt-[3px] flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-gold/15 text-[10px] font-bold text-gold">✓</span>
            {l}
          </li>
        ))}
      </ul>
      <a href="#included" className="mt-2 text-[14px] font-semibold text-gold underline decoration-gold/35 underline-offset-4">See every item</a>
      <button type="button" onClick={onPick} className={`${GOLD} mt-5`}>
        {active ? 'Picked' : `Pick ${name.toLowerCase()}`}
      </button>
    </div>
  );
}
