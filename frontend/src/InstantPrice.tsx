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

/** Everything in the system, and which way of working includes it.
 *  Built from what the first client's system actually runs. */
type Row = { item: string; detail: string; own: boolean; dfy: boolean };

function includedRows(trade: string, towns: TownsTier, services: ServicesTier, website: Website): ReadonlyArray<{ group: string; rows: Row[] }> {
  const townPages = ['up to 5', '6 to 15', '16 or more'][towns];
  const servicePrices = ['up to 3', '4 to 6', '7 or more'][services];
  return [
    {
      group: 'Your website',
      rows: [
        {
          item: website.key === 'none' ? 'A new website for your business' : 'A new website to replace your current one',
          detail: `Built for ${tradeWord(trade)}, fast on phones, with your logo, photos and reviews.`,
          own: true, dfy: true,
        },
        { item: `A page for each service and town (${townPages} towns)`, detail: 'So people searching in your towns land on a page made for them.', own: true, dfy: true },
      ],
    },
    {
      group: 'Instant price and booking',
      rows: [
        { item: `Instant price by address (${servicePrices} services)`, detail: 'Customers type their address and see your price, using your own price rules.', own: true, dfy: true },
        { item: 'Accept the price and pick a day online', detail: 'With an optional prepay, so jobs come in booked, not just as questions.', own: true, dfy: true },
      ],
    },
    {
      group: 'Follow-up that runs itself',
      rows: [
        { item: 'Text back in seconds', detail: 'Every new lead gets a text right away, and so does every missed call.', own: true, dfy: true },
        { item: 'Every lead in one place on your phone', detail: 'A simple pipeline app: new, quoted, booked, paid.', own: true, dfy: true },
        { item: 'On-my-way and review texts', detail: 'Customers get a heads-up before you arrive and a review request after the job.', own: true, dfy: true },
      ],
    },
    {
      group: 'Run every month',
      rows: [
        { item: 'Your Google profile, kept active', detail: 'Posts, photos and updates so you keep showing up on the map.', own: false, dfy: true },
        { item: 'New pages and fixes every month', detail: 'More towns and services over time, plus any changes you ask for.', own: false, dfy: true },
        { item: 'Price changes when you ask', detail: 'Text me a new price and I update it.', own: false, dfy: true },
        { item: 'A monthly report in plain English', detail: 'Leads, booked jobs and reviews, from your own pipeline.', own: false, dfy: true },
        { item: 'A direct line to me', detail: 'You text Ty, not a support ticket.', own: false, dfy: true },
      ],
    },
  ];
}

const NEXT_STEPS: ReadonlyArray<{ title: string; body: string }> = [
  { title: 'We confirm the plan.', body: 'By text or a short call. What gets built goes in writing before you pay anything.' },
  { title: 'You send the basics.', body: 'Your services and prices, your towns, your logo and a few job photos.' },
  { title: 'I build it and you check it.', body: 'You get a preview link to click through before anything goes live.' },
  { title: 'It goes live.', body: 'Your instant price is on, and new leads start getting texted back.' },
  { title: 'Then it depends on your pick.', body: 'Own it: I walk you through running it and hand you the keys. Done for you: I run it every month.' },
];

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
  const groups = includedRows(trade, towns, services, website);
  const buildCount = groups.slice(0, 3).reduce((n, g) => n + g.rows.length, 0);
  const runCount = groups[3].rows.length;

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

      {/* Two prices, each with what it buys */}
      <h2 className="mt-10 font-display text-[24px] font-bold tracking-[-0.015em] text-ink sm:text-[28px]">
        Pick how much I do.
      </h2>
      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
        <PriceCard
          name="Own it"
          tagline="I build the whole system. You run it."
          price={usd(q.ownIt.build)}
          priceNote="one-time build"
          then={`Then ${usd(q.ownIt.monthly)}/month keeps it all on: hosting, the instant price, the texts and your pipeline app.`}
          lines={[
            `All ${buildCount} pieces of the system, built for ${who}`,
            'A walkthrough so you can change prices and run it yourself',
            'You keep the site',
          ]}
          active={picked === 'own'}
          onPick={() => onPick('own')}
        />
        <PriceCard
          name="Done for you"
          tagline="I build it, then I run it every month."
          price={usd(q.doneForYou.monthly)}
          priceNote="/month"
          then={`${q.doneForYou.setup ? `${usd(q.doneForYou.setup)} setup. ` : 'No setup fee: the build is included. '}${q.doneForYou.term}.`}
          lines={[
            `All ${buildCount} pieces of the system, built for ${who}`,
            `Plus ${runCount} things I handle every month, listed below`,
            'You do the jobs. I keep the leads coming in and answered.',
          ]}
          featured
          active={picked === 'dfy'}
          onPick={() => onPick('dfy')}
        />
      </div>

      {picked && (
        <div className="mt-6 rounded-2xl qm-night px-5 py-7 text-center sm:px-8">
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

      {/* Everything included, side by side */}
      <section id="included" className="mt-12 scroll-mt-20">
        <h2 className="font-display text-[24px] font-bold tracking-[-0.015em] text-ink sm:text-[28px]">
          Exactly what you get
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
            <p className="text-center text-[13.5px] font-bold leading-[1.3] text-gold">{usd(q.doneForYou.monthly)}<br /><span className="font-semibold text-ink-3">/month</span></p>
          </div>
        </div>
      </section>

      {/* Proof */}
      <div className="mt-10 rounded-2xl border border-gold/25 bg-gold/[0.06] px-5 py-5 sm:px-7">
        <p className="text-[15.5px] leading-[1.6] text-ink-2">
          The first business I built this for booked{' '}
          <span className="font-semibold text-ink">6 paid jobs worth $5,062 in its first 28 days</span>, about $844 a job,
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
          No promises on a number of leads. You'll see every lead and booked job in your own pipeline, so the results are yours to check.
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
