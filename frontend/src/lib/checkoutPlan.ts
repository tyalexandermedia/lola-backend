/**
 * What an owner pays on /checkout, and where the money is taken.
 *
 * PLAN_PAY_URL is a Stripe Payment Link: the $497 one-time setup plus the
 * $497 monthly price, with metadata plan=growth so the webhook in main.py
 * knows what was bought. Like the older link in lib/checkout.ts it is public
 * by design, so it can live here once it exists. Until then it is empty and
 * /checkout saves the owner and says Ty will text the payment link, so nobody
 * is sent to the retired $397 one.
 *
 * SPLIT_DAYS: 14 charges the setup today and the first month 14 days later.
 * 0 charges both today. It has to match trial_period_days on the Payment Link.
 */
import { PLAN_GROWTH } from './pricing';

export const PLAN_PAY_URL =
  (import.meta.env.VITE_PLAN_PAY_URL as string | undefined)?.trim() || '';

export const SPLIT_DAYS: number = 14;

const n = (s: string) => Number(s.replace(/[^0-9.]/g, ''));
export const SETUP = n(PLAN_GROWTH.oneTime.amount);
export const MONTHLY = n(PLAN_GROWTH.monthly);

export const TRADES = [
  'Soft wash / pressure washing',
  'Roofing',
  'HVAC',
  'Plumbing',
  'Pool service',
  'Lawn care',
  'Other home service',
] as const;

/**
 * One client per trade, per area. The first soft wash client covers Pinellas,
 * Pasco, Hillsborough, Hernando, Manatee and Sarasota, which is these ZIP
 * prefixes. A little wide at the edges on purpose: better to talk first than
 * to take money and give it back.
 */
const TAKEN: Record<string, readonly string[]> = {
  'Soft wash / pressure washing': ['335', '336', '337', '342', '346'],
};
export const areaTaken = (trade: string, zip: string) =>
  (TAKEN[trade] ?? []).includes(zip.trim().slice(0, 3));

/** Stripe fills these in for the owner, so they type their email once. */
export function payHref(email: string): string {
  const u = new URL(PLAN_PAY_URL);
  u.searchParams.set('prefilled_email', email.trim());
  return u.toString();
}
