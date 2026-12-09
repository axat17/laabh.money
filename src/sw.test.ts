import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

/** Runs src/sw-template.js in a fake worker scope and records which cache key each navigation is answered from. */
function loadSw() {
  const handlers: Record<string, (e: unknown) => void> = {};
  const matched: string[] = [];
  const store = { match: vi.fn(async (k: unknown) => { matched.push(typeof k === 'string' ? k : (k as Request).url); return new Response('cached'); }), put: vi.fn(), addAll: vi.fn() };
  const self = { registration: { scope: 'https://perkpilot.app/' }, location: { origin: 'https://perkpilot.app' }, addEventListener: (t: string, h: (e: unknown) => void) => { handlers[t] = h; }, skipWaiting: vi.fn(), clients: { claim: vi.fn() } };
  const caches = { open: async () => store, match: store.match, keys: async () => ['laabh-shell-old', 'perkpilot-shell-x'], delete: vi.fn(async () => true) };
  const fetch = vi.fn(async () => new Response('net', { status: 200 }));
  const src = readFileSync(join(__dirname, 'sw-template.js'), 'utf8').replace("'__VERSION__'", "'test'").replace('__SHELL__', "['./index.html']");
  new Function('self', 'caches', 'fetch', 'Response', src)(self, caches, fetch, Response);
  const navigate = async (url: string) => {
    let p: Promise<Response> | undefined;
    handlers.fetch({ request: { method: 'GET', url, mode: 'navigate' }, respondWith: (r: Promise<Response>) => { p = r; } });
    return p;
  };
  return { navigate, matched, fetch, handlers, caches };
}

describe('service worker', () => {
  it('serves the app shell only for the app itself', async () => {
    const sw = loadSw();
    await sw.navigate('https://perkpilot.app/');
    expect(sw.matched.at(-1)).toBe('https://perkpilot.app/index.html');
  });
  it('never answers static SEO pages with the app index.html', async () => {
    const sw = loadSw();
    await sw.navigate('https://perkpilot.app/cards/amex-gold/');
    expect(sw.fetch).toHaveBeenCalled();
    expect(sw.matched).not.toContain('https://perkpilot.app/index.html');
  });
  it('clears caches from older builds, including the old Laabh name', async () => {
    const sw = loadSw();
    let done: Promise<unknown> | undefined;
    sw.handlers.activate({ waitUntil: (p: Promise<unknown>) => { done = p; } });
    await done;
    expect(sw.caches.delete).toHaveBeenCalledWith('laabh-shell-old');
  });
});

describe('service worker and third-party pictures', () => {
  it('never touches cross-origin requests (issuer card pictures are not cached)', () => {
    const sw = loadSw();
    let responded = false;
    sw.handlers.fetch({ request: { method: 'GET', url: 'https://icm.aexp-static.com/card.png', mode: 'no-cors' }, respondWith: () => { responded = true; } });
    expect(responded).toBe(false);
  });
});
