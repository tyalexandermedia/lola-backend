/**
 * Coach Ty Leads — instant price rules for /price.
 *
 * 2026-12-11: Ty wants his own version of the instant price his first client's
 * customers get: an owner answers a few questions about the business and sees
 * their own price, as their choice, with no sales call in the way.
 *
 * DRAFT NUMBERS. Every figure below is a starting point from Ty's Dec 10 call
 * (about $1,000 build + $97/mo to own it, $497/mo done for you). The scope
 * adders are proposals. Nothing here is final until Ty says so — change the
 * numbers in this one object and the page follows.
 */

export type TownsTier = 0 | 1 | 2; // 1-5, 6-15, 16+
export type ServicesTier = 0 | 1 | 2; // 1-3, 4-6, 7+

export const PRICE_RULES = {
  ownIt: {
    /** One-time build: trade site, up to 5 towns, up to 3 priced services. */
    buildBase: 1000,
    townsAdd: [0, 250, 500] as const,
    servicesAdd: [0, 200, 400] as const,
    /** Hosting, the instant price, text-back and the tools behind them. */
    monthly: 97,
  },
  doneForYou: {
    monthlyBase: 497,
    /** Added per size step above the smallest two (towns tier + services tier). */
    perSizeStep: 100,
    setup: 0,
    term: '90 days, then month to month',
  },
} as const;

export interface Quote {
  ownIt: { build: number; monthly: number };
  doneForYou: { monthly: number; setup: number; term: string };
}

export function quoteFor(towns: TownsTier, services: ServicesTier): Quote {
  const o = PRICE_RULES.ownIt;
  const d = PRICE_RULES.doneForYou;
  const size = towns + services; // 0..4
  return {
    ownIt: {
      build: o.buildBase + o.townsAdd[towns] + o.servicesAdd[services],
      monthly: o.monthly,
    },
    doneForYou: {
      monthly: d.monthlyBase + d.perSizeStep * Math.max(0, size - 1),
      setup: d.setup,
      term: d.term,
    },
  };
}

export const usd = (n: number) => `$${n.toLocaleString('en-US')}`;
