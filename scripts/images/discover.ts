/* Card-image discovery. Finds each issuer's own public card-art URL (we link to it, never copy it).
   Usage: npx tsx scripts/images/discover.ts [--only <id>]... [--limit n] [--concurrency 4] [--dry-run] [--no-commons] [--out file]
   Env (optional): VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY (merge catalog sources), PERKPILOT_BOT_TOKEN (send suggestions). */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CardsFile, cardImageSchema, type Card } from '../../src/lib/schema';
import { createFetcher, readLimited, USER_AGENT } from '../watch/fetch';
import { fetchCards, supaEnv } from '../watch/supabase';
import { nameTokens } from './extract';
import { isIssuerHost } from './hosts';
import { checkImage, discoverCard, MAX_IMAGE_BYTES, parseCommons, type ImageEntry, type Net } from './pipeline';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const DATA = resolve(ROOT, 'public/data');

export function parseArgs(argv: string[]) {
  const a = { only: [] as string[], limit: Infinity, concurrency: 4, dryRun: false, commons: true, out: resolve(DATA, 'card-images.json'), report: resolve(ROOT, 'scripts/images/report.md') };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (k === '--only') a.only.push(argv[++i]);
    else if (k === '--limit') a.limit = Math.max(1, Number(argv[++i]) || 1);
    else if (k === '--concurrency') a.concurrency = Math.min(8, Math.max(1, Number(argv[++i]) || 4));
    else if (k === '--dry-run') a.dryRun = true;
    else if (k === '--no-commons') a.commons = false;
    else if (k === '--out') a.out = resolve(argv[++i]);
  }
  return a;
}

const readJson = (p: string) => JSON.parse(readFileSync(p, 'utf8'));

export function makeNet(): Net & { fetchPage: ReturnType<typeof createFetcher> } {
  const g = readJson(resolve(ROOT, 'scripts/watch/sources.json')).global;
  const fetchPage = createFetcher({ userAgent: USER_AGENT, respectRobotsTxt: true, minDelayMsPerHost: g.minDelayMsPerHost, timeoutMs: g.timeoutMs, retries: g.retries, maxBytesPerPage: g.maxBytesPerPage });
  return {
    fetchPage,
    async page(url) { const p = await fetchPage(url); return p.ok ? { ok: true, html: p.raw, url: p.url } : { ok: false, reason: p.reason }; },
    async image(url) {
      try {
        if (!(await fetchPage.allowed(url))) return { ok: false, reason: 'disallowed by robots.txt' };
        const res = await fetchPage.onHost(new URL(url).host, g.minDelayMsPerHost, () => fetch(url, { headers: { 'user-agent': USER_AGENT, accept: 'image/avif,image/webp,image/png,image/jpeg,*/*;q=0.5' }, signal: AbortSignal.timeout(g.timeoutMs), redirect: 'follow' }));
        const ct = res.headers.get('content-type') ?? '';
        if (!res.ok) { await res.body?.cancel().catch(() => {}); return { ok: false, reason: `HTTP ${res.status}` }; }
        const len = Number(res.headers.get('content-length') ?? 0);
        if (len > MAX_IMAGE_BYTES) { await res.body?.cancel().catch(() => {}); return { ok: false, reason: 'over 1.5 MB' }; }
        // binary-safe capped read
        const reader = res.body!.getReader(); const chunks: Uint8Array[] = []; let n = 0;
        for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); n += value.byteLength; if (n > MAX_IMAGE_BYTES) { await reader.cancel().catch(() => {}); return { ok: false, reason: 'over 1.5 MB' }; } }
        const bytes = new Uint8Array(n); let o = 0; for (const c of chunks) { bytes.set(c, o); o += c.byteLength; }
        return { ok: true, bytes, contentType: ct };
      } catch (e) { return { ok: false, reason: e instanceof Error ? e.message + ((e as any).cause?.code ? `: ${(e as any).cause.code}` : '') : String(e) }; }
    },
  };
}

async function commonsLookup(card: Card, net: ReturnType<typeof makeNet>, today: string): Promise<ImageEntry | undefined> {
  const q = encodeURIComponent(`${card.name.replace(/®|™/g, '')} credit card`);
  const url = `https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=8&gsrsearch=${q}&prop=imageinfo&iiprop=url|size|mime|extmetadata`;
  try {
    const res = await net.fetchPage.onHost('commons.wikimedia.org', 1000, () => fetch(url, { headers: { 'user-agent': USER_AGENT }, signal: AbortSignal.timeout(20_000) }));
    if (!res.ok) return undefined;
    for (const h of parseCommons(await res.json(), nameTokens([card.name]))) {
      const c = await checkImage(net, h.fileUrl, { allowCommons: true });
      if (c.ok) return { url: h.fileUrl, w: c.w, h: c.h, source: h.pageUrl, checkedAt: today, license: h.license, author: h.author, attribution: h.attribution };
    }
  } catch { /* Commons is best-effort */ }
  return undefined;
}

