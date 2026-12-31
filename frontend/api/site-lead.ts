/**
 * POST /api/site-lead: saves Growth Score and /apply leads into HighLevel.
 *
 * Why this exists (2026-12-28): both forms only reached the Railway backend.
 * Its HighLevel bridge was never switched on and its email key is rejected, so
 * an owner saw "Got it" and the lead went nowhere anyone would look. This uses
 * the same direct route and token as /api/price-lead, which works.
 *
 * Kinds:
 *   "score"       sent when the owner taps for their score, before scoring
 *                 starts, so a slow or failed score never loses the lead.
 *   "score_done"  adds the finished score to that contact as a note, and
 *                 emails the owner their copy when they gave an email.
 *   "apply"       an application from /apply. Emails them a confirmation.
 *
 * Both emails answer something the person just did and hold nothing else. They
 * go through HighLevel because the backend's email key is rejected.
 *
 * With no GHL_PRICE_TOKEN this returns 503 {ok:false, reason:"not_configured"}.
 */

import {
  LOCATION_ID, PIPELINE, SENDER, alertTy, clip, emailOk, esc, ghl, logFailure, originAllowed, readBody, usPhone,
  type Env,
} from './_hl.js';

type Kind = 'score' | 'score_done' | 'apply';

export interface SiteLead {
  kind: Kind;
  firstName: string;
  lastName: string;
  business: string;
  phone: string;
  email: string;
  trade: string;
  city: string;
  website: string;
  consent: boolean;
  paid: boolean; // came to /apply from checkout
  revenue: string;
  plan: string;
  frustration: string;
  score: number | null;
  reportUrl: string;
  company: string; // honeypot
}

export function parseSiteLead(body: any): SiteLead | string {
  if (!body || typeof body !== 'object') return 'bad_body';
  const kind = body.kind as Kind;
  if (kind !== 'score' && kind !== 'score_done' && kind !== 'apply') return 'bad_kind';
  const email = clip(body.email, 120).toLowerCase();
  const rawPhone = clip(body.phone, 30);
  const phone = usPhone(rawPhone);
  if (email && !emailOk(email)) return 'bad_email';
  if (rawPhone && !phone) return 'bad_phone';
  if (!email && !phone) return 'no_contact';
  const business = clip(body.business, 80);
  if (!business) return 'bad_business';
  const firstName = clip(body.firstName, 40);
  if (kind === 'apply' && (!firstName || !email)) return 'bad_name';
  const score = Number(body.score);
  const reportUrl = clip(body.reportUrl, 200);
  return {
    kind,
    firstName,
    lastName: clip(body.lastName, 40),
    business,
    phone,
    email,
    trade: clip(body.trade, 40),
    city: clip(body.city, 60),
    website: clip(body.website, 120),
    consent: body.consent === true,
    paid: body.paid === true,
    revenue: clip(body.revenue, 40),
    plan: clip(body.plan, 80),
    frustration: clip(body.frustration, 2000),
    score: body.score != null && Number.isFinite(score) && score >= 0 && score <= 100 ? Math.round(score) : null,
    reportUrl: /^https:\/\/www\.coachtyleads\.com\/r\/[\w-]+$/.test(reportUrl) ? reportUrl : '',
    company: clip(body.company, 60),
  };
}

export function siteNote(l: SiteLead): string {
  if (l.kind === 'score_done') {
    return [
      l.score === null ? 'Growth Score: not enough public data for a score' : `Growth Score: ${l.score} out of 100`,
      ...(l.reportUrl ? [`Report: ${l.reportUrl}`] : []),
    ].join('\n');
  }
  const reach = [`Phone: ${l.phone || '(not given)'}`, `Email: ${l.email || '(not given)'}`];
  if (l.kind === 'score') {
    return [
      'Growth Score request from coachtyleads.com/growth-score',
      `Business: ${l.business}`,
      `City: ${l.city}`,
      `Trade: ${l.trade}`,
      `Website: ${l.website || 'none yet'}`,
      ...reach,
      `OK to text and email about results: ${l.consent ? 'yes' : 'no'}`,
    ].join('\n');
  }
  return [
    l.paid ? 'Setup form from a client who came from checkout' : 'Application from coachtyleads.com/apply',
    `Name: ${l.firstName} ${l.lastName}`.trim(),
    `Business: ${l.business}`,
    `Trade: ${l.trade}`,
    `Website: ${l.website || 'none yet'}`,
    ...reach,
    `Monthly revenue: ${l.revenue}`,
    `Wants: ${l.plan}`,
    `Frustration: ${l.frustration || '(not given)'}`,
    ...(l.paid ? [] : ['The page promised a reply within 24 hours.']),
  ].join('\n');
}

