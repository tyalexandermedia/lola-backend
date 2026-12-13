/**
 * POST /api/price-lead — saves an instant-price lead straight into HighLevel.
 *
 * Why this exists (2026-12-13): /price showed a price but captured nobody; the
 * only ways out were a text the owner sends themselves or the 20-minute call.
 * Ty asked for leads without calls. The older site-to-HighLevel route
 * (Railway backend -> Inbound Webhook workflow) still waits on a workflow that
 * HighLevel won't let us publish from here, so this function skips it: it
 * talks to the HighLevel API directly with a Private Integration token.
 *
 * Two events from the page:
 *   kind "quote" — after the 5 questions + name/phone/email. Upserts the
 *                  contact (tag instant-price), adds a note with the answers and
 *                  both prices, opens an opportunity in the Warm Inbound
 *                  pipeline, and emails the owner a copy of their price.
 *   kind "start" — they tapped "Start with this plan". Tags ready-to-start,
 *                  adds a note, moves the opportunity to the start stage.
 *
 * Safe by default (repo rule): with no GHL_PRICE_TOKEN set this returns 503
 * {ok:false, reason:"not_configured"} and the page still shows the price.
 *
 * Env (Vercel project lola-seo):
 *   GHL_PRICE_TOKEN       required. HighLevel Private Integration token for the
 *                         Ty Alexander Media sub-account. Scopes: contacts.write,
 *                         opportunities.write, conversations/message.write.
 *   GHL_LOCATION_ID       default ZGaVN1X7cuOVlz0kyr3i (Ty Alexander Media)
 *   GHL_PIPELINE_ID       default Warm Inbound
 *   GHL_STAGE_ID          default Warm Inbound / Lead Captured
 *   GHL_START_STAGE_ID    default Warm Inbound / Proposal
 *   GHL_SEND_QUOTE_EMAIL  "false" turns off the emailed copy (on by default)
 *   GHL_NOTIFY_BCC        optional address that gets a hidden copy of each
 *                         quote email, so Ty hears about every new lead
 *
 * Prices are NOT trusted from the browser for anything but the note text; the
 * note says "as shown on the page". The page's price rules live in
 * src/lib/instantPrice.ts.
 */

const API = 'https://services.leadconnectorhq.com';
const DEFAULTS = {
  location: 'ZGaVN1X7cuOVlz0kyr3i',
  pipeline: 'GbKqvSUDhiEHDrEUPZRX', // Warm Inbound
  stage: 'eda2d9ca-3f1a-49c4-b267-795667eb3f05', // Lead Captured
  startStage: 'ad84c8f5-9847-4cae-a935-7f0e168c8474', // Proposal
};

const ALLOWED_HOST = /(^|\.)coachtyleads\.com$|^lola-[a-z0-9-]+\.vercel\.app$|^localhost$/;

type Kind = 'quote' | 'start';

export interface LeadInput {
  kind: Kind;
  firstName: string;
  business: string;
  phone: string;
  email: string;
  trade: string;
  headache: string;
  website: string;
  towns: string;
  services: string;
  ownIt: string; // display text, e.g. "$1,200 one-time build, then $97/month"
  doneForYou: string; // display text
  dfyMonthly: number;
  plan?: 'own' | 'dfy';
  company?: string; // honeypot: real people never fill it
}

const clip = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

/** Cleans and checks the body. Returns an error string or the clean lead. */
export function parseLead(body: any): LeadInput | string {
  if (!body || typeof body !== 'object') return 'bad_body';
  const kind = body.kind === 'start' ? 'start' : body.kind === 'quote' ? 'quote' : null;
  if (!kind) return 'bad_kind';
  const email = clip(body.email, 120).toLowerCase();
  const digits = clip(body.phone, 30).replace(/\D/g, '');
  const phone10 = digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits;
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) return 'bad_email';
  if (phone10.length !== 10) return 'bad_phone';
  const firstName = clip(body.firstName, 40);
  if (!firstName) return 'bad_name';
  const plan = body.plan === 'own' || body.plan === 'dfy' ? body.plan : undefined;
  if (kind === 'start' && !plan) return 'bad_plan';
  const dfy = Number(body.dfyMonthly);
  return {
    kind,
    firstName,
    business: clip(body.business, 60),
    phone: `+1${phone10}`,
    email,
    trade: clip(body.trade, 40),
    headache: clip(body.headache, 80),
    website: clip(body.website, 80),
    towns: clip(body.towns, 30),
    services: clip(body.services, 30),
    ownIt: clip(body.ownIt, 120),
    doneForYou: clip(body.doneForYou, 160),
    dfyMonthly: Number.isFinite(dfy) && dfy > 0 && dfy < 10000 ? Math.round(dfy) : 0,
    plan,
    company: clip(body.company, 60),
  };
}

const planName = (p?: 'own' | 'dfy') => (p === 'own' ? 'Own it' : p === 'dfy' ? 'Done for you' : '');

