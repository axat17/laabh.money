import { htmlToText } from './html';
import { isAllowed, parseRobots, type RobotsRules } from './robots';

export interface FetchOpts {
  userAgent: string; respectRobotsTxt: boolean; minDelayMsPerHost: number;
  timeoutMs: number; retries: number; maxBytesPerPage: number;
  fetchImpl?: typeof fetch; sleep?: (ms: number) => Promise<void>;
}
export type FetchResult = { ok: true; url: string; text: string } | { ok: false; url: string; reason: string };

export function createFetcher(o: FetchOpts) {
  const f = o.fetchImpl ?? fetch;
  const sleep = o.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const robots = new Map<string, RobotsRules>();
  const lastHit = new Map<string, number>();

  async function throttle(host: string, extra = 0) {
    const wait = (lastHit.get(host) ?? 0) + Math.max(o.minDelayMsPerHost, extra) - Date.now();
    if (wait > 0) await sleep(wait);
    lastHit.set(host, Date.now());
  }

  async function get(url: string): Promise<Response> {
    const u = new URL(url);
    let err: unknown;
    for (let a = 0; a <= o.retries; a++) {
      try {
        await throttle(u.host, (robots.get(u.origin)?.crawlDelaySec ?? 0) * 1000);
        const res = await f(url, {
          headers: { 'user-agent': o.userAgent, accept: 'text/html,text/plain' },
          signal: AbortSignal.timeout(o.timeoutMs), redirect: 'follow',
        });
        if (res.status >= 500 || res.status === 429) throw new Error(`HTTP ${res.status}`);
        return res;
      } catch (e) { err = e; if (a < o.retries) await sleep(1000 * 2 ** a); }
    }
    throw err instanceof Error ? err : new Error(String(err));
  }

  return async function fetchPage(url: string): Promise<FetchResult> {
    try {
      const u = new URL(url);
      if (u.protocol !== 'https:' && u.protocol !== 'http:') return { ok: false, url, reason: 'unsupported protocol' };
      if (o.respectRobotsTxt) {
        if (!robots.has(u.origin)) {
          let rules: RobotsRules = { allow: [], disallow: [] };
          try {
            const r = await get(`${u.origin}/robots.txt`);
            if (r.ok) rules = parseRobots(await r.text(), o.userAgent);
            else if (r.status === 401 || r.status === 403) rules = { allow: [], disallow: ['/'] };
          } catch { /* unreachable robots.txt: the page fetch below will fail too */ }
          robots.set(u.origin, rules);
        }
        if (!isAllowed(robots.get(u.origin)!, u.pathname + u.search)) return { ok: false, url, reason: 'disallowed by robots.txt' };
      }
      const res = await get(url);
      if (!res.ok) return { ok: false, url, reason: `HTTP ${res.status}` };
      const body = (await res.text()).slice(0, o.maxBytesPerPage);
      const ct = res.headers.get('content-type') ?? '';
      return { ok: true, url, text: /html/i.test(ct) || /<html|<body/i.test(body.slice(0, 2000)) ? htmlToText(body) : body.trim() };
    } catch (e) {
      return { ok: false, url, reason: e instanceof Error ? e.message : String(e) };
    }
  };
}
