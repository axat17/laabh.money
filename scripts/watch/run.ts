/* Card watch v2: rule-based (no AI, no paid APIs). Reads issuer pages, extracts offer facts with three independent
   strategies, scores agreement, discovers new cards on issuer listing pages, cross-checks the CFPB TCCP survey and
   sends everything as SUGGESTIONS to Supabase (bot_submit). It never edits data files.

   Usage: npm run watch -- [options]
     --dry-run           never send (also automatic without PERKPILOT_BOT_TOKEN / Supabase env)
     --offline           pages from scripts/watch/fixtures (no network), implies --dry-run
     --all               every card and issuer today (ignore daily/weekly tiering)
     --card <id>         only this card (repeatable; skips discovery and CFPB)
     --limit <n>         at most n cards
     --today YYYY-MM-DD  --out <dir> (default .staging)  --cache <dir> (default .staging/card-watch-cache)
     --no-news --no-discover --no-cfpb --no-render
     --needs-render      print true/false: would today's run render pages with Playwright? (for CI)
   Env: VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY (or SUPABASE_URL / SUPABASE_ANON_KEY), PERKPILOT_BOT_TOKEN. */
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CardsFile, type Card } from '../../src/lib/schema';
import { cfpbCandidates, findCsvLink, matchCard, readTccp, unmatchedProducts, type TccpRow } from './cfpb';
import { matchListed, newCardProposal, parseListing, type CatalogEntry, type IssuersFile } from './discover';
import { buildNameIndex, cardNames, isSupportedField, type ExtractorSpec } from './extract';
import { createFetcher, createRenderer, fetchWithFallback, USER_AGENT, type Renderer } from './fetch';
import { capSummary, formatReport, type Summary } from './report';
import { matchNews, parseFeed } from './rss';
import { decide, finalizeProposals, dropBoilerplate, proposalsFor, type Proposal } from './score';
import { comparePage, snapshotPage, type PageSnapshot } from './snapshot';
import { analyzePage, type Candidate } from './strategies';
import { fetchCards, fetchRows, submit, supaEnv } from './supabase';
import { sha } from './text';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');

export interface CardWatch { urls: string[]; aliases?: string[]; extractors?: Record<string, ExtractorSpec>; render?: boolean; tier?: 'daily' | 'weekly' }
export interface GlobalCfg { userAgent: string; respectRobotsTxt: boolean; minDelayMsPerHost: number; timeoutMs: number; retries: number; maxBytesPerPage: number; staleAfterDays: number; dailyMinAnnualFeeUsd?: number; resendAfterDays?: number }
export interface WatchConfig { global: GlobalCfg; watchKeywords: string[]; cards: Record<string, CardWatch> }
export interface FeedsConfig { maxItemsPerFeed: number; feeds: { name: string; url: string }[] }

export interface Args {
  dryRun: boolean; offline: boolean; all: boolean; cards: string[]; limit: number; today: string; out: string; cache: string;
  news: boolean; discover: boolean; cfpb: boolean; render: boolean; needsRender: boolean;
}
export function parseArgs(argv: string[], now = new Date()): Args {
  const a: Args = { dryRun: false, offline: false, all: false, cards: [], limit: Infinity, today: now.toISOString().slice(0, 10), out: join(root, '.staging'),
    cache: join(root, '.staging/card-watch-cache'), news: true, discover: true, cfpb: true, render: true, needsRender: false };
  for (let i = 0; i < argv.length; i++) {
    const x = argv[i];
    if (x === '--dry-run') a.dryRun = true;
    else if (x === '--offline') { a.offline = true; a.dryRun = true; }
    else if (x === '--all') a.all = true;
    else if (x === '--card') a.cards.push(argv[++i]);
    else if (x === '--limit') a.limit = Number(argv[++i]);
    else if (x === '--today') a.today = argv[++i];
    else if (x === '--out') a.out = resolve(argv[++i]);
    else if (x === '--cache') a.cache = resolve(argv[++i]);
    else if (x === '--no-news') a.news = false;
    else if (x === '--no-discover') a.discover = false;
    else if (x === '--no-cfpb') a.cfpb = false;
    else if (x === '--no-render') a.render = false;
    else if (x === '--needs-render') a.needsRender = true;
    else throw new Error(`unknown argument ${x}`);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(a.today)) throw new Error('--today must be YYYY-MM-DD');
  if (!(a.limit > 0)) throw new Error('--limit must be a positive number');
  return a;
}

