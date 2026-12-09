/* Polite fetcher for the card watch: robots.txt, per-host serial queue with delay (and Crawl-delay), retries with
   exponential backoff + jitter (honours Retry-After up to 60 s), hard timeouts, streamed size limit, honest UA.
   Blocks (robots disallow, 401/403/451, 429 after retries) are reported as `blocked` and never worked around.
   Optional JavaScript rendering through Playwright, only for sources flagged `render: true`, only after the static
   fetch succeeded (so a block is never bypassed by switching to a browser). */
import { htmlToText } from '../lib/html';
import { isAllowed, parseRobots, type RobotsRules } from '../lib/robots';

export const USER_AGENT = 'PerkPilotBot/1.0 (+https://perkpilot.app)';

export interface FetchOpts {
  userAgent: string; respectRobotsTxt: boolean; minDelayMsPerHost: number;
  timeoutMs: number; retries: number; maxBytesPerPage: number;
  fetchImpl?: typeof fetch; sleep?: (ms: number) => Promise<void>; random?: () => number;
}
export type Page =
  | { ok: true; url: string; raw: string; text: string; rendered: boolean; truncated: boolean }
  | { ok: false; url: string; reason: string; blocked: boolean };
export type Renderer = (url: string) => Promise<string | null>;

const BLOCK_STATUS = new Set([401, 403, 451]);

/** Read at most `max` bytes of a body, then stop the download. */
export async function readLimited(res: Response, max: number): Promise<{ text: string; truncated: boolean }> {
  if (!res.body) { const t = await res.text(); return { text: t.slice(0, max), truncated: t.length > max }; }
  const reader = res.body.getReader(); const chunks: Uint8Array[] = []; let n = 0; let truncated = false;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value); n += value.byteLength;
    if (n >= max) { truncated = true; await reader.cancel().catch(() => {}); break; }
  }
  const buf = new Uint8Array(Math.min(n, max)); let off = 0;
  for (const c of chunks) { const take = Math.min(c.byteLength, buf.length - off); buf.set(c.subarray(0, take), off); off += take; if (off >= buf.length) break; }
  return { text: new TextDecoder().decode(buf), truncated };
}

export function retryAfterMs(h: string | null): number | undefined {
  if (!h) return undefined;
  const s = Number(h);
  if (Number.isFinite(s)) return Math.min(60_000, Math.max(0, s * 1000));
  const d = Date.parse(h);
  return Number.isFinite(d) ? Math.min(60_000, Math.max(0, d - Date.now())) : undefined;
}

