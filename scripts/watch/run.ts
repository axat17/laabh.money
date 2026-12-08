/* Card watch: rule-based, no AI. Usage:
     npm run watch                     dry run against live issuer pages (nothing written)
     npm run watch -- --write          also update data-watch/ snapshots, seen-news and (per policy) public/data
     npm run watch -- --offline        use saved fixtures in scripts/watch/fixtures (no network); writes only under .staging/
   Options: --card <id> (repeatable), --no-news, --today YYYY-MM-DD, --out <dir>
   Output: <out>/watch-report.md, watch-pr-body.md, watch-summary.json (+ GITHUB_OUTPUT `attention`, `findings`). */
import { appendFileSync, cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CardsFile, type Card } from '../../src/lib/schema';
import { createFetcher, type FetchResult } from '../lib/fetcher';
import { validateAll } from '../validate-data';
import { buildNameIndex, cardNames, isSupportedField, runExtractor, type ExtractorSpec, type ExtractResult, type PageText } from './extract';
import { applyPolicy, staleCards } from './policy';
import { formatReport, summarize, type WatchFindings } from './report';
import { matchNews, parseFeed, type NewsMatch } from './rss';
import { comparePage, mergeSnapshot, snapshotPage, type CardSnapshot, type PageSnapshot } from './snapshot';
import { truncate } from './text';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');

export interface CardWatch { urls: string[]; aliases?: string[]; extractors?: Record<string, ExtractorSpec> }
export interface WatchConfig {
  global: { userAgent: string; respectRobotsTxt: boolean; minDelayMsPerHost: number; timeoutMs: number; retries: number; maxBytesPerPage: number; staleAfterDays: number; refreshVerifiedAfterDays: number };
  watchKeywords: string[];
  cards: Record<string, CardWatch>;
}
export interface FeedsConfig { maxItemsPerFeed: number; feeds: { name: string; url: string }[] }

export interface Args { write: boolean; offline: boolean; news: boolean; cards: string[]; today: string; out: string; data: string; snapshots: string; seen: string }
export function parseArgs(argv: string[], now = new Date()): Args {
  const a: Args = { write: false, offline: false, news: true, cards: [], today: now.toISOString().slice(0, 10), out: join(root, '.staging'),
    data: join(root, 'public/data'), snapshots: join(root, 'data-watch/snapshots'), seen: join(root, 'data-watch/seen-news.json') };
  for (let i = 0; i < argv.length; i++) {
    const x = argv[i];
    if (x === '--write') a.write = true;
    else if (x === '--offline') a.offline = true;
    else if (x === '--no-news') a.news = false;
    else if (x === '--card') a.cards.push(argv[++i]);
    else if (x === '--today') a.today = argv[++i];
    else if (x === '--out') a.out = resolve(argv[++i]);
    else throw new Error(`unknown argument ${x}`);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(a.today)) throw new Error('--today must be YYYY-MM-DD');
  return a;
}

const readJson = <T = any>(p: string): T => JSON.parse(readFileSync(p, 'utf8'));

/** Config sanity: every extractor field must be supported and every card id must exist in cards.json. */
export function checkConfig(cfg: WatchConfig, cards: Card[]): string[] {
  const ids = new Set(cards.map((c) => c.id)); const errs: string[] = [];
  for (const [id, w] of Object.entries(cfg.cards)) {
    if (!ids.has(id)) errs.push(`sources.json: card "${id}" is not in cards.json`);
    for (const u of w.urls) if (!u.startsWith('https://')) errs.push(`sources.json: ${id}: non-https url ${u}`);
    for (const f of Object.keys(w.extractors ?? {})) if (!isSupportedField(f)) errs.push(`sources.json: ${id}: unsupported extractor field "${f}"`);
  }
  return errs;
}

/** Offline mode: serve URLs from scripts/watch/fixtures/offline.json (url -> fixture file). Unknown URLs are 404. */
export function fixtureFetch(dir: string): typeof fetch {
  const map: Record<string, string> = readJson(join(dir, 'offline.json')).urls;
  return (async (input: RequestInfo | URL) => {
    const url = String(input);
    const file = map[url];
    if (!file) return new Response('not found', { status: 404 });
    if (file.startsWith('status:')) return new Response('', { status: Number(file.slice(7)) });
    const type = file.endsWith('.html') ? 'text/html' : file.endsWith('.xml') ? 'application/rss+xml' : 'text/plain';
    return new Response(readFileSync(join(dir, file), 'utf8'), { headers: { 'content-type': type } });
  }) as typeof fetch;
}