const readJson = <T = any>(p: string): T => JSON.parse(readFileSync(p, 'utf8'));
const dow = (today: string) => new Date(today + 'T00:00:00Z').getUTCDay();
const bucket = (id: string) => parseInt(sha(id).slice(0, 8), 16) % 7;

/** Daily: premium/high-fee cards or tier "daily"; everyone else once a week on a stable weekday from a hash of the id. */
export function isDue(card: Card, w: CardWatch | undefined, today: string, minFee = 250): 'daily' | 'weekly' | false {
  if (w?.tier === 'daily' || (w?.tier !== 'weekly' && (card.tags.includes('premium') || card.annualFeeUsd >= minFee))) return 'daily';
  return bucket(card.id) === dow(today) ? 'weekly' : false;
}

/** Config sanity (non-fatal): unknown card ids, non-https urls, unsupported extractor fields. */
export function checkConfig(cfg: WatchConfig, cards: Card[]): string[] {
  const ids = new Set(cards.map((c) => c.id)); const errs: string[] = [];
  for (const [id, w] of Object.entries(cfg.cards)) {
    if (!ids.has(id)) errs.push(`sources: card "${id}" is not in the catalog`);
    for (const u of w.urls ?? []) if (!u.startsWith('https://')) errs.push(`sources: ${id}: non-https url ${u}`);
    for (const f of Object.keys(w.extractors ?? {})) if (!isSupportedField(f)) errs.push(`sources: ${id}: unsupported extractor field "${f}"`);
  }
  return errs;
}

/** Offline mode: URL -> fixture file from fixtures/offline.json ('status:NNN' = that HTTP status). */
export function fixtureFetch(dir: string): typeof fetch {
  const map: Record<string, string> = readJson(join(dir, 'offline.json')).urls;
  return (async (input: RequestInfo | URL) => {
    const file = map[String(input)];
    if (!file) return new Response('not found', { status: 404 });
    if (file.startsWith('status:')) return new Response('', { status: Number(file.slice(7)) });
    const type = file.endsWith('.html') ? 'text/html' : file.endsWith('.xml') ? 'application/rss+xml' : file.endsWith('.csv') ? 'text/csv' : 'text/plain';
    return new Response(readFileSync(join(dir, file), 'utf8'), { headers: { 'content-type': type } });
  }) as typeof fetch;
}

async function pool<T>(items: T[], n: number, fn: (x: T) => Promise<void>) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) await fn(items[i++]); }));
}

interface CardState { pages: Record<string, PageSnapshot>; fields: Record<string, unknown> }

