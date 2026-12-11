/**
 * /price — the Coach Ty Leads instant price.
 *
 * The same idea Ty built for his first client, turned on his own offer: an
 * owner answers five quick questions and sees their own price for two ways to
 * work together, with no call needed to see it.
 *
 *   trade (+ optional business name) → biggest headache → website today →
 *   towns → services priced → two prices side by side → text Ty or book a call.
 *
 * Honesty rules:
 *   • Prices come only from lib/instantPrice.ts (DRAFT until Ty confirms).
 *   • Nothing is sent anywhere. Answers stay in the browser; the only way out is
 *     a text the owner sends themselves, or the HighLevel booking calendar.
 *   • The one result shown is the first client's, counted in its own CRM.
 *     No guarantees of rankings or revenue.
 *
 * SSR-safe: the prerender captures step one; everything after is client state.
 */

import { useState } from 'react';
import { FOUNDER } from './lib/lola';
import { quoteFor, usd, type ServicesTier, type TownsTier } from './lib/instantPrice';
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

const HEADACHES = [
  {
    key: 'calls',
    label: 'Not enough calls',
    answer: 'Your site and Google profile get built around what people in your towns actually search for.',
  },
  {
    key: 'slow',
    label: "Leads come in, but I can't answer fast enough",
    answer: 'Every new lead gets a text back in seconds, and so does every missed call.',
  },
  {
    key: 'quotes',
    label: 'Too much time driving out to give quotes',
    answer: 'Customers price the job by their address and pick a day, so you stop driving out for small jobs.',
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

const STEP_COUNT = 5;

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
            Coach Ty Leads · instant price
          </p>
          {step === 0 && (
            <h1 className="mt-3 text-balance font-display text-[34px] font-bold leading-[1.05] tracking-[-0.03em] text-ink sm:text-[46px]">
              Get your price in about a minute. No call needed.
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
                    placeholder="e.g. Gulf Coast Soft Wash"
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
            Your answers stay on this page. Nothing is sent to me unless you choose to text me your price.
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

function Result(props: {
  biz: string;
  trade: string;
  headache: Headache;
  website: Website;
  towns: TownsTier;
  services: ServicesTier;
  picked: 'own' | 'dfy' | null;
  onPick: (p: 'own' | 'dfy') => void;
  onRestart: () => void;
}) {
  const { biz, trade, headache, website, towns, services, picked, onPick, onRestart } = props;
  const q = quoteFor(towns, services);
  const who = biz || 'your business';

  const build = [
    website.build,
    `${TOWNS[towns].replace(' towns', '').replace('16 or more', '16+')} town pages`,
    `An instant price by address for ${SERVICES[services].replace(' services', '').replace('7 or more', '7+')} services`,
    'Customers accept the price and pick a day online',
    'New leads and missed calls get a text back in seconds',
  ];

  const ownText = `Own it: ${usd(q.ownIt.build)} one-time build, then ${usd(q.ownIt.monthly)}/month`;
  const dfyText = `Done for you: ${usd(q.doneForYou.monthly)}/month, ${q.doneForYou.term}`;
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
      <p className="mt-4 text-[17px] leading-[1.6] text-ink-2">
        You said <span className="font-semibold text-ink">{headache.label.toLowerCase()}</span>. {headache.answer}
      </p>

      {/* What gets built — the same in both */}
      <div className="mt-8 rounded-2xl border border-ink/10 bg-[#FFFFFF] px-5 py-5 shadow-sm sm:px-7">
        <p className="text-[13px] font-semibold uppercase tracking-[0.12em] text-ink-3">
          What I'd build for your {trade.toLowerCase()} business
        </p>
        <ul className="mt-3">
          {build.map((line) => (
            <li key={line} className="flex gap-3 py-2 text-[16px] leading-[1.5] text-ink">
              <span aria-hidden className="mt-[2px] flex h-[20px] w-[20px] shrink-0 items-center justify-center rounded-full bg-gold/15 text-[11px] font-bold text-gold">✓</span>
              {line}
            </li>
          ))}
        </ul>
      </div>

      {/* Two prices */}
      <h2 className="mt-12 font-display text-[24px] font-bold tracking-[-0.015em] text-ink sm:text-[28px]">
        Pick how much I do.
      </h2>
      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
        <PriceCard
          name="Own it"
          tagline="I build it, you run it."
          price={usd(q.ownIt.build)}
          priceNote="one-time build"
          then={`then ${usd(q.ownIt.monthly)}/month for hosting, the instant price and text-back`}
          lines={[
            'Everything above, built and launched',
            'A walkthrough so you can run it yourself',
            'You keep the site',
          ]}
          active={picked === 'own'}
          onPick={() => onPick('own')}
        />
        <PriceCard
          name="Done for you"
          tagline="I build it and run it every month."
          price={usd(q.doneForYou.monthly)}
          priceNote="/month"
          then={`${q.doneForYou.setup ? `${usd(q.doneForYou.setup)} setup. ` : 'No setup fee. '}${q.doneForYou.term}.`}
          lines={[
            'Everything above, built and launched',
            'Your Google profile and review requests, handled',
            'New pages and fixes every month, and a direct line to me',
          ]}
          featured
          active={picked === 'dfy'}
          onPick={() => onPick('dfy')}
        />
      </div>

      {/* Next step after a pick */}
      {picked && (
        <div className="mt-8 rounded-2xl qm-night px-5 py-7 text-center sm:px-8">
          <p className="font-display text-[22px] font-bold text-[#FFFFFF] sm:text-[26px]">Here's how to start.</p>
          <p className="mx-auto mt-2 max-w-[460px] text-[15.5px] leading-[1.6] text-[#C9CED8]">{plan}.</p>
          <div className="mx-auto mt-6 max-w-[420px]">
            <a href={smsHref} onClick={() => ev('price_text_ty', { plan: picked })} className={GOLD}>
              Text Ty my price
            </a>
            <a
              href="#book"
              onClick={() => ev('price_book_click', { plan: picked })}
              className="mt-4 inline-block text-[14.5px] font-semibold text-[#F4D47C] underline decoration-[#F4D47C]/35 underline-offset-[6px] hover:decoration-[#F4D47C]"
            >
              Rather talk it through? Book a 20-minute call
            </a>
          </div>
        </div>
      )}

      {/* Proof */}
      <p className="mt-10 rounded-xl border border-gold/25 bg-gold/[0.06] px-5 py-4 text-[15.5px] leading-[1.6] text-ink-2">
        The first business I built this for booked <span className="font-semibold text-ink">6 paid jobs worth $5,062 in 28 days</span>,
        counted in their own CRM.
      </p>

      <p className="mt-6 text-[14.5px] text-ink-3">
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
      className={`flex flex-col rounded-2xl border bg-[#FFFFFF] p-6 shadow-sm transition ${
        active ? 'border-gold ring-2 ring-gold/40' : featured ? 'border-gold/50' : 'border-ink/12'
      }`}
    >
      <p className="font-display text-[20px] font-bold text-ink">{name}</p>
      <p className="mt-1 text-[14.5px] text-ink-3">{tagline}</p>
      <p className="mt-5 font-display text-[40px] font-bold leading-none tracking-[-0.02em] text-ink">
        {price}
        <span className="ml-1 text-[0.4em] font-semibold text-ink-3">{priceNote}</span>
      </p>
      <p className="mt-3 text-[14.5px] leading-[1.55] text-ink-2">{then}</p>
      <ul className="mt-4 flex-1">
        {lines.map((l) => (
          <li key={l} className="py-1.5 text-[15px] leading-[1.5] text-ink-2">· {l}</li>
        ))}
      </ul>
      <button type="button" onClick={onPick} className={`${GOLD} mt-5`}>
        {active ? 'Picked' : `Pick ${name.toLowerCase()}`}
      </button>
    </div>
  );
}
