/**
 * POST /api/page-lead: an owner on /yours tapped "Set mine up".
 *
 * Saves them to HighLevel by the same direct route as /api/price-lead, emails
 * them their sample page, alerts Ty, and says whether they can pay right now.
 *
 * Paying: PAY_LINK is a Stripe Payment Link ($497 a month plus the $497 setup,
 * metadata plan=growth, success redirect to /start?session_id=...). It is a
 * public URL, not a secret. Blank means the page never offers payment and the
 * lead goes to Ty by text, which is the safe default.
 *
 * Area: one client per trade, per area (docs/PRICING.md). TAKEN lists what is
 * spoken for. Update it when a client signs. A taken area is never charged.
 *
 * Previews save nothing and send nothing. They answer as the live page would, so
 * the whole path can be tried without touching HighLevel.
 */

import {
  LOCATION_ID, PIPELINE, alertTy, clip, emailOk, esc, ghl, logFailure, originAllowed, readBody, usPhone, SENDER,
  type Env,
} from './_hl.js';

const PAY_LINK = 'https://buy.stripe.com/3cI9AScumdVdeU1f1L3oA0d';

/** Trades and places that already have a client. Tampa Bay soft wash, for now.
 *  Same six counties as lib/checkoutPlan.ts on pay-on-site-preview: change both. */
const TAKEN: ReadonlyArray<{ trade: string; zips: RegExp; towns: ReadonlyArray<string> }> = [
  {
    trade: 'wash',
    zips: /^(335|336|337|342|346)\d\d$/,
    towns: [
      'tampa', 'tampa bay', 'st petersburg', 'saint petersburg', 'st pete', 'saint pete', 'st pete beach', 'clearwater', 'clearwater beach',
      'largo', 'dunedin', 'palm harbor', 'tarpon springs', 'safety harbor', 'oldsmar', 'east lake', 'crystal beach', 'ozona', 'seminole',
      'pinellas park', 'pinellas', 'pinellas county', 'indian rocks beach', 'belleair', 'belleair bluffs', 'madeira beach', 'treasure island',
      'holiday', 'new port richey', 'port richey', 'trinity', 'odessa', 'hudson', 'bayonet point', 'land o lakes', 'lutz', 'wesley chapel',
      'pasco', 'pasco county', 'zephyrhills', 'dade city', 'spring hill', 'hernando', 'hernando county', 'brooksville', 'brandon', 'riverview',
      'valrico', 'plant city', 'temple terrace', 'town n country', 'westchase', 'citrus park', 'carrollwood', 'hillsborough', 'hillsborough county',
      'ruskin', 'apollo beach', 'sun city center', 'sarasota', 'sarasota county', 'bradenton', 'bradenton beach', 'manatee', 'manatee county',
      'lakewood ranch', 'palmetto', 'ellenton', 'parrish', 'siesta key', 'longboat key', 'anna maria', 'holmes beach', 'osprey', 'nokomis', 'venice',
    ],
  },
];

export type Area = 'open' | 'taken' | 'unknown';

