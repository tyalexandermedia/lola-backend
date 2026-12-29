/**
 * POST /api/checkout-lead: tells Ty when an owner heads for payment, and again
 * once Stripe says they paid.
 *
 *   "checkout"  sent before the owner leaves for Stripe. Saved in HighLevel and
 *               emailed to Ty, so someone who stops at the card form can be
 *               followed up.
 *   "paid"      sent by /start after Stripe sends the owner back. The payment
 *               is checked with the backend first; a made-up session id does
 *               nothing. Then the owner gets the next step by email, because
 *               the backend's own email key (Resend) is rejected, and Ty gets
 *               told, because the webhook never told him.
 *
 * Same token, contact handling and alert as the other lead functions.
 */
import {
  LOCATION_ID, PIPELINE, alertTy, clip, emailOk, esc, ghl, logFailure, originAllowed, readBody, usPhone, type Env,
} from './_hl.js';

const BACKEND = 'https://lola-backend-production.up.railway.app';

export interface CheckoutLead {
  kind: 'checkout' | 'paid';
  business: string; firstName: string; email: string; phone: string;
  trade: string; zip: string; today: string; from: string; campaign: string; ad: string;
  sessionId: string; company: string;
}

export function parseCheckoutLead(b: any): CheckoutLead | string {
  if (!b || typeof b !== 'object') return 'bad_body';
  if (b.kind !== 'checkout' && b.kind !== 'paid') return 'bad_kind';
  const email = clip(b.email, 120).toLowerCase();
  if (!emailOk(email)) return 'bad_email';
  const phone = usPhone(clip(b.phone, 30));
  if (!phone) return 'bad_phone';
  const business = clip(b.business, 80);
  const firstName = clip(b.firstName, 40);
  if (!business || !firstName) return 'bad_name';
  const sessionId = clip(b.sessionId, 200);
  if (b.kind === 'paid' && !/^cs_[A-Za-z0-9_]+$/.test(sessionId)) return 'bad_session';
  return {
    kind: b.kind, business, firstName, email, phone, sessionId,
    trade: clip(b.trade, 40), zip: clip(b.zip, 5), today: clip(b.today, 160),
    from: clip(b.from, 40), campaign: clip(b.campaign, 60), ad: clip(b.ad, 60), company: clip(b.company, 60),
  };
}

export function checkoutNote(l: CheckoutLead): string {
  const who = [`Business: ${l.business}`, `Name: ${l.firstName}`, `Phone: ${l.phone}`, `Email: ${l.email}`];
  if (l.kind === 'paid') {
    return ['PAID on coachtyleads.com. Stripe confirmed it.', ...who, 'Next: send the written plan within 1 business day.'].join('\n');
  }
  const source = [l.from, l.campaign, l.ad].filter(Boolean).join(' / ');
  return [
    'Went to the payment page on coachtyleads.com. NOT paid yet.',
    ...who, `Trade: ${l.trade}`, `ZIP: ${l.zip}`, `Price shown: ${l.today}`,
    ...(source ? [`Came from: ${source}`] : []),
    'If no "PAID" email follows in 15 minutes, a short text from you is worth sending.',
  ].join('\n');
}

export function welcomeEmail(l: CheckoutLead): { subject: string; html: string } {
  const link = `https://www.coachtyleads.com/apply?session_id=${encodeURIComponent(l.sessionId)}`;
  return {
    subject: "You're in. One 2-minute step, then I start",
    html: [
      `<p>Hi ${esc(l.firstName)},</p>`,
      `<p>Your payment for ${esc(l.business)} went through. Thank you.</p>`,
      `<p>I need one thing: two minutes on your towns, your services and the jobs you want more of. <a href="${link}">Fill it in here</a>.</p>`,
      `<p>Within 1 business day I send your plan in writing. If you don't approve it, I refund everything you paid.</p>`,
      `<p>Ty<br>Coach Ty Leads<br>(727) 300-6573</p>`,
    ].join('\n'),
  };
}

/** True only when the backend has checked this session with Stripe. */
export async function isPaid(sessionId: string): Promise<boolean> {
  const r = await fetch(`${BACKEND}/checkout/verify?session_id=${encodeURIComponent(sessionId)}`);
  const d: any = await r.json().catch(() => null);
  return r.ok && d?.paid === true;
}

export async function saveCheckoutLead(l: CheckoutLead, env: Env) {
  if (l.kind === 'paid' && !(await isPaid(l.sessionId))) return { status: 402, body: { ok: false, reason: 'not_paid' } };
  const token = env.GHL_PRICE_TOKEN?.trim();
  if (!token) return { status: 503, body: { ok: false, reason: 'not_configured' } };
  const locationId = env.GHL_LOCATION_ID?.trim() || LOCATION_ID;

  const up = await ghl(token, '/contacts/upsert', {
    locationId, firstName: l.firstName, email: l.email, phone: l.phone, companyName: l.business,
    source: 'coachtyleads.com checkout',
  });
  const contactId: string = up?.contact?.id;
  if (!contactId) throw new Error('no contact id');

  const warnings: string[] = [];
  const attempt = async (what: string, run: () => Promise<unknown>) => {
    try { await run(); } catch (e: any) { warnings.push(what); logFailure(`checkout-lead ${what} failed`, e); }
  };
  const note = checkoutNote(l);
  await attempt('note', () => ghl(token, `/contacts/${contactId}/notes`, { body: note }));
  await attempt('tags', () => ghl(token, `/contacts/${contactId}/tags`, { tags: [l.kind === 'paid' ? 'paid-client' : 'checkout-started'] }));
  await attempt('opportunity', () => ghl(token, '/opportunities/upsert', {
    locationId, pipelineId: env.GHL_PIPELINE_ID?.trim() || PIPELINE.id, contactId,
    name: `${l.business}: ${l.kind === 'paid' ? 'paid' : 'at checkout'}`,
    status: l.kind === 'paid' ? 'won' : 'open',
    pipelineStageId: env.GHL_START_STAGE_ID?.trim() || PIPELINE.proposal,
  }));
  if (l.kind === 'paid') {
    await attempt('email', () => {
      const m = welcomeEmail(l);
      return ghl(token, '/conversations/messages', { type: 'Email', contactId, ...m }, '2021-04-15');
    });
  }
  const alerted = await alertTy(token, env, locationId, {
    subject: l.kind === 'paid' ? `PAID: ${l.business}` : `At checkout, not paid yet: ${l.business}`,
    note, contactId,
  });
  return { status: 200, body: { ok: true, alerted, warnings } };
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, reason: 'method' });
  }
  if (!originAllowed(req)) return res.status(403).json({ ok: false, reason: 'origin' });
  const lead = parseCheckoutLead(readBody(req));
  if (typeof lead === 'string') return res.status(400).json({ ok: false, reason: lead });
  if (lead.company) return res.status(200).json({ ok: true, alerted: false, warnings: [] });
  try {
    const out = await saveCheckoutLead(lead, process.env);
    return res.status(out.status).json(out.body);
  } catch (e: any) {
    logFailure('checkout-lead failed', e);
    return res.status(502).json({ ok: false, reason: 'save_failed' });
  }
}