export async function run(argv: string[], env: NodeJS.ProcessEnv = process.env, opts: { fetchImpl?: typeof fetch; configDir?: string; renderer?: Renderer | null; sleep?: (ms: number) => Promise<void> } = {}): Promise<number> {
  const args = parseArgs(argv);
  const cfgDir = opts.configDir ?? here;
  const fixtures = join(cfgDir, 'fixtures');
  const supa = supaEnv(env);
  const errors: string[] = []; const notes: string[] = [];
  const net = opts.fetchImpl ?? (args.offline ? fixtureFetch(fixtures) : fetch);

  // ---- catalog + sources (Supabase when configured, else the bundled files)
  let cards: Card[] = []; let catalogSource = 'public/data/cards.json';
  let cfg: WatchConfig = readJson(join(cfgDir, 'sources.json')); let sourcesSource = 'scripts/watch/sources.json';
  if (supa.url && supa.anonKey && !args.offline) {
    try {
      const r = await fetchCards(supa, opts.fetchImpl ?? fetch);
      if (r.cards.length) { cards = r.cards; catalogSource = 'supabase'; }
      if (r.invalid.length) notes.push(`Supabase cards failing the schema (skipped): ${r.invalid.join(', ')}`);
    } catch (e) { errors.push(`Could not read cards from Supabase, using the bundled file: ${(e as Error).message}`); }
    try {
      const rows = await fetchRows(supa, 'source', opts.fetchImpl ?? fetch);
      if (rows.length) {
        const g = rows.find((r) => r.id === 'global')?.data;
        cfg = { global: { ...cfg.global, ...(g?.global ?? {}) }, watchKeywords: g?.watchKeywords ?? cfg.watchKeywords,
          cards: Object.fromEntries(rows.filter((r) => r.id !== 'global').map((r) => [r.id, r.data as CardWatch])) };
        sourcesSource = 'supabase';
      }
    } catch (e) { errors.push(`Could not read sources from Supabase, using the bundled file: ${(e as Error).message}`); }
  }
  if (!cards.length) cards = CardsFile.parse(readJson(join(root, 'public/data/cards.json')));
  cfg.global.userAgent = cfg.global.userAgent || USER_AGENT;
  const issuers: IssuersFile = readJson(join(cfgDir, 'issuers.json'));
  const feeds: FeedsConfig = readJson(join(cfgDir, 'feeds.json'));
  checkConfig(cfg, cards).forEach((e) => notes.push(e));

  // ---- what is due today
  const byId = new Map(cards.map((c) => [c.id, c]));
  for (const id of args.cards) if (!byId.has(id)) throw new Error(`card ${id} is not in the catalog`);
  let due = cards.filter((c) => cfg.cards[c.id]?.urls?.length).map((c) => ({ c, tier: args.cards.length ? (args.cards.includes(c.id) ? 'daily' : false) : args.all || args.offline ? 'daily' : isDue(c, cfg.cards[c.id], args.today, cfg.global.dailyMinAnnualFeeUsd) }))
    .filter((x): x is { c: Card; tier: 'daily' | 'weekly' } => !!x.tier);
  if (args.offline) {
    const known = new Set(Object.keys(readJson(join(fixtures, 'offline.json')).urls));
    due = due.filter((x) => cfg.cards[x.c.id].urls.some((u) => known.has(u)));
  }
  due = due.slice(0, args.limit);
  const issuersDue = args.cards.length || !args.discover ? [] : issuers.issuers.filter((i) => args.all || i.daily || bucket(i.id) === dow(args.today) || args.offline);
  const renderWanted = args.render && !args.offline && (due.some((x) => cfg.cards[x.c.id].render) || issuersDue.some((i) => i.render));
  if (args.needsRender) {
    console.log(String(renderWanted));
    if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, `render=${renderWanted}\n`);
    return 0;
  }

  const fetchPage = createFetcher({ ...cfg.global, userAgent: cfg.global.userAgent, fetchImpl: net, ...(opts.sleep ? { sleep: opts.sleep } : {}), ...(args.offline ? { minDelayMsPerHost: 0, retries: 0, sleep: async () => {} } : {}) });
  let renderer: Renderer | null = opts.renderer ?? null; let closeRenderer = async () => {};
  if (renderer === null && renderWanted && opts.renderer === undefined) {
    const r = await createRenderer(cfg.global.userAgent, cfg.global.timeoutMs, cfg.global.maxBytesPerPage);
    if (r) { renderer = r.render; closeRenderer = r.close; } else notes.push('Playwright/Chromium not available: pages flagged render:true were read without JavaScript.');
  }

  const aliases = Object.fromEntries(cards.map((c) => [c.id, cfg.cards[c.id]?.aliases ?? []]));
  const names = buildNameIndex(cards.map((c) => ({ id: c.id, names: cardNames(c.name, aliases[c.id]) })));
  mkdirSync(args.cache, { recursive: true });
  const statePath = join(args.cache, 'state.json');
  const state: { cards: Record<string, CardState>; seenNews: string[]; sent?: Record<string, string> } = existsSync(statePath) ? readJson(statePath) : { cards: {}, seenNews: [] };
  state.sent ??= {};

  const s: Summary = {
    version: 2, today: args.today, mode: args.offline ? 'offline' : 'online', dryRun: true, catalogSource, sourcesSource,
    cards: { inCatalog: cards.length, checked: due.length, daily: due.filter((x) => x.tier === 'daily').length, weekly: due.filter((x) => x.tier === 'weekly').length,
      noSource: cards.filter((c) => !cfg.cards[c.id]?.urls?.length).map((c) => c.id) },
    pages: { fetched: 0, total: 0, rendered: 0 }, proposals: { total: 0, high: 0, medium: 0, low: 0, newCards: 0, dropped: 0 },
    stale: cards.map((c) => ({ id: c.id, lastVerified: c.lastVerified, ageDays: Math.floor((Date.parse(args.today) - Date.parse(c.lastVerified)) / 86400000) }))
      .filter((x) => x.ageDays > cfg.global.staleAfterDays).sort((a, b) => b.ageDays - a.ageDays),
    fetchFailures: {}, pageChanged: [], conflicts: [], observations: [], discovery: [], cfpb: null, news: [], errors, notes,
  };
  const fail = (issuer: string, f: { cardId: string; url: string; reason: string; blocked: boolean }) => (s.fetchFailures[issuer] ??= []).push(f);

  // ---- CFPB TCCP (weekly on Mondays, or --all), before the cards so its fee joins the agreement scoring
  let tccp: { rows: TccpRow[]; url: string } | null = null;
  if (args.cfpb && !args.cards.length && issuers.cfpb?.surveyPageUrl && (args.all || args.offline || dow(args.today) === 1)) {
    try {
      let csvUrl = issuers.cfpb.csvUrl || '';
      if (!csvUrl) { const p = await fetchPage(issuers.cfpb.surveyPageUrl); if (!p.ok) throw new Error(`survey page: ${p.reason}`); csvUrl = findCsvLink(p.raw, issuers.cfpb.surveyPageUrl) ?? ''; }
      if (!csvUrl) throw new Error('no CSV link found on the survey page (set cfpb.csvUrl in scripts/watch/issuers.json)');
      const r = await fetchPage(csvUrl, 'text/csv,text/plain,*/*', issuers.cfpb.maxBytes ?? 40_000_000);
      if (!r.ok) throw new Error(`CSV: ${r.reason}`);
      const t = readTccp(r.raw);
      if (!t.rows.length) throw new Error(`CSV has no rows with institution/product columns (headers: ${Object.values(t.columns).join(', ')})`);
      tccp = { rows: t.rows, url: csvUrl };
      s.cfpb = { csvUrl, rows: t.rows.length, matched: cards.filter((c) => matchCard(c, aliases[c.id], t.rows)).length, columns: t.columns, unmatchedProducts: unmatchedProducts(cards, aliases, t.rows) };
    } catch (e) { s.cfpb = { rows: 0, matched: 0, unmatchedProducts: [], error: (e as Error).message }; }
  }

  // ---- cards
  const proposals: Proposal[] = [];
  await pool(due, 6, async ({ c }) => {
    const w = cfg.cards[c.id];
    const prev = state.cards[c.id] ?? { pages: {}, fields: {} };
    const cands: Candidate[] = []; const obs: string[] = []; const changedPages: { url: string; diff: string[] }[] = [];
    const pages: Record<string, PageSnapshot> = { ...prev.pages };
    for (const url of w.urls) {
      s.pages.total++;
      const r = await fetchWithFallback(fetchPage, url, { render: w.render, keywords: cfg.watchKeywords, renderer });
      if (!r.ok) { fail(c.issuer, { cardId: c.id, url, reason: r.reason, blocked: r.blocked }); continue; }
      s.pages.fetched++; if (r.rendered) s.pages.rendered++;
      const snap = snapshotPage(r.text, cfg.watchKeywords, args.today);
      if (!snap.windows.length) { fail(c.issuer, { cardId: c.id, url, reason: `no watched text found${w.render ? '' : ' (page may need JavaScript: set "render": true)'}`, blocked: false }); continue; }
      const ch = comparePage(url, prev.pages[url], snap);
      if (ch?.kind === 'changed') changedPages.push({ url, diff: ch.diffs.slice(0, 3) });
      pages[url] = ch ? snap : prev.pages[url];
      const a = analyzePage(url, r.raw, r.text, { card: c, names }, w.extractors);
      cands.push(...a.candidates); obs.push(...a.observations);
    }
    if (tccp) cands.push(...cfpbCandidates(c, aliases[c.id], tccp.rows, tccp.url));
    const { decisions, conflicts } = decide(cands);
    const p = proposalsFor(c, decisions);
    proposals.push(...p.proposals);
    for (const x of conflicts) s.conflicts.push({ cardId: c.id, ...x });
    for (const o of [...new Set([...obs, ...p.observations])]) s.observations.push({ cardId: c.id, text: o });
    const fields = Object.fromEntries(decisions.map((d) => [d.field, d.value]));
    // "Page changed, look": watched text changed but every value we can read is the same as last time.
    if (changedPages.length && !p.proposals.length && JSON.stringify(fields) === JSON.stringify(prev.fields)) for (const cp of changedPages) s.pageChanged.push({ cardId: c.id, ...cp });
    state.cards[c.id] = { pages, fields: decisions.length ? fields : prev.fields };
  });

  // ---- discovery
  const catalog: CatalogEntry[] = cards.map((c) => ({ id: c.id, issuer: c.issuer, names: cardNames(c.name, aliases[c.id]), urls: [...(cfg.cards[c.id]?.urls ?? []), ...c.sources.map((x) => x.url)] }));
  for (const iss of issuersDue) {
    const d: Summary['discovery'][number] = { issuer: iss.name, listed: 0, known: 0, possible: [], new: [], failures: [] };
    const seen = new Set<string>();
    for (const url of iss.listingUrls) {
      const r = await fetchWithFallback(fetchPage, url, { render: iss.render, keywords: ['card'], renderer });
      if (!r.ok) { d.failures.push(`${url}: ${r.reason}`); fail(iss.name, { cardId: '(listing)', url, reason: r.reason, blocked: r.blocked }); continue; }
      const listed = parseListing(r.raw, url, iss).filter((l) => !seen.has(l.url));
      listed.forEach((l) => seen.add(l.url));
      if (!listed.length) d.failures.push(`${url}: no card links matched cardUrlPattern`);
      for (const l of listed) {
        d.listed++;
        const m = matchListed(l, iss, catalog);
        if (m.status === 'known') d.known++;
        else if (m.status === 'possible') d.possible.push({ name: l.name, url: l.url, like: m.cardId!, score: m.score });
        else {
          const p = newCardProposal(m, iss, url, args.today);
          if (byId.has(p.itemId)) { d.possible.push({ name: l.name, url: l.url, like: p.itemId, score: m.score }); continue; }
          d.new.push({ name: l.name, url: l.url }); proposals.push(p);
        }
      }
    }
    s.discovery.push(d);
  }

  // ---- news (summary only)
  if (args.news && !args.cards.length) {
    const al = Object.fromEntries(cards.map((c) => [c.id, [c.name, ...aliases[c.id]]]));
    for (const feed of feeds.feeds) {
      const r = await fetchPage(feed.url, 'application/rss+xml, application/atom+xml, application/xml, text/xml');
      if (!r.ok) { notes.push(`feed ${feed.name}: ${r.reason}`); continue; }
      for (const m of matchNews(parseFeed(r.raw, feed.name).slice(0, feeds.maxItemsPerFeed), al)) {
        if (state.seenNews.includes(m.item.id)) continue;
        state.seenNews.push(m.item.id);
        s.news.push({ title: m.item.title, link: m.item.link, cardIds: m.cardIds });
      }
    }
    state.seenNews = state.seenNews.slice(-2000);
  }
  await closeRenderer();

  // ---- payload, send or dry run
  // Do not repeat an identical suggestion sent in the last `resendAfterDays` days (a rejected one would nag daily).
  const pkey = (p: Proposal) => sha(`${p.itemId}|${p.path.join('.')}|${JSON.stringify(p.proposedValue)}`);
  const resendDays = cfg.global.resendAfterDays ?? 14;
  for (const [k, d] of Object.entries(state.sent!)) if ((Date.parse(args.today) - Date.parse(d)) / 86400000 >= resendDays) delete state.sent![k];
  const issuerOf = (id: string) => byId.get(id)?.issuer ?? id;
  const clean = dropBoilerplate(proposals, issuerOf);
  notes.push(...clean.dropped);
  const fresh = clean.proposals.filter((p) => !state.sent![pkey(p)]);
  if (fresh.length < clean.proposals.length) notes.push(`${clean.proposals.length - fresh.length} suggestion(s) already sent in the last ${resendDays} days were not repeated.`);
  const fin = finalizeProposals(fresh);
  s.proposals = { total: fin.proposals.length, high: fin.proposals.filter((p) => p.confidence === 'high').length, medium: fin.proposals.filter((p) => p.confidence === 'medium').length,
    low: fin.proposals.filter((p) => p.confidence === 'low').length, newCards: fin.proposals.filter((p) => !p.path.length).length, dropped: fin.dropped };
  const canSend = !!(supa.url && supa.anonKey && supa.token) && !args.dryRun;
  s.dryRun = !canSend;
  let submitted = canSend ? '' : `Dry run: ${fin.proposals.length} suggestion(s) NOT sent (${args.dryRun ? '--dry-run/--offline' : 'PERKPILOT_BOT_TOKEN or Supabase URL/anon key not set'}). Payload: watch-payload.json.`;
  let code = 0;
  const summary = capSummary(s);
  if (canSend) {
    try {
      const res = await submit(supa, summary, fin.proposals, opts.fetchImpl ?? fetch);
      for (const p of fin.proposals) state.sent![pkey(p)] = args.today;
      submitted = `Sent to Supabase: run ${res.map((r) => r.run).join(', ')}, ${res.reduce((n, r) => n + r.added, 0)} new suggestion(s) (duplicates of open ones are skipped).`;
    } catch (e) { submitted = `**Sending failed**: ${(e as Error).message}`; errors.push(submitted); code = 1; }
  }
  const report = formatReport(summary, fin.proposals, submitted);
  mkdirSync(args.out, { recursive: true });
  writeFileSync(join(args.out, 'watch-report.md'), report);
  writeFileSync(join(args.out, 'watch-payload.json'), JSON.stringify({ p_summary: summary, p_proposals: fin.proposals }, null, 1) + '\n');
  if (!args.offline) writeFileSync(statePath, JSON.stringify(state) + '\n');
  if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, report.slice(0, 900_000));
  console.log(report);
  console.log(`Report: ${join(args.out, 'watch-report.md')}`);
  return code;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  run(process.argv.slice(2)).then((c) => process.exit(c), (e) => { console.error(e); process.exit(1); });
}