export async function run(argv: string[], env: NodeJS.ProcessEnv = process.env, opts: { fetchImpl?: typeof fetch; configDir?: string } = {}): Promise<number> {
  const args = parseArgs(argv);
  const cfgDir = opts.configDir ?? here;
  const fixtures = join(cfgDir, 'fixtures');
  const cfg = readJson<WatchConfig>(join(cfgDir, 'sources.json'));
  const feeds = readJson<FeedsConfig>(join(cfgDir, 'feeds.json'));
  const notes: string[] = []; const errors: string[] = [];

  let fetchImpl = opts.fetchImpl; let sleep: ((ms: number) => Promise<void>) | undefined;
  if (args.offline) {
    // Never touch real state in offline mode: work on copies under <out>/offline.
    const off = join(args.out, 'offline');
    rmSync(off, { recursive: true, force: true });
    mkdirSync(join(off, 'snapshots'), { recursive: true });
    cpSync(args.data, join(off, 'data'), { recursive: true });
    if (existsSync(join(fixtures, 'snapshots'))) cpSync(join(fixtures, 'snapshots'), join(off, 'snapshots'), { recursive: true });
    args.data = join(off, 'data'); args.snapshots = join(off, 'snapshots'); args.seen = join(off, 'seen-news.json');
    fetchImpl ??= fixtureFetch(fixtures); sleep = async () => {};
    notes.push('Offline mode: pages and feeds come from scripts/watch/fixtures (synthetic samples); output written under .staging/offline only.');
  }

  const cards = CardsFile.parse(readJson(join(args.data, 'cards.json')));
  const cfgErrors = checkConfig(cfg, cards);
  if (cfgErrors.length) { cfgErrors.forEach((e) => console.error(e)); return 1; }
  const byId = new Map(cards.map((c) => [c.id, c]));
  // Every catalog card's names, so a number on a page can be attributed to the right card (pages carry sibling-card comparison blocks).
  const names = buildNameIndex(cards.map((c) => ({ id: c.id, names: cardNames(c.name, cfg.cards[c.id]?.aliases) })));
  const fetchPage = createFetcher({ ...cfg.global, ...(args.offline ? { minDelayMsPerHost: 0, retries: 0 } : {}), fetchImpl, sleep });

  let ids = args.cards.length ? args.cards : Object.keys(cfg.cards);
  for (const id of ids) if (!cfg.cards[id]) throw new Error(`no watch config for card ${id}`);
  if (args.offline) {
    const known = new Set(Object.keys(readJson(join(fixtures, 'offline.json')).urls));
    const before = ids.length;
    ids = ids.filter((id) => cfg.cards[id].urls.some((u) => known.has(u)));
    notes.push(`Offline mode: ${before - ids.length} cards without fixtures skipped.`);
  }

  const f: WatchFindings = {
    today: args.today, mode: args.offline ? 'offline' : 'online', write: args.write, cardsChecked: ids.length, pagesFetched: 0, pagesTotal: 0,
    pageChanges: [], extractions: new Map(), changes: [], verifiedBumped: [], failures: [], stale: [], news: [], feedFailures: [], errors, notes,
  };
  const snapshots = new Map<string, CardSnapshot>();

  for (const id of ids) {
    const w = cfg.cards[id];
    const snapPath = join(args.snapshots, `${id}.json`);
    const prev: CardSnapshot | undefined = existsSync(snapPath) ? readJson(snapPath) : undefined;
    const pages: PageText[] = []; const fresh: Record<string, PageSnapshot> = {};
    for (const url of w.urls) {
      f.pagesTotal++;
      const r: FetchResult = await fetchPage(url);
      if (!r.ok) { f.failures.push({ cardId: id, url, reason: r.reason, blocked: r.blocked }); continue; }
      f.pagesFetched++;
      pages.push({ url, text: r.text });
      const snap = snapshotPage(r.text, cfg.watchKeywords, args.today);
      if (!snap.windows.length) { f.failures.push({ cardId: id, url, reason: 'no watched text found (page may need JavaScript or changed completely)', blocked: false }); continue; }
      fresh[url] = snap;
      const ch = comparePage(url, prev?.pages[url], snap);
      if (ch) f.pageChanges.push({ cardId: id, change: ch });
    }
    snapshots.set(id, mergeSnapshot(id, prev, fresh, w.urls));
    const ex = Object.entries(w.extractors ?? {});
    if (ex.length && pages.length) f.extractions.set(id, ex.map(([field, spec]) => runExtractor(field, spec, pages, { cardId: id, names })));
  }

  // Auto-update policy (see policy.ts). Results only for checked cards.
  const pol = applyPolicy(cards, f.extractions as Map<string, ExtractResult[]>, args.today, cfg.global.refreshVerifiedAfterDays);
  f.changes = pol.changes; f.verifiedBumped = pol.verifiedBumped;
  f.stale = staleCards(pol.cards, new Date(args.today + 'T00:00:00Z'), cfg.global.staleAfterDays);
  const dataChanged = pol.changes.some((c) => c.applied) || pol.verifiedBumped.length > 0;

  // News feeds.
  let newMatches: NewsMatch[] = [];
  const seen: { ids: string[] } = existsSync(args.seen) ? readJson(args.seen) : { ids: [] };
  if (args.news) {
    const aliases = Object.fromEntries(Object.entries(cfg.cards).map(([id, w]) => [id, [byId.get(id)?.name ?? '', ...(w.aliases ?? [])]]));
    for (const feed of feeds.feeds) {
      const r = await fetchPage(feed.url, 'application/rss+xml, application/atom+xml, application/xml, text/xml');
      if (!r.ok) { f.feedFailures.push({ feed: feed.name, reason: r.reason }); continue; }
      const items = parseFeed(r.raw, feed.name).slice(0, feeds.maxItemsPerFeed);
      if (!items.length) { f.feedFailures.push({ feed: feed.name, reason: 'no items parsed' }); continue; }
      newMatches.push(...matchNews(items, aliases).filter((m) => !seen.ids.includes(m.item.id)));
    }
    newMatches = [...new Map(newMatches.map((m) => [m.item.id, m])).values()];
    f.news = newMatches;
  }

  // Writes (only with --write).
  if (args.write) {
    if (dataChanged) {
      const tmp = join(args.out, 'candidate-data');
      rmSync(tmp, { recursive: true, force: true });
      cpSync(args.data, tmp, { recursive: true });
      const cardsJson = JSON.stringify(pol.cards, null, 1) + '\n';
      const meta = { ...readJson(join(args.data, 'meta.json')), generatedAt: `${args.today}T00:00:00Z`, cardCount: pol.cards.length };
      const metaJson = JSON.stringify(meta, null, 1) + '\n';
      writeFileSync(join(tmp, 'cards.json'), cardsJson); writeFileSync(join(tmp, 'meta.json'), metaJson);
      const v = validateAll(tmp, new Date(args.today + 'T23:59:59Z'));
      if (v.errors.length) errors.push(`Auto-update NOT written: candidate data failed validation: ${v.errors.slice(0, 5).join('; ')}`);
      else { writeFileSync(join(args.data, 'cards.json'), cardsJson); writeFileSync(join(args.data, 'meta.json'), metaJson); }
    }
    mkdirSync(args.snapshots, { recursive: true });
    for (const [id, s] of snapshots) writeFileSync(join(args.snapshots, `${id}.json`), JSON.stringify(s, null, 1) + '\n');
    if (newMatches.length) {
      mkdirSync(dirname(args.seen), { recursive: true });
      writeFileSync(args.seen, JSON.stringify({ ids: [...seen.ids, ...newMatches.map((m) => m.item.id)].slice(-1000) }, null, 1) + '\n');
    }
  }

  const report = formatReport(f);
  const summary = summarize(f);
  mkdirSync(args.out, { recursive: true });
  writeFileSync(join(args.out, 'watch-report.md'), report);
  writeFileSync(join(args.out, 'watch-pr-body.md'), truncate(report, 60000));
  writeFileSync(join(args.out, 'watch-summary.json'), JSON.stringify(summary, null, 2) + '\n');
  if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, `attention=${summary.attention}\nfindings=${summary.attention || summary.stale > 0}\n`);
  console.log(report);
  console.log(`Report: ${join(args.out, 'watch-report.md')}`);
  return 0; // findings are not failures
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  run(process.argv.slice(2)).then((c) => process.exit(c), (e) => { console.error(e); process.exit(1); });
}
