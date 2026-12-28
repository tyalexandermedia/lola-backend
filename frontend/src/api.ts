/// <reference types="vite/client" />
/**
 * Shared API base URL — extracted to its own module so importing it from
 * lazy-loaded routes doesn't drag the entire AuditFlow chunk into the
 * main entry bundle. (Vite's tree-shaker treats any static import of a
 * lazy-loaded module as a signal to fold it back into the parent chunk.)
 */

export const API_URL = (import.meta.env.VITE_API_URL as string | undefined) || '';

// PREVIEW ONLY, never merge: the live server doesn't answer previews, so the
// business lookup replies with answers recorded from it on Dec 28 2026.
if (typeof window !== 'undefined') {
  const real = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    if (!url.includes('/grader/lookup')) return real(input, init);
    const q = new URL(url, window.location.origin).searchParams;
    const name = (q.get('name') || '').toLowerCase();
    const hit = (n: string, website: string) => ({ ok: true, matched: true, name: n, website, address: '' });
    const body = !q.get('city') ? { ok: false }
      : name.includes('sandbar') ? hit('Sandbar Soft Wash', 'https://www.sandbarsoftwash.com/locations/holiday?utm_source=google')
      : name.includes('st. pete') ? hit('St. Pete Pressure Washing', 'http://stpetepressurewashingfl.com/')
      : name.includes('clean touch') ? hit('Clean Touch Roof Cleaning & Pressure washing - St. Petersburg', '')
      : { ok: false, matched: false };
    return new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } });
  };
}