export function noteFor(l: LeadInput): string {
  if (l.kind === 'start') {
    return [
      `READY TO START: ${planName(l.plan)} (tapped on coachtyleads.com/price)`,
      `Price shown: ${l.plan === 'own' ? l.ownIt : l.doneForYou}`,
      'Next: text them to confirm the plan in writing and send the start link.',
    ].join('\n');
  }
  return [
    'Instant price from coachtyleads.com/price (no call)',
    `Business: ${l.business || '(not given)'}`,
    `Trade: ${l.trade}`,
    `Biggest headache: ${l.headache}`,
    `Website today: ${l.website}`,
    `Size: ${l.towns}, ${l.services}`,
    'Prices as shown on the page:',
    `- Own it: ${l.ownIt}`,
    `- Done for you: ${l.doneForYou}`,
  ].join('\n');
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export function quoteEmail(l: LeadInput): { subject: string; html: string } {
  const who = l.business || 'your business';
  return {
    subject: `Your price for ${who}`,
    html: [
      `<p>Hi ${esc(l.firstName)},</p>`,
      `<p>Here's the price you got on coachtyleads.com for ${esc(who)} (${esc(l.towns)}, ${esc(l.services)}):</p>`,
      `<p><b>Own it:</b> ${esc(l.ownIt)}<br><b>Done for you:</b> ${esc(l.doneForYou)}</p>`,
      `<p>When you're ready, open your price again at <a href="https://www.coachtyleads.com/price">coachtyleads.com/price</a> and tap Start, or just reply to this email with the plan you want. No call needed.</p>`,
      `<p>Ty<br>Coach Ty Leads</p>`,
    ].join('\n'),
  };
}

async function ghl(token: string, path: string, body: unknown, version = '2021-07-28'): Promise<any> {
  const r = await fetch(`${API}${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      Version: version,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(body),
  });
  const text = await r.text();
  let data: any = null;
  try { data = JSON.parse(text); } catch { data = { raw: text.slice(0, 300) }; }
  if (!r.ok) {
    const err: any = new Error(`ghl ${path} ${r.status}`);
    err.detail = data;
    throw err;
  }
  return data;
}

export async function saveLead(l: LeadInput, env: Record<string, string | undefined>) {
  const token = env.GHL_PRICE_TOKEN?.trim();
  if (!token) return { status: 503, body: { ok: false, reason: 'not_configured' } };
  const locationId = env.GHL_LOCATION_ID?.trim() || DEFAULTS.location;
  const pipelineId = env.GHL_PIPELINE_ID?.trim() || DEFAULTS.pipeline;
  const stage = env.GHL_STAGE_ID?.trim() || DEFAULTS.stage;
  const startStage = env.GHL_START_STAGE_ID?.trim() || DEFAULTS.startStage;

  // 1. Contact. Upsert matches an existing contact by email/phone. Tags are
  //    added separately so we never wipe tags the contact already has.
  const up = await ghl(token, '/contacts/upsert', {
    locationId,
    firstName: l.firstName,
    email: l.email,
    phone: l.phone,
    companyName: l.business || undefined,
    source: 'coachtyleads.com instant price',
  });
  const contactId: string = up?.contact?.id;
  if (!contactId) throw new Error('no contact id');
  const tags = ['instant-price', l.trade ? `trade-${l.trade.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '')}` : ''];
  if (l.kind === 'start') tags.push('ready-to-start', l.plan === 'own' ? 'plan-own-it' : 'plan-done-for-you');
  await ghl(token, `/contacts/${contactId}/tags`, { tags: tags.filter(Boolean) });

  // 2. Note with everything they answered (or the plan they picked).
  await ghl(token, `/contacts/${contactId}/notes`, { body: noteFor(l) });

  // 3. Opportunity in the pipeline (upsert keeps one per contact/pipeline).
  const who = l.business || l.firstName;
  const warnings: string[] = [];
  try {
    await ghl(token, '/opportunities/upsert', {
      locationId,
      pipelineId,
      contactId,
      name: l.kind === 'start' ? `${who}: ready to start (${planName(l.plan)})` : `${who}: instant price`,
      status: 'open',
      pipelineStageId: l.kind === 'start' ? startStage : stage,
      monetaryValue: l.dfyMonthly || undefined,
    });
  } catch (e: any) {
    warnings.push('opportunity');
    console.error('price-lead opportunity failed', e?.message, JSON.stringify(e?.detail ?? {}).slice(0, 300));
  }

  // 4. Emailed copy of their price (quote only). Sent from the sub-account's
  //    own email; a failure here never loses the lead.
  let emailed = false;
  if (l.kind === 'quote' && env.GHL_SEND_QUOTE_EMAIL?.trim().toLowerCase() !== 'false') {
    try {
      const m = quoteEmail(l);
      const bcc = env.GHL_NOTIFY_BCC?.trim();
      await ghl(
        token,
        '/conversations/messages',
        { type: 'Email', contactId, subject: m.subject, html: m.html, ...(bcc ? { emailBcc: [bcc] } : {}) },
        '2021-04-15',
      );
      emailed = true;
    } catch (e: any) {
      warnings.push('email');
      console.error('price-lead email failed', e?.message, JSON.stringify(e?.detail ?? {}).slice(0, 300));
    }
  }

  return { status: 200, body: { ok: true, emailed, warnings } };
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, reason: 'method' });
  }
  const origin = String(req.headers?.origin || '');
  let host = '';
  try { host = origin ? new URL(origin).hostname : ''; } catch { host = ''; }
  if (host && !ALLOWED_HOST.test(host)) return res.status(403).json({ ok: false, reason: 'origin' });

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = null; } }
  const lead = parseLead(body);
  if (typeof lead === 'string') return res.status(400).json({ ok: false, reason: lead });
  // Honeypot: pretend it worked so bots learn nothing.
  if (lead.company) return res.status(200).json({ ok: true, emailed: false, warnings: [] });

  try {
    const out = await saveLead(lead, process.env);
    return res.status(out.status).json(out.body);
  } catch (e: any) {
    console.error('price-lead failed', e?.message, JSON.stringify(e?.detail ?? {}).slice(0, 300));
    return res.status(502).json({ ok: false, reason: 'save_failed' });
  }
}