export function createFetcher(o: FetchOpts) {
  const f = o.fetchImpl ?? fetch;
  const sleep = o.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const rnd = o.random ?? Math.random;
  const robots = new Map<string, Promise<RobotsRules>>();
  const queue = new Map<string, Promise<void>>(); // per-host serial chain
  const lastHit = new Map<string, number>();

  /** Run `fn` when it is this host's turn, at least minDelay (or Crawl-delay) after the previous request. */
  function onHost<T>(host: string, delayMs: number, fn: () => Promise<T>): Promise<T> {
    const prev = queue.get(host) ?? Promise.resolve();
    const run = prev.then(async () => {
      const last = lastHit.get(host);
      if (last !== undefined) { const wait = last + delayMs - Date.now(); if (wait > 0) await sleep(wait); }
      try { return await fn(); } finally { lastHit.set(host, Date.now()); }
    });
    queue.set(host, run.then(() => {}, () => {}));
    return run;
  }

  async function get(url: string, accept: string, delayMs: number): Promise<Response> {
    const host = new URL(url).host;
    let err: unknown;
    for (let a = 0; a <= o.retries; a++) {
      let backoff = 1000 * 2 ** a + Math.floor(rnd() * 500);
      try {
        const res = await onHost(host, delayMs, () => f(url, {
          headers: { 'user-agent': o.userAgent, accept, 'accept-language': 'en-US,en;q=0.8' },
          signal: AbortSignal.timeout(o.timeoutMs), redirect: 'follow',
        }));
        if (res.status >= 500 || res.status === 429) {
          backoff = Math.max(backoff, retryAfterMs(res.headers.get('retry-after')) ?? 0);
          throw new Error(`HTTP ${res.status}`);
        }
        return res;
      } catch (e) { err = e; if (a < o.retries) await sleep(backoff); }
    }
    throw err instanceof Error ? err : new Error(String(err));
  }

  async function rulesFor(origin: string): Promise<RobotsRules> {
    if (!robots.has(origin)) robots.set(origin, (async () => {
      try {
        const r = await get(`${origin}/robots.txt`, 'text/plain', o.minDelayMsPerHost);
        if (r.ok) return parseRobots((await readLimited(r, 500_000)).text, o.userAgent);
        if (r.status === 401 || r.status === 403) return { allow: [], disallow: ['/'] };
      } catch { /* unreachable robots.txt: the page fetch will fail too */ }
      return { allow: [], disallow: [] };
    })());
    return robots.get(origin)!;
  }

  /** Is this URL allowed for us (robots.txt)? Exposed so the renderer can check before navigating. */
  async function allowed(url: string): Promise<boolean> {
    if (!o.respectRobotsTxt) return true;
    const u = new URL(url);
    return isAllowed(await rulesFor(u.origin), u.pathname + u.search);
  }

  async function fetchPage(url: string, accept = 'text/html,application/xhtml+xml,text/plain;q=0.8', maxBytes = o.maxBytesPerPage): Promise<Page> {
    try {
      const u = new URL(url);
      if (u.protocol !== 'https:') return { ok: false, url, reason: 'only https is fetched', blocked: false };
      if (!(await allowed(url))) return { ok: false, url, reason: 'disallowed by robots.txt', blocked: true };
      const delay = o.respectRobotsTxt ? Math.max(o.minDelayMsPerHost, ((await rulesFor(u.origin)).crawlDelaySec ?? 0) * 1000) : o.minDelayMsPerHost;
      const res = await get(url, accept, delay);
      if (!res.ok) { await res.body?.cancel().catch(() => {}); return { ok: false, url, reason: `HTTP ${res.status}`, blocked: BLOCK_STATUS.has(res.status) }; }
      const { text: raw, truncated } = await readLimited(res, maxBytes);
      const ct = res.headers.get('content-type') ?? '';
      const isHtml = /html/i.test(ct) || (!/xml|csv|json/i.test(ct) && /<html|<body/i.test(raw.slice(0, 2000)));
      return { ok: true, url, raw, text: isHtml ? htmlToText(raw) : raw.trim(), rendered: false, truncated };
    } catch (e) {
      const cause = (e as any)?.cause; const why = cause ? `: ${cause.code ?? cause.message ?? cause}` : '';
      const reason = (e instanceof Error ? e.message : String(e)) + why;
      return { ok: false, url, reason, blocked: /HTTP 429/.test(reason) };
    }
  }

  return Object.assign(fetchPage, { allowed, onHost });
}
export type Fetcher = ReturnType<typeof createFetcher>;

/** A page "looks empty" (probably needs JavaScript) when it has little text or none of the watch keywords. */
export function looksEmpty(text: string, keywords: string[], minChars = 1500): boolean {
  const l = text.toLowerCase();
  return text.length < minChars || !keywords.some((k) => l.includes(k.toLowerCase()));
}

/**
 * Static fetch first; if the source allows rendering and the static page looks empty, render it with Playwright.
 * Never renders a page whose static fetch failed or was blocked.
 */
export async function fetchWithFallback(fetchPage: Fetcher, url: string, opts: { render?: boolean; keywords: string[]; renderer?: Renderer | null }): Promise<Page> {
  const r = await fetchPage(url);
  if (!r.ok || !opts.render || !opts.renderer || !looksEmpty(r.text, opts.keywords)) return r;
  const host = new URL(url).host;
  const html = await fetchPage.onHost(host, 3000, () => opts.renderer!(url)).catch(() => null);
  if (!html) return r;
  const text = htmlToText(html);
  return text.length > r.text.length ? { ok: true, url, raw: html, text, rendered: true, truncated: false } : r;
}

/** Playwright renderer (optional). Returns null when Playwright or its Chromium is not installed. */
export async function createRenderer(userAgent: string, timeoutMs: number, maxBytes: number): Promise<{ render: Renderer; close: () => Promise<void> } | null> {
  let browser: any;
  try {
    const pw: any = await import('playwright');
    browser = await pw.chromium.launch({ headless: true });
  } catch { return null; }
  const ctx = await browser.newContext({ userAgent, javaScriptEnabled: true, locale: 'en-US' });
  await ctx.route('**/*', (route: any) => (['image', 'media', 'font'].includes(route.request().resourceType()) ? route.abort() : route.continue()));
  const render: Renderer = async (url) => {
    const page = await ctx.newPage();
    try {
      const resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: timeoutMs });
      if (!resp || resp.status() >= 400) return null;
      await page.waitForLoadState('networkidle', { timeout: Math.min(10_000, timeoutMs) }).catch(() => {});
      const html: string = await page.content();
      return html.slice(0, maxBytes);
    } catch { return null; } finally { await page.close().catch(() => {}); }
  };
  return { render, close: async () => { await browser.close().catch(() => {}); } };
}
