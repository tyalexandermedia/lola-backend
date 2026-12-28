import { useState } from 'react';
import { API_URL } from './api';
import { PLAN, PLAN_GROWTH } from './lib/pricing';

/**
 * Makes a payment link for one buyer. The admin key comes from what Ty typed to
 * unlock the page and goes only in the request header; the server checks it.
 * Making a link charges nobody: the buyer pays, or doesn't, on Stripe's page.
 */

const PROBLEMS: Record<number, string> = {
  401: "That admin key didn't work. Sign out and enter it again.",
  403: "That admin key didn't work. Sign out and enter it again.",
  422: "That admin key didn't work. Sign out and enter it again.",
  503: 'Payment links are switched off on the server right now.',
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const isWebLink = (url: unknown): url is string =>
  typeof url === 'string' && /^https:\/\/[^\s/]+\//.test(url);

const SETUP = PLAN_GROWTH.oneTime;

export default function AdminPayLink({ adminKey }: { adminKey: string }) {
  const [email, setEmail] = useState('');
  const [link, setLink] = useState<{ url: string; buyer: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const make = async () => {
    const buyer = email.trim();
    if (buyer && !EMAIL.test(buyer)) {
      setError("That email doesn't look right. Fix it or leave it blank.");
      return;
    }
    setBusy(true);
    setError(null);
    setLink(null);
    setCopied(false);
    try {
      const resp = await fetch(`${API_URL}/admin/checkout-link`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Key': adminKey },
        body: JSON.stringify({ plan: 'growth', email: buyer }),
      });
      if (!resp.ok) {
        setError(PROBLEMS[resp.status] ?? "Stripe didn't make the link. Nothing was charged. Try again in a minute.");
        return;
      }
      const data = (await resp.json()) as { url?: unknown };
      if (!isWebLink(data.url)) {
        setError("The server didn't send back a Stripe link. Nothing was charged.");
        return;
      }
      setLink({ url: data.url, buyer });
    } catch {
      setError("Couldn't reach the server. Nothing was charged. Try again in a minute.");
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className="mt-5 rounded-3xl border border-slate-800 bg-slate-900/60 p-5 sm:p-6">
      <h3 className="text-lg font-semibold text-white">Payment link for a new client</h3>
      <p className="mt-1 text-sm leading-relaxed text-slate-400">
        For someone you've already said yes to. They pay on Stripe's page: the{' '}
        {SETUP ? `${SETUP.amount} setup and the first ${PLAN.price} month together` : `first ${PLAN.price} month`}, then{' '}
        {PLAN.price} a month. Making a link charges nobody, and each one works for 24 hours.
      </p>
      <form
        className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy) void make();
        }}
      >
        <label className="flex-1 text-sm text-slate-300">
          Client's email (optional)
          <input
            type="email"
            inputMode="email"
            autoComplete="off"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              // A link is made for one buyer, so a new email needs a new link.
              setLink(null);
              setError(null);
            }}
            className="mt-1.5 h-12 w-full rounded-2xl border border-slate-800 bg-slate-950/70 px-4 text-base text-white outline-none focus:border-gold-400"
          />
        </label>
        <button
          type="submit"
          disabled={busy}
          className="h-12 rounded-2xl bg-gold px-6 text-sm font-semibold text-on-gold transition hover:brightness-110 focus:outline-none focus:ring-4 focus:ring-gold-hi/25 disabled:opacity-60"
        >
          {busy ? 'Making the link…' : 'Make payment link'}
        </button>
      </form>

      <div aria-live="polite">
        {error && (
          <p className="mt-4 rounded-2xl border border-gold/40 bg-gold/[0.08] px-4 py-3 text-sm text-slate-100">{error}</p>
        )}
        {link && (
          <div className="mt-4 rounded-2xl border border-gold/40 bg-gold/[0.06] p-4">
            <p className="text-sm font-medium text-white">
              Ready to send{link.buyer ? ` to ${link.buyer}` : ''}
            </p>
            <p className="mt-2 max-h-20 overflow-y-auto break-all text-xs text-slate-400">{link.url}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void copy()}
                className="h-11 rounded-xl bg-gold px-5 text-sm font-semibold text-on-gold transition hover:brightness-110"
              >
                {copied ? 'Copied' : 'Copy link'}
              </button>
              <a
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 items-center rounded-xl border border-slate-700 px-5 text-sm font-medium text-slate-200 hover:border-slate-500"
              >
                Look at the page
              </a>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