/** Is this trade already spoken for here? Only Florida towns can match. */
export function areaFor(trade: string, place: string): Area {
  const raw = place.toLowerCase().replace(/[.'\u2019]/g, '').replace(/\s+/g, ' ').trim();
  const zip = raw.match(/\b\d{5}\b/)?.[0] || '';
  const [head, ...rest] = raw.replace(/\b\d{5}(-\d{4})?\b/, '').split(',').map((x) => x.trim());
  let town = head.replace(/-/g, ' ');
  let state = rest.join(' ').trim();
  const tail = town.match(/^(.+?) (fl|fla|florida)$/);
  if (tail) { town = tail[1]; state = 'fl'; }
  if (!town && !zip) return 'unknown';
  const florida = !state || /^(fl|fla|florida)\b/.test(state);
  for (const t of TAKEN) {
    if (t.trade !== trade) continue;
    if (zip && t.zips.test(zip)) return 'taken';
    if (florida && t.towns.includes(town)) return 'taken';
  }
  return 'open';
}

const TRADES: Record<string, string> = {
  wash: 'Soft wash or pressure washing', pool: 'Pool service', lawn: 'Lawn care', hvac: 'HVAC', plumb: 'Plumbing', roof: 'Roofing',
  clean: 'House cleaning', other: 'Something else',
};

export interface PageLead {
  firstName: string; business: string; phone: string; email: string; trade: string; town: string;
  prices: string; job: string; sample: string; from: string; company: string;
}

export function parsePageLead(body: any): PageLead | string {
  if (!body || typeof body !== 'object') return 'bad_body';
  const email = clip(body.email, 120).toLowerCase();
  const phone = usPhone(clip(body.phone, 30));
  const firstName = clip(body.firstName, 40);
  const business = clip(body.business, 60);
  const town = clip(body.town, 60);
  const trade = clip(body.trade, 10);
  if (!emailOk(email)) return 'bad_email';
  if (!phone) return 'bad_phone';
  if (!firstName) return 'bad_name';
  if (!business) return 'bad_business';
  if (!town) return 'bad_town';
  if (!Object.prototype.hasOwnProperty.call(TRADES, trade)) return 'bad_trade';
  const sample = clip(body.sample, 700);
  return {
    firstName, business, phone, email, trade, town,
    prices: clip(body.prices, 400), job: clip(body.job, 12),
    // Only our own fragment format, so a link in the email can't be bent.
    sample: /^#b=[\w%.!~*'()-]+(&[tcsp]=[\w%.:!~*'()-]*)*$/.test(sample) ? sample : '',
    from: clip(body.from, 24).replace(/[^\w-]/g, ''),
    company: clip(body.company, 60),
  };
}

const sampleUrl = (l: PageLead) => `https://www.coachtyleads.com/yours${l.sample}`;

export function pageNote(l: PageLead, area: Area): string {
  return [
    'Asked to have their price page set up, from coachtyleads.com/yours',
    `Business: ${l.business}`,
    `Trade: ${TRADES[l.trade]}`,
    `Town: ${l.town}`,
    area === 'taken' ? 'AREA TAKEN: you already have a client for this trade there. They were told so and not offered payment.' : `Area: ${area}`,
    `Prices they typed: ${l.prices || 'none, they left the samples'}`,
    `Job they tried: ${l.job || '(none)'}`,
    `Came from: ${l.from || 'direct'}`,
    `Their sample: ${sampleUrl(l)}`,
  ].join('\n');
}

export function pageEmail(l: PageLead, area: Area): { subject: string; html: string } {
  const next = area === 'taken'
    ? `<p>I already work with a company in your trade around ${esc(l.town)}, and I only take one per area, so I can't set yours up there. The sample is yours to keep.</p>`
    : '<p>The prices on it are samples until we put yours in. From $497 a month, plus a one-time setup from $497. 90 days, then month to month. Reply here with any question.</p>';
  return {
    subject: `The sample price page for ${l.business}`,
    html: [
      `<p>Hi ${esc(l.firstName)},</p>`,
      `<p>Here's the sample you made for ${esc(l.business)}: <a href="${esc(sampleUrl(l))}">open your page</a>. Show it to whoever you decide things with.</p>`,
      next,
      '<p>Ty<br>Coach Ty Leads<br>ty@coachtyleads.com</p>',
    ].join('\n'),
  };
}

/** The payment page with their email filled in, or '' when they can't pay here. */
export function payUrl(link: string, l: PageLead, area: Area): string {
  if (!link || area !== 'open') return '';
  return `${link}?prefilled_email=${encodeURIComponent(l.email)}`;
}

export async function savePageLead(l: PageLead, env: Env) {
  const area = areaFor(l.trade, l.town);
  if (env.VERCEL_ENV !== 'production') {
    return { status: 200, body: { ok: true, preview: true, area, emailed: false, pay: '', warnings: [] } };
  }
  const token = env.GHL_PRICE_TOKEN?.trim();
  if (!token) return { status: 503, body: { ok: false, reason: 'not_configured' } };
  const locationId = env.GHL_LOCATION_ID?.trim() || LOCATION_ID;

  const up = await ghl(token, '/contacts/upsert', {
    locationId, firstName: l.firstName, email: l.email, phone: l.phone, companyName: l.business, source: 'coachtyleads.com price page',
  });
  const contactId: string = up?.contact?.id;
  if (!contactId) throw new Error('no contact id');

  const note = pageNote(l, area);
  const warnings: string[] = [];
  const attempt = async (what: string, run: () => Promise<unknown>) => {
    try { await run(); return true; } catch (e: any) { warnings.push(what); logFailure(`page-lead ${what} failed`, e); return false; }
  };
  const tags = ['own-price-page', `trade-${l.trade}`];
  if (area === 'taken') tags.push('area-taken');
  await attempt('tags', () => ghl(token, `/contacts/${contactId}/tags`, { tags }));
  await attempt('note', () => ghl(token, `/contacts/${contactId}/notes`, { body: note }));

  if (area !== 'taken') {
    // Create, never upsert: see site-lead.ts. A duplicate is refused, which is fine.
    await attempt('opportunity', async () => {
      try {
        await ghl(token, '/opportunities/', {
          locationId, contactId, name: `${l.business}: price page`, status: 'open', monetaryValue: 497,
          pipelineId: env.GHL_PIPELINE_ID?.trim() || PIPELINE.id,
          pipelineStageId: env.GHL_STAGE_ID?.trim() || PIPELINE.leadCaptured,
        });
      } catch (e: any) {
        if (!/duplicate/i.test(JSON.stringify(e?.detail ?? {}))) throw e;
      }
    });
  }
  const m = pageEmail(l, area);
  const emailed = await attempt('email', () => ghl(token, '/conversations/messages', { type: 'Email', contactId, emailFrom: SENDER, subject: m.subject, html: m.html }, '2021-04-15'));
  await alertTy(token, env, locationId, {
    subject: area === 'taken' ? `Area taken: ${l.business}` : `Wants their price page set up: ${l.business}`,
    note: [`Name: ${l.firstName}`, `Phone: ${l.phone}`, `Email: ${l.email}`, '', note].join('\n'),
    contactId,
  });
  return { status: 200, body: { ok: true, area, emailed, pay: payUrl(PAY_LINK, l, area), warnings } };
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, reason: 'method' });
  }
  if (!originAllowed(req)) return res.status(403).json({ ok: false, reason: 'origin' });
  const lead = parsePageLead(readBody(req));
  if (typeof lead === 'string') return res.status(400).json({ ok: false, reason: lead });
  // Honeypot: pretend it worked so bots learn nothing.
  if (lead.company) return res.status(200).json({ ok: true, area: 'open', emailed: false, pay: '', warnings: [] });
  try {
    const out = await savePageLead(lead, process.env);
    return res.status(out.status).json(out.body);
  } catch (e: any) {
    logFailure('page-lead failed', e);
    return res.status(502).json({ ok: false, reason: 'save_failed' });
  }
}
