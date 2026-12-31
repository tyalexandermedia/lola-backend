/**
 * Shared HighLevel helpers for the lead functions in this folder.
 *
 * The leading underscore keeps Vercel from serving this file as an endpoint.
 */

const API = 'https://services.leadconnectorhq.com';

export type Env = Record<string, string | undefined>;

export const LOCATION_ID = 'ZGaVN1X7cuOVlz0kyr3i'; // Ty Alexander Media
export const PIPELINE = {
  id: 'GbKqvSUDhiEHDrEUPZRX', // Warm Inbound
  leadCaptured: 'eda2d9ca-3f1a-49c4-b267-795667eb3f05',
  proposal: 'ad84c8f5-9847-4cae-a935-7f0e168c8474',
};

/** Where new-lead and new-client alerts go. */
const DEFAULT_ALERT_EMAIL = 'ty@coachtyleads.com';

/**
 * Sender on emails to buyers and visitors. Without it HighLevel signs them
 * with the account's name, "Ty Alexander Media", which they don't know.
 */
// Kept apart from the alert address: moving alerts must not change who emails come from.
export const SENDER = 'Coach Ty Leads <ty@tyalexandermedia.com>';

const ALLOWED_HOST = /(^|\.)coachtyleads\.com$|^lola-[a-z0-9-]+\.vercel\.app$|^localhost$/;

/** False when a browser on some other site is calling us. */
export function originAllowed(req: any): boolean {
  const origin = String(req.headers?.origin || '');
  let host = '';
  try { host = origin ? new URL(origin).hostname : ''; } catch { host = ''; }
  return !host || ALLOWED_HOST.test(host);
}

export function readBody(req: any): any {
  if (typeof req.body !== 'string') return req.body;
  try { return JSON.parse(req.body); } catch { return null; }
}

export const clip = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

export const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export const emailOk = (s: string) => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(s);

/** "+1XXXXXXXXXX", or '' when it isn't a 10-digit US number. */
export function usPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
  return digits.length === 10 ? `+1${digits}` : '';
}

export async function ghl(token: string, path: string, body: unknown, version = '2021-07-28'): Promise<any> {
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

export function logFailure(what: string, e: any) {
  console.error(what, e?.message, JSON.stringify(e?.detail ?? {}).slice(0, 300));
}

/**
 * Emails Ty that a lead came in, through the same HighLevel account.
 *
 * Every HighLevel workflow is still a draft, so without this a saved lead sits
 * in the pipeline and nobody is told. HighLevel can only email a contact, so
 * this keeps one contact for Ty, tagged site-alerts.
 *
 * GHL_ALERT_EMAIL sets the address, or "off" stops the alerts. Previews never
 * alert unless it is set. Never throws: the lead is already saved by now.
 */
export async function alertTy(
  token: string,
  env: Env,
  locationId: string,
  a: { subject: string; note: string; contactId: string },
): Promise<boolean> {
  const set = env.GHL_ALERT_EMAIL?.trim();
  const to = set || (env.VERCEL_ENV === 'production' ? DEFAULT_ALERT_EMAIL : '');
  if (!to || to.toLowerCase() === 'off') return false;
  try {
    const up = await ghl(token, '/contacts/upsert', { locationId, email: to, firstName: 'Coach Ty', source: 'site alerts' });
    const id: string = up?.contact?.id;
    if (!id) throw new Error('no alert contact id');
    await ghl(token, `/contacts/${id}/tags`, { tags: ['site-alerts'] });
    const link = `https://app.gohighlevel.com/v2/location/${locationId}/contacts/detail/${a.contactId}`;
    const html = `<p>${esc(a.note).replace(/\n/g, '<br>')}</p><p><a href="${link}">Open this lead in HighLevel</a></p>`;
    await ghl(token, '/conversations/messages', { type: 'Email', contactId: id, subject: a.subject, html }, '2021-04-15');
    return true;
  } catch (e: any) {
    logFailure('lead alert failed', e);
    return false;
  }
}