async function pool<T>(items: T[], n: number, fn: (x: T) => Promise<void>) {
  let i = 0; await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) await fn(items[i++]); }));
}

export async function main(argv: string[], env = process.env) {
  const args = parseArgs(argv); const today = new Date().toISOString().slice(0, 10);
  const cards = CardsFile.parse(readJson(resolve(DATA, 'cards.json')));
  const srcJson = readJson(resolve(ROOT, 'scripts/watch/sources.json')).cards as Record<string, { urls?: string[]; aliases?: string[] }>;
  const supa = supaEnv(env); const extraSources = new Map<string, string[]>(); const notes: string[] = [];
  if (supa.url && supa.anonKey) {
    try { const r = await fetchCards(supa); for (const c of r.cards) extraSources.set(c.id, c.sources.map((s) => s.url)); notes.push(`Supabase catalog merged (${r.cards.length} cards).`); }
    catch (e) { notes.push(`Supabase catalog unavailable: ${(e as Error).message}`); }
  } else notes.push('Supabase env not set: used public/data/cards.json sources only.');
  const overrides: Record<string, string> = existsSync(resolve(ROOT, 'scripts/images/overrides.json')) ? readJson(resolve(ROOT, 'scripts/images/overrides.json')) : {};
  const prev: Record<string, ImageEntry> = existsSync(args.out) ? readJson(args.out) : {};

  let todo = cards.filter((c) => !args.only.length || args.only.includes(c.id)).slice(0, args.limit);
  const net = makeNet();
  const result: Record<string, ImageEntry> = { ...prev };
  const missed: { id: string; why: string }[] = []; const found: { id: string; how: string; entry: ImageEntry }[] = [];
  await pool(todo, args.concurrency, async (card) => {
    const jobPages = [...new Set([...(srcJson[card.id]?.urls ?? []), ...(extraSources.get(card.id) ?? []), ...card.sources.map((s) => s.url)])].filter((u) => { try { return isIssuerHost(new URL(u).hostname); } catch { return false; } });
    const reasons: string[] = [];
    const take = (how: string, e: ImageEntry) => { result[card.id] = e; found.push({ id: card.id, how, entry: e }); };
    const ov = overrides[card.id];
    if (ov) { const c = await checkImage(net, ov); if (c.ok) return take('override', { url: ov, w: c.w, h: c.h, source: 'manual-override', checkedAt: today }); reasons.push(`override invalid: ${c.reason}`); }
    const old = prev[card.id];
    if (old) { const c = await checkImage(net, old.url, { allowCommons: !!old.license }); if (c.ok) return take('kept', { ...old, w: c.w, h: c.h, checkedAt: today }); reasons.push(`previous url no longer valid: ${c.reason}`); delete result[card.id]; }
    const names = [card.name, ...(srcJson[card.id]?.aliases ?? [])];
    const d = await discoverCard(net, { id: card.id, names, pages: jobPages }, today);
    if (d.entry) return take('issuer page', d.entry);
    reasons.push(...d.reasons);
    if (args.commons) { const e = await commonsLookup(card, net, today); if (e) return take('commons', e); reasons.push('no explicit PD/CC image on Commons'); }
    missed.push({ id: card.id, why: reasons.slice(0, 4).join(' | ') });
  });

  const sorted = Object.fromEntries(Object.keys(result).sort().map((k) => [k, cardImageSchema.parse(result[k])]));
  const md = [`# Card images report (${today})`, '', `Processed ${todo.length} of ${cards.length} cards: **${found.length} found**, **${missed.length} missed**. Total entries in file: ${Object.keys(sorted).length}.`, '', ...notes.map((n) => `- ${n}`), '', '## Found', '', '| card | how | size | url |', '|---|---|---|---|',
    ...found.sort((a, b) => a.id.localeCompare(b.id)).map((f) => `| ${f.id} | ${f.how} | ${f.entry.w}x${f.entry.h} | ${f.entry.url} |`), '', '## Missed', '', '| card | reasons |', '|---|---|',
    ...missed.sort((a, b) => a.id.localeCompare(b.id)).map((m) => `| ${m.id} | ${m.why.replace(/\|/g, '/')} |`), ''].join('\n');
  if (args.dryRun) { console.log(md); console.log('(dry run: nothing written)'); return { sorted, found, missed }; }
  mkdirSync(dirname(args.out), { recursive: true });
  writeFileSync(args.out, JSON.stringify(sorted, null, 1) + '\n'); writeFileSync(args.report, md);
  console.log(`found ${found.length}, missed ${missed.length}; wrote ${args.out}`);
  return { sorted, found, missed };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) main(process.argv.slice(2)).catch((e) => { console.error(e); process.exit(1); });
