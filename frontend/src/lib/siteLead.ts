/**
 * Saves a Growth Score or /apply lead through /api/site-lead.
 *
 * keepalive lets the request finish when the page moves on to the report or
 * the owner closes the tab. Resolves false on any failure and never throws, so
 * each form decides what an unsaved lead means for the person filling it in.
 */
export async function saveSiteLead(lead: Record<string, unknown>): Promise<boolean> {
  try {
    const r = await fetch('/api/site-lead', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(lead),
      keepalive: true,
    });
    const data = await r.json().catch(() => null);
    return r.ok && data?.ok === true;
  } catch {
    return false;
  }
}

/** Off-screen field that people never see and bots fill in. */
export const HONEYPOT_CLASS = 'absolute left-[-9999px] h-0 w-0 overflow-hidden';
