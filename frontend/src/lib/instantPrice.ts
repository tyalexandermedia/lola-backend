/**
 * Coach Ty Leads — instant price rules for /price.
 *
 * 2026-12-11: Ty wants his own version of the instant price his first client's
 * customers get: an owner answers a few questions about the business and sees
 * their own price, as their choice, with no sales call in the way.
 *
 * 2026-12-11: Ty set $97/mo hosting for own-it, and done-for-you keeps the
 * one-time setup from $497 with no discount (his call, same day). The scope adders below are still starting points; every figure is a starting point from Ty's Dec 10 call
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
    /** Hosting, to keep the site and system online. Ty's pick, 2026-12-11. */
    monthly: 97,
  },
  doneForYou: {
    monthlyBase: 497,
    /** Added per size step above the smallest two (towns tier + services tier). */
    perSizeStep: 100,
    /** One-time setup, shown as "from": complex sites are quoted separately. */
    setup: 497,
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

/** The start terms, word for word, on every page and in the pre-call video. */
export const TERM_LINE = `${PRICE_RULES.doneForYou.term[0].toUpperCase()}${PRICE_RULES.doneForYou.term.slice(1)}.`;

/** The lowest done-for-you price, for "from $497/month" lines. */
export const FROM_MONTHLY = usd(PRICE_RULES.doneForYou.monthlyBase);

export type IncludedItem = { item: string; detail: string; own: boolean; dfy: boolean };

/**
 * Everything in the system, and which way of working includes it. Built from
 * what the first client's system actually runs. One list, used on /price, on
 * the homepage and in the pre-call video script, so all three say the same.
 */
export const WHAT_YOU_GET: ReadonlyArray<{ group: string; rows: ReadonlyArray<IncludedItem> }> = [
  {
    group: 'Your website, built for you',
    rows: [
      { item: 'A new website for your business', detail: 'I build it for your trade, fast on phones, with your logo, photos and reviews.', own: true, dfy: true },
      { item: 'A page for each service and town', detail: 'So people searching in your towns land on a page made for them.', own: true, dfy: true },
    ],
  },
  {
    group: 'Your prices online',
    rows: [
      { item: 'Customers see your price by address', detail: 'They type their address and get a price. I set it up from your own price rules.', own: true, dfy: true },
      { item: 'They accept it and pick a day', detail: 'So jobs come in booked, not just as questions.', own: true, dfy: true },
    ],
  },
  {
    group: 'Your leads, followed up',
    rows: [
      { item: 'Missed calls texted back, new leads followed up', detail: 'Missed calls get a text back. New leads get a follow-up by text or email.', own: true, dfy: true },
      { item: 'Every lead sent to your phone', detail: 'Who they are, where the job is and what they want, so you know who to call.', own: true, dfy: true },
      { item: 'Your customers asked for reviews', detail: 'After a job, they get a text asking for a Google review.', own: true, dfy: true },
    ],
  },
  {
    group: 'Run for you every month',
    rows: [
      { item: 'Your Google profile, kept active', detail: 'I handle the posts, photos and updates that help you show up on the map.', own: false, dfy: true },
      { item: 'Your website, kept current', detail: 'Up to two changes a month. Text me what you need and I do it.', own: false, dfy: true },
      { item: 'Price changes when you ask', detail: 'Text me a new price and I update it.', own: false, dfy: true },
      { item: 'A monthly report in plain English', detail: 'Leads, booked jobs and reviews, so you can check my work.', own: false, dfy: true },
      { item: 'A direct line to me', detail: 'You text Ty, not a support ticket.', own: false, dfy: true },
    ],
  },
];
