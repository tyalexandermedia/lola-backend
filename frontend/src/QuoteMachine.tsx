/**
 * QuoteMachine — the homepage hero demo.
 *
 * A contractor picks their trade, types a customer's address and watches what
 * their future website does with it: prices the job, texts the customer back,
 * and drops the lead on their phone. It shows the thing Coach Ty Leads sells
 * instead of describing it.
 *
 * Honesty rules baked in:
 *   • Every price here is a SAMPLE for a made-up "[Your Company]" and is
 *     labelled as one. No client's real prices appear (Sandbar's pricing is
 *     deliberately never shown).
 *   • Nothing is sent anywhere. The address never leaves the browser.
 *
 * SSR-safe: the first render is the static trade picker; all motion is
 * client-side and skipped for prefers-reduced-motion.
 */

import { useEffect, useRef, useState } from 'react';
import { track } from './analytics';

type Trade = {
  key: string; // matches TRADE_TO_SERVICE keys used by /growth-score?trade=
  label: string;
  job: string;
  price: string;
};

const TRADES: ReadonlyArray<Trade> = [
  { key: 'Soft Wash / Pressure Wash', label: 'Pressure washing', job: 'House wash + driveway', price: '$389' },
  { key: 'Pool Services', label: 'Pool service', job: 'Weekly pool service', price: '$165/mo' },
  { key: 'Roofer', label: 'Roofing', job: 'Shingle repair, up to 100 sq ft', price: '$650' },
  { key: 'HVAC', label: 'HVAC', job: 'AC tune-up', price: '$129' },
  { key: 'Plumber', label: 'Plumbing', job: 'Water heater swap, 50 gal', price: '$1,650' },
];

const CHECKS = ['Address checked', 'Your price rules applied', 'Price ready'];

type Phase = 'pick' | 'running' | 'done';

function reducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export default function QuoteMachine() {
  const [trade, setTrade] = useState<Trade>(TRADES[0]);
  const [address, setAddress] = useState('123 Palm Ave, Tampa');
  const [phase, setPhase] = useState<Phase>('pick');
  const [step, setStep] = useState(0); // checks ticked while running; reveal stage when done
  const timers = useRef<number[]>([]);

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  function run() {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    try { track('home_cta_click', { location: 'quote_machine', cta: 'run_demo', trade: trade.key }); } catch { /* noop */ }
    if (reducedMotion()) {
      setPhase('done');
      setStep(3);
      return;
    }
    setPhase('running');
    setStep(0);
    const at = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));
    at(450, () => setStep(1));
    at(900, () => setStep(2));
    at(1350, () => setStep(3));
    at(1700, () => { setPhase('done'); setStep(1); });
    at(2500, () => setStep(2));
    at(3300, () => setStep(3));
  }

  function reset() {
    timers.current.forEach((t) => window.clearTimeout(t));
    setPhase('pick');
    setStep(0);
  }

  const street = address.split(',')[0]?.trim() || 'your address';

  return (
    <div className="relative mx-auto w-full max-w-[420px]">
      <div className="overflow-hidden rounded-[22px] border border-[#2A2F3A] qm-panel shadow-[0_40px_90px_-30px_rgba(0,0,0,0.7)]">
        {/* window bar */}
        <div className="flex items-center justify-between border-b border-[#232834] px-4 py-2.5">
          <span className="flex items-center gap-1.5" aria-hidden>
            <span className="h-2.5 w-2.5 rounded-full bg-[#3A3F4B]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#3A3F4B]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#3A3F4B]" />
          </span>
          <span className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#8B93A3]">
            What your customers see · demo
          </span>
          <span className="w-[42px]" aria-hidden />
        </div>

        <div className="p-5 sm:p-6 lg:flex lg:min-h-[438px] lg:flex-col">
          {phase === 'pick' && (
            <div className="demo-in lg:flex lg:flex-1 lg:flex-col">
              <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-[#F4D47C]">1 · Your trade</p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {TRADES.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setTrade(t)}
                    aria-pressed={trade.key === t.key}
                    className={`min-h-[40px] rounded-full border px-3.5 text-[13px] font-semibold transition ${
                      trade.key === t.key
                        ? 'border-[#F4D47C] bg-[#F4D47C] text-[#1A1404]'
                        : 'border-[#343A47] text-[#D5D9E2] hover:border-[#F4D47C]/70'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <p className="mt-5 text-[12px] font-semibold uppercase tracking-[0.1em] text-[#F4D47C]">2 · Your customer types</p>
              <label className="mt-2.5 block">
                <span className="sr-only">Sample customer address</span>
                <input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  maxLength={80}
                  className="h-12 w-full rounded-xl border border-[#343A47] bg-[#FFFFFF] px-4 text-[15px] text-[#1A1B1F] outline-none focus:border-[#F4D47C] focus:ring-2 focus:ring-[#F4D47C]/40"
                />
              </label>
              <button
                type="button"
                onClick={run}
                className="mt-3 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#D6A84A] to-[#F4D47C] text-[14px] font-bold uppercase tracking-[0.04em] text-[#1A1404] transition active:scale-[0.99]"
              >
                ⚡ See the instant price
              </button>
              <p className="mt-3 text-center text-[11.5px] text-[#8B93A3]">
                Sample prices for a made-up company. Nothing is sent.
              </p>
              <a
                href="/yours?from=home"
                onClick={() => { try { track('home_cta_click', { location: 'quote_machine', cta: 'yours' }); } catch { /* noop */ } }}
                className="mt-1 flex min-h-[44px] items-center justify-center text-center text-[14px] font-semibold text-[#F4D47C] underline decoration-[#F4D47C]/35 underline-offset-[6px] hover:decoration-[#F4D47C]"
              >
                See it with your own business name
              </a>
              {/* What happens after the price, so the reserved space under the
                  button reads as the rest of the flow instead of an empty box. */}
              <ol className="mt-6 grid grid-cols-3 gap-2 border-t border-[#232834] pt-5 lg:mt-auto">
                {['Price in seconds', 'They accept it', 'Day booked'].map((label, i) => (
                  <li key={label} className="text-center">
                    <span className="mx-auto flex h-7 w-7 items-center justify-center rounded-full border border-[#F4D47C]/40 text-[12px] font-bold text-[#F4D47C]">
                      {i + 1}
                    </span>
                    <span className="mt-2 block text-[11.5px] font-semibold leading-[1.3] text-[#AEB5C2]">{label}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {phase === 'running' && (
            <div className="min-h-[300px]" aria-live="polite">
              <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-[#F4D47C]">Pricing {street}</p>
              <ul className="mt-4 space-y-3">
                {CHECKS.map((c, i) => (
                  <li key={c} className={`flex items-center gap-3 text-[15px] transition-opacity duration-300 ${step > i ? 'opacity-100' : 'opacity-30'}`}>
                    <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-bold ${step > i ? 'bg-[#22C55E] text-[#06210F]' : 'border border-[#343A47] text-transparent'}`}>✓</span>
                    <span className="text-[#E8EBF1]">{c}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {phase === 'done' && (
            <div className="min-h-[300px] space-y-3" aria-live="polite">
              {/* the price, on their customer's screen */}
              <div className="demo-in rounded-xl bg-[#FFFFFF] p-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#747A84]">
                  [Your Company] · {street}
                </p>
                <p className="mt-1 text-[14px] text-[#33363D]">{trade.job}</p>
                <p className="mt-1 font-display text-[34px] font-bold leading-none tracking-[-0.02em] text-[#1A1B1F]">
                  {trade.price}
                  <span className="ml-2 align-middle text-[11px] font-semibold uppercase tracking-[0.08em] text-[#9B781A]">sample</span>
                </p>
                <span className="mt-3 inline-flex h-10 w-full items-center justify-center rounded-lg qm-key text-[13px] font-semibold text-[#FFFFFF]">
                  Pick a day and book
                </span>
              </div>

              {/* the follow-up text */}
              {step >= 2 && (
                <div className="demo-in">
                  <p className="text-[11px] uppercase tracking-[0.1em] text-[#8B93A3]">The follow-up I set up for you</p>
                  <div className="mt-1.5 max-w-[92%] rounded-2xl rounded-bl-sm bg-[#2B3140] px-3.5 py-2.5 text-[13.5px] leading-[1.45] text-[#EEF0F4]">
                    Hi, it&apos;s [Your Company]. Your price for {street} is saved. Want me to hold Thursday morning for you?
                  </div>
                </div>
              )}

              {/* the lead, on the contractor's phone */}
              {step >= 3 && (
                <div className="demo-in flex items-center gap-3 rounded-xl border border-[#22C55E]/40 bg-[#22C55E]/10 px-3.5 py-3">
                  <span aria-hidden className="text-[18px]">📲</span>
                  <p className="text-[13.5px] leading-[1.4] text-[#E8EBF1]">
                    <span className="font-semibold text-[#FFFFFF]">New lead on your phone.</span> Name, address, job and price. You just call them.
                  </p>
                </div>
              )}

              {step >= 3 && (
                <div className="flex items-center justify-between gap-3 pt-1">
                  <button type="button" onClick={reset} className="min-h-[44px] text-[13px] font-semibold text-[#AEB5C2] underline decoration-[#AEB5C2]/40 underline-offset-4">
                    Try another trade
                  </button>
                  <a
                    href="/price"
                    onClick={() => { try { track('home_cta_click', { location: 'quote_machine', cta: 'price', trade: trade.key }); } catch { /* noop */ } }}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#F4D47C] px-4 text-[13px] font-bold uppercase tracking-[0.04em] text-[#1A1404]"
                  >
                    Set this up for me <span aria-hidden>→</span>
                  </a>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
