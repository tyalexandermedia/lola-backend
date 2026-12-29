/**
 * POST /api/purchase-welcome: a Stripe webhook that welcomes a new client.
 *
 * Why this exists (2026-12-29): the backend sends this email through Resend,
 * which rejects its key, so a client who paid and closed the tab never got the
 * link to the setup form, and nobody told Ty they had paid. This sends both
 * through HighLevel, the route /api/price-lead already uses.
 *
 * Stripe setup: a webhook endpoint for checkout.session.completed pointing at
 * https://www.coachtyleads.com/api/purchase-welcome. It sits beside the
 * backend's own webhook and replaces nothing.
 *
 * No signing secret is needed because the event is not trusted: the backend
 * asks Stripe whether that session was really paid before anything is sent.
 * Any answer other than 2xx makes Stripe try again later, for up to 3 days, so
 * a short outage delays the welcome instead of losing it.
 */

import {
  LOCATION_ID, alertTy, clip, emailOk, esc, ghl, logFailure, readBody, usPhone,
  type Env,
} from './_hl.js';

const BACKEND = 'https://lola-backend-production.up.railway.app';
const SITE = 'https://www.coachtyleads.com';

/** Tags double as the record of what was already done, so retries don't repeat it. */
const WELCOMED = 'welcome-sent';
const CLIENT = 'paid-client';

export interface Purchase {
  sessionId: string;
  email: string;
  phone: string;
  name: string;
  amount: string;
}

/** Returns the purchase, or the reason this event isn't a new client. */
export function parsePurchase(event: any): Purchase | string {
  if (event?.type !== 'checkout.session.completed') return 'other_event';
  const s = event.data?.object;
  const sessionId = clip(s?.id, 200);
  if (!/^cs_\w+$/.test(sessionId)) return 'bad_session';
  if (s.payment_status !== 'paid') return 'unpaid';
  // This Stripe account also sells other things. Checkout made by the site
  // names the plan; nothing else gets the plan's welcome.
  if (clip(s.metadata?.plan, 20).toLowerCase() !== 'growth') return 'other_product';
  const email = clip(s.customer_details?.email, 120).toLowerCase();
  if (!emailOk(email)) return 'no_email';
  const cents = Number(s.amount_total);
  return {
    sessionId,
    email,
    phone: usPhone(clip(s.customer_details?.phone, 30)),
    name: clip(s.customer_details?.name, 80),
    amount: Number.isFinite(cents) ? `$${(cents / 100).toLocaleString('en-US', { maximumFractionDigits: 2 })}` : '',
  };
}

export function welcomeEmail(firstName: string, sessionId: string): { subject: string; html: string } {
  const form = `${SITE}/apply?session_id=${encodeURIComponent(sessionId)}`;
  return {
    subject: "You're in. One 2-minute form, then I start",
    html: [
      `<p>Hi${firstName ? ` ${esc(firstName)}` : ''},</p>`,
      '<p>Your payment went through and your plan is active. Thank you.</p>',
      '<p>I need one thing before I start: your trade, the towns you work in and the jobs you want more of. It takes about two minutes.</p>',
      `<p><a href="${form}"><b>Fill in the setup form</b></a></p>`,
      "<p>If you already filled it in, you're all set. You'll look over a preview before anything goes live.</p>",
      '<p>Questions? Text me at (727) 300-6573.</p>',
      '<p>Ty<br>Coach Ty Leads</p>',
    ].join('\n'),
  };
}

/** Asks the backend, which asks Stripe. Anything but a clear yes is a no. */
async function reallyPaid(sessionId: string): Promise<boolean> {
  // TEST BRANCH ONLY, never merge: one made-up payment for the labelled test contact.
  if (process.env.VERCEL_ENV === 'preview' && sessionId === 'cs_test_claude_delete_me') return true;
  const r = await fetch(`${BACKEND}/checkout/verify?session_id=${encodeURIComponent(sessionId)}`);
  const v: any = r.ok ? await r.json() : null;
  return v?.paid === true;
}

export async function welcome(p: Purchase, env: Env) {
  const token = env.GHL_PRICE_TOKEN?.trim();
  if (!token) return { status: 503, body: { ok: false, reason: 'not_configured' } };
  if (!(await reallyPaid(p.sessionId))) return { status: 409, body: { ok: false, reason: 'not_verified' } };

  const locationId = env.GHL_LOCATION_ID?.trim() || LOCATION_ID;
  const [firstName = '', ...rest] = p.name.split(/\s+/).filter(Boolean);
  const upsert = (extra: object) => ghl(token, '/contacts/upsert', {
    locationId, email: p.email, ...(p.phone ? { phone: p.phone } : {}), ...extra,
  });
  const contact = (await upsert({}))?.contact;
  const contactId: string = contact?.id;
  if (!contactId) throw new Error('no contact id');
  const tags: string[] = contact.tags ?? [];
  const tag = (t: string) => ghl(token, `/contacts/${contactId}/tags`, { tags: [t] });

  let emailed = tags.includes(WELCOMED);
  if (!emailed) {
    try {
      const m = welcomeEmail(firstName, p.sessionId);
      await ghl(token, '/conversations/messages', { type: 'Email', contactId, ...m }, '2021-04-15');
      emailed = true;
    } catch (e: any) {
      logFailure('welcome email failed', e);
    }
    if (emailed) await tag(WELCOMED).catch((e: any) => logFailure('welcome tag failed', e));
  }

  let alerted = false;
  if (!tags.includes(CLIENT)) {
    const note = [
      'NEW CLIENT: paid on coachtyleads.com',
      `Name: ${p.name || '(not given)'}`,
      `Email: ${p.email}`,
      `Phone: ${p.phone || '(not given)'}`,
      `First payment: ${p.amount || '(not given)'}`,
      emailed
        ? 'The welcome email with the setup form went out.'
        : 'The welcome email has NOT gone out yet. It will be tried again. Text or email them the setup form to be safe.',
    ].join('\n');
    try {
      // Keep the name already on file; a card can be in someone else's name.
      if (!contact.firstName && firstName) await upsert({ firstName, lastName: rest.join(' ') });
      await ghl(token, `/contacts/${contactId}/notes`, { body: note });
    } catch (e: any) {
      logFailure('client note failed', e);
    }
    alerted = await alertTy(token, env, locationId, { subject: `NEW CLIENT PAID: ${p.name || p.email}`, note, contactId });
    if (alerted) await tag(CLIENT).catch((e: any) => logFailure('client tag failed', e));
  }

  return { status: emailed ? 200 : 502, body: { ok: emailed, emailed, alerted } };
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, reason: 'method' });
  }
  const p = parsePurchase(readBody(req));
  // A 200 tells Stripe there is nothing to retry.
  if (typeof p === 'string') return res.status(200).json({ ok: true, ignored: p });
  try {
    const out = await welcome(p, process.env);
    return res.status(out.status).json(out.body);
  } catch (e: any) {
    logFailure('purchase-welcome failed', e);
    return res.status(502).json({ ok: false, reason: 'failed' });
  }
}