/** The copy the person gets, or null when there is nothing to send. */
export function siteEmail(l: SiteLead): { subject: string; html: string } | null {
  if (!l.email) return null;
  const sign = ['<p>Questions? Text me at (727) 300-6573.</p>', '<p>Ty<br>Coach Ty Leads<br>ty@coachtyleads.com</p>'];
  if (l.kind === 'score_done') {
    if (!l.consent || !l.reportUrl) return null;
    return {
      subject: `Your Growth Score for ${l.business}`,
      html: [
        '<p>Hi,</p>',
        l.score === null
          ? `<p>Here's the report you asked for on ${esc(l.business)}. There wasn't enough public information to give you a fair number, so the report shows what I could and couldn't see.</p>`
          : `<p>${esc(l.business)} scored <b>${l.score} out of 100</b>.</p>`,
        `<p><a href="${l.reportUrl}"><b>Open your report</b></a> to see what's helping you and what's holding you back.</p>`,
        ...sign,
      ].join('\n'),
    };
  }
  if (l.kind === 'apply') {
    const got = [
      `Business: ${l.business}`,
      `Trade: ${l.trade}`,
      `Website: ${l.website || 'none yet'}`,
      ...(l.paid ? [] : [`Interested in: ${l.plan}`]),
    ];
    return {
      subject: l.paid ? 'Got it. I have what I need to start' : 'Got it. Your application is in',
      html: [
        `<p>Hi ${esc(l.firstName)},</p>`,
        l.paid
          ? "<p>Your setup form came through, and that's everything I need. I'll send you a preview to look over before anything goes live.</p>"
          : "<p>Your application came through. I read every one myself, and I'll reply within 24 hours.</p>",
        `<p>What you sent me:<br>${got.map(esc).join('<br>')}</p>`,
        ...sign,
      ].join('\n'),
    };
  }
  return null;
}

export async function saveSiteLead(l: SiteLead, env: Env) {
  const token = env.GHL_PRICE_TOKEN?.trim();
  if (!token) return { status: 503, body: { ok: false, reason: 'not_configured' } };
  const locationId = env.GHL_LOCATION_ID?.trim() || LOCATION_ID;
  const apply = l.kind === 'apply';

  // Only send what this form asked for, so a repeat visitor's record keeps
  // the name or address it already has.
  const up = await ghl(token, '/contacts/upsert', {
    locationId,
    companyName: l.business,
    ...(l.firstName ? { firstName: l.firstName } : {}),
    ...(l.lastName ? { lastName: l.lastName } : {}),
    ...(l.email ? { email: l.email } : {}),
    ...(l.phone ? { phone: l.phone } : {}),
    source: apply ? 'coachtyleads.com application' : 'coachtyleads.com growth score',
  });
  const contactId: string = up?.contact?.id;
  if (!contactId) throw new Error('no contact id');

  const note = siteNote(l);
  const warnings: string[] = [];
  const attempt = async (what: string, run: () => Promise<unknown>) => {
    try { await run(); } catch (e: any) { warnings.push(what); logFailure(`site-lead ${what} failed`, e); }
  };

  await attempt('note', () => ghl(token, `/contacts/${contactId}/notes`, { body: note }));

  let emailed = false;
  const mail = siteEmail(l);
  if (mail) {
    await attempt('email', async () => {
      await ghl(token, '/conversations/messages', { type: 'Email', contactId, emailFrom: SENDER, ...mail }, '2021-04-15');
      emailed = true;
    });
  }
  if (l.kind === 'score_done') return { status: 200, body: { ok: true, emailed, alerted: false, warnings } };

  await attempt('tags', () => ghl(token, `/contacts/${contactId}/tags`, { tags: [apply ? 'applied' : 'growth-score'] }));

  // Create, never upsert: an upsert would drag someone already at Proposal
  // back to an early stage. HighLevel refuses a duplicate, which is fine.
  await attempt('opportunity', async () => {
    try {
      await ghl(token, '/opportunities/', {
        locationId,
        pipelineId: env.GHL_PIPELINE_ID?.trim() || PIPELINE.id,
        pipelineStageId: env.GHL_STAGE_ID?.trim() || PIPELINE.leadCaptured,
        contactId,
        name: `${l.business}: ${apply ? 'application' : 'Growth Score'}`,
        status: 'open',
      });
    } catch (e: any) {
      if (!/duplicate/i.test(JSON.stringify(e?.detail ?? {}))) throw e;
    }
  });

  const alerted = await alertTy(token, env, locationId, {
    subject: apply ? `${l.paid ? 'Setup form' : 'New application'}: ${l.business}` : `New Growth Score lead: ${l.business}`,
    note,
    contactId,
  });
  return { status: 200, body: { ok: true, emailed, alerted, warnings } };
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, reason: 'method' });
  }
  if (!originAllowed(req)) return res.status(403).json({ ok: false, reason: 'origin' });
  const lead = parseSiteLead(readBody(req));
  if (typeof lead === 'string') return res.status(400).json({ ok: false, reason: lead });
  // Honeypot: pretend it worked so bots learn nothing.
  if (lead.company) return res.status(200).json({ ok: true, alerted: false, warnings: [] });
  try {
    const out = await saveSiteLead(lead, process.env);
    return res.status(out.status).json(out.body);
  } catch (e: any) {
    logFailure('site-lead failed', e);
    return res.status(502).json({ ok: false, reason: 'save_failed' });
  }
}
