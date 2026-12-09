/* Three independent ways to read a card page. Each yields Candidates; score.ts decides by agreement.
   (a) structured: JSON-LD, __NEXT_DATA__, window.__INITIAL_STATE__ (and similar), <script type="application/json">, data-* attributes
   (b) text: attributed regex over the page text (generic patterns + per-card extractors from sources.json)
   (c) table: <table> rows, <dl> pairs and "label line / value line" pairs for Annual fee, Foreign transaction fee, ... */
import type { Card } from '../../src/lib/schema';
import { htmlToText } from '../lib/html';
import { findNames, runExtractor, type ExtractorSpec, type NameIndex } from './extract';
import { creditTokens, flat, parseFacts, type Fact, type Period } from './parse';

export type Strategy = 'structured' | 'text' | 'table' | 'cfpb';
export interface Candidate { field: string; value: unknown; strategy: Strategy; url: string; snippet: string; own: boolean }
export interface Ctx { card: Card; names: NameIndex; windowChars?: number }

/** Who a position in `text` belongs to: drop if the closest card name before it (within window) is another card. */
function attribute(text: string, start: number, end: number, ctx: Ctx, hits = findNames(text, ctx.names)): 'own' | 'other' | 'none' {
  const win = ctx.windowChars ?? 200;
  const near = hits.filter((n) => n.start >= start - win && n.start < end).pop();
  if (!near) return 'none';
  return near.ids.includes(ctx.card.id) ? 'own' : 'other';
}
/** Does a label (JSON "name", table header) name this card, another card, or nothing we know? */
function whoIs(label: string, ctx: Ctx): 'own' | 'other' | 'none' {
  const hits = findNames(flat(label), ctx.names);
  if (!hits.length) return 'none';
  return hits.some((h) => h.ids.includes(ctx.card.id)) ? 'own' : 'other';
}

const ANNUAL: Record<Period, number> = { monthly: 12, quarterly: 4, semiannual: 2, annual: 1, multiyear: 0.25 };
/** Map a parsed credit onto one of the card's benefits (unique best token overlap), as field `benefits.<id>`. */
export function matchCredit(card: Card, c: { valueUsd: number; period?: Period; name: string }): { field: string; value: number } | { observation: string } {
  const toks = new Set(creditTokens(c.name));
  const scored = card.benefits.map((b) => {
    const bt = new Set(creditTokens(`${b.name} ${b.id}`));
    const inter = [...toks].filter((x) => bt.has(x)).length;
    return { b, score: toks.size ? inter / toks.size : 0, extra: bt.size - inter };
  }).filter((x) => x.score >= 0.5).sort((a, b) => b.score - a.score || a.extra - b.extra);
  const label = `$${c.valueUsd}${c.period ? ` ${c.period}` : ''} "${c.name}" credit`;
  if (!scored.length) return { observation: `${label} is on the page but matches no benefit in the catalog` };
  if (scored.length > 1 && scored[0].score === scored[1].score && scored[0].extra === scored[1].extra) return { observation: `${label} could be ${scored.map((s) => s.b.id).join(' or ')}` };
  const b = scored[0].b;
  if (!c.period || c.period === b.period) return { field: `benefits.${b.id}`, value: c.valueUsd };
  if (c.valueUsd * ANNUAL[c.period] === b.valueUsd * ANNUAL[b.period as Period]) return { field: `benefits.${b.id}`, value: b.valueUsd }; // same money, other wording
  return { observation: `${label} vs catalog ${b.id} $${b.valueUsd} ${b.period}: different period, check by hand` };
}

function factsToCandidates(facts: Fact[], text: string, ctx: Ctx, strategy: Strategy, url: string, forced: 'own' | 'none' | null, observations: string[]): Candidate[] {
  const out: Candidate[] = [];
  const hits = forced ? [] : findNames(text, ctx.names);
  for (const f of facts) {
    const who = forced ?? attribute(text, f.start, f.end, ctx, hits);
    if (who === 'other') continue;
    const snippet = text.slice(Math.max(0, f.start - 80), f.end + 80).trim();
    if (f.field === 'credit') {
      const m = matchCredit(ctx.card, f.value);
      if ('observation' in m) { if (who === 'own' || strategy !== 'text') observations.push(m.observation); continue; }
      out.push({ field: m.field, value: m.value, strategy, url, snippet, own: who === 'own' });
    } else out.push({ field: f.field, value: f.value, strategy, url, snippet, own: who === 'own' });
  }
  return out;
}

// ---------------------------------------------------------------- (b) text
export function textStrategy(url: string, pageText: string, ctx: Ctx, extractors: Record<string, ExtractorSpec> = {}, observations: string[] = []): Candidate[] {
  const text = flat(pageText);
  const out = factsToCandidates(parseFacts(text), text, ctx, 'text', url, null, observations);
  // Hand-written per-card regexes (sources.json "extractors"): same attribution rules, counted as the text strategy.
  for (const [field, spec] of Object.entries(extractors)) {
    const r = runExtractor(field, spec, [{ url, text: pageText }], { cardId: ctx.card.id, names: ctx.names, windowChars: ctx.windowChars });
    if (r.status === 'found' && !out.some((c) => c.field === field && c.value === r.value)) out.push({ field, value: r.value, strategy: 'text', url, snippet: r.snippet, own: true });
  }
  return out;
}

// ---------------------------------------------------------------- (a) structured
/** Cut one balanced JSON object/array starting at s[i] ('{' or '['), string-aware. */
export function sliceBalanced(s: string, i: number): string | undefined {
  const open = s[i]; const close = open === '{' ? '}' : open === '[' ? ']' : '';
  if (!close) return undefined;
  let depth = 0; let inStr = false; let q = '';
  for (let j = i; j < s.length && j - i < 5_000_000; j++) {
    const ch = s[j];
    if (inStr) { if (ch === '\\') j++; else if (ch === q) inStr = false; continue; }
    if (ch === '"' || ch === "'") { inStr = true; q = ch; continue; }
    if (ch === '{' || ch === '[') depth++;
    else if (ch === '}' || ch === ']') { depth--; if (depth === 0) return s.slice(i, j + 1); }
  }
  return undefined;
}
const decodeAttr = (v: string) => v.replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const tryJson = (s: string): unknown => { try { return JSON.parse(s); } catch { return undefined; } };

export interface Blob { source: string; value: unknown }
export function extractBlobs(html: string): Blob[] {
  const out: Blob[] = [];
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const attrs = m[1], body = m[2].trim();
    if (/type=["']application\/ld\+json["']/i.test(attrs)) { const v = tryJson(body); if (v !== undefined) out.push({ source: 'json-ld', value: v }); continue; }
    if (/id=["']__NEXT_DATA__["']/i.test(attrs) || /type=["']application\/json["']/i.test(attrs)) { const v = tryJson(body); if (v !== undefined) out.push({ source: /__NEXT_DATA__/.test(attrs) ? '__NEXT_DATA__' : 'json-script', value: v }); continue; }
    for (const a of body.matchAll(/(?:window\.)?(__INITIAL_STATE__|__PRELOADED_STATE__|__APP_STATE__|__APOLLO_STATE__|digitalData|cardData|productData)\s*=\s*(?=[{[])/g)) {
      const j = sliceBalanced(body, a.index! + a[0].length);
      const v = j ? tryJson(j) : undefined;
      if (v !== undefined) out.push({ source: a[1], value: v });
    }
  }
  // data-* attributes: one object per element that carries offer-ish data attributes.
  for (const m of html.matchAll(/<[a-z][a-z0-9-]*\b((?:\s+[a-z0-9:_-]+(?:=(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*\/?>/gi)) {
    if (!m[1].includes('data-')) continue;
    const obj: Record<string, unknown> = {}; let interesting = false;
    for (const a of m[1].matchAll(/\s(data-[a-z0-9_-]+|aria-label|title)=(?:"([^"]*)"|'([^']*)')/gi)) {
      const key = a[1].toLowerCase(); const val = decodeAttr(a[2] ?? a[3] ?? '');
      const k = key.replace(/^data-/, '').replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
      obj[k === 'aria-label' ? 'ariaLabel' : k] = /^[[{]/.test(val.trim()) ? (tryJson(val) ?? val) : val;
      if (key.startsWith('data-') && /fee|bonus|offer|apr|reward|earn|product|card/.test(key)) interesting = true;
    }
    if (interesting) out.push({ source: 'data-attr', value: obj });
  }
  return out;
}

const NAME_KEYS = ['name', 'cardName', 'productName', 'card_name', 'product_name', 'displayName', 'cardTitle', 'title', 'ariaLabel'];
const nk = (k: string) => k.toLowerCase().replace(/[^a-z0-9]/g, '');
const money = (v: unknown): number | undefined => {
  if (typeof v === 'number') return Number.isFinite(v) && v >= 0 ? v : undefined;
  if (typeof v !== 'string') return undefined;
  const s = v.trim().toLowerCase();
  if (/^(?:none|no|n\/a|\$0(?:\.00)?|0)$/.test(s)) return 0;
  const m = s.match(/^\$?(\d{1,3}(?:,\d{3})+|\d+)(?:\.00)?$/);
  return m ? Number(m[1].replace(/,/g, '')) : undefined;
};
const pct = (v: unknown): number | undefined => {
  if (typeof v === 'number') return v >= 0 && v <= 10 ? v : undefined;
  if (typeof v !== 'string') return undefined;
  const s = v.trim().toLowerCase();
  if (/^(?:none|no|\$0|0%?|n\/a)$/.test(s)) return 0;
  const m = s.match(/^(\d(?:\.\d{1,2})?)\s*%$/);
  return m ? Number(m[1]) : undefined;
};

export function structuredStrategy(url: string, html: string, ctx: Ctx, observations: string[] = []): Candidate[] {
  const out: Candidate[] = []; let budget = 200_000;
  const walk = (v: unknown, owner: 'own' | 'other' | 'none', src: string, path: string) => {
    if (budget-- <= 0 || v === null || v === undefined) return;
    if (Array.isArray(v)) {
      const strs = v.filter((x) => typeof x === 'string');
      if (strs.length) walk({ items: strs.join('. ') }, owner, src, path); // ["4X points on dining", ...]: read as one text
      v.forEach((x, i) => { if (typeof x === 'object') walk(x, owner, src, `${path}[${i}]`); });
      return;
    }
    if (typeof v !== 'object') return;
    const o = v as Record<string, unknown>;
    const label = NAME_KEYS.map((k) => o[k]).find((x) => typeof x === 'string' && x.length < 200) as string | undefined;
    const who = label ? whoIs(label, ctx) : 'none';
    const me = who === 'none' ? owner : who;
    if (me === 'other') return; // a sibling card's product object: skip it and everything inside
    for (const [k, x] of Object.entries(o)) {
      const key = nk(k); const at = `${src}:${path}.${k}`;
      const push = (field: string, value: unknown) => out.push({ field, value, strategy: 'structured', url, snippet: `${at} = ${JSON.stringify(x).slice(0, 300)}`, own: me === 'own' });
      if (x !== null && typeof x === 'object') { walk(x, me, src, `${path}.${k}`); continue; }
      if (key.includes('annualfee') && !/waiv|intro|first|text|disclaim|footnote|desc|label|apr/.test(key)) {
        const n = money(x); if (n !== undefined && n <= 2000) { push('annualFeeUsd', n); continue; }
      }
      if (/foreign(?:transaction|purchase|exchange)?fee|^ftf$/.test(key)) { const p = pct(x); if (p !== undefined) { push('foreignTxFeePct', p); continue; } }
      if (/^(?:bonuspoints|bonusmiles|bonusamount|welcomebonusamount|welcomeofferamount|signupbonusamount|offeramount)$/.test(key)) { const n = money(x); if (n !== undefined && n > 0) { push('signupBonus.amount', n); continue; } }
      if (/^(?:spendrequirement|minimumspend|bonusspend|spendamount|requiredspend)$/.test(key)) { const n = money(x); if (n !== undefined) { push('signupBonus.spendUsd', n); continue; } }
      if (/^(?:introapr|introductoryapr|intropurchaseapr)$/.test(key) && typeof x === 'string' && /\b0(?:\.00)?%/.test(x)) { push('introApr', true); continue; }
      if (typeof x === 'string' && x.length >= 15 && x.length <= 3000 && /annual fee|bonus|foreign|earn|credit|apr|cash back|points|miles/i.test(x)) {
        const text = flat(x.includes('<') ? htmlToText(x) : x);
        // A string that names another card belongs to it; one naming ours (or nothing) inherits the object's owner.
        const whoText = whoIs(text, ctx);
        if (whoText === 'other' && me !== 'own') continue;
        for (const c of factsToCandidates(parseFacts(text), text, ctx, 'structured', url, whoText === 'own' || me === 'own' ? 'own' : 'none', observations)) out.push({ ...c, snippet: `${at}: ${c.snippet}` });
      }
    }
  };
  for (const b of extractBlobs(html)) walk(b.value, 'none', b.source, '$');
  return out;
}

// ---------------------------------------------------------------- (c) tables / definition lists
const cellText = (h: string) => flat(htmlToText(h));
const LABELS: [RegExp, (v: string) => Fact[]][] = [
  [/^annual (?:membership )?fee\b/i, (v) => parseFacts(/annual fee/i.test(v) ? v : `annual fee: ${v}`).filter((f) => f.field === 'annualFeeUsd' || f.field === 'firstYearAnnualFeeWaived')],
  [/^foreign (?:transaction|purchase|exchange) fees?\b/i, (v) => parseFacts(/foreign/i.test(v) ? v : `foreign transaction fee: ${v}`).filter((f) => f.field === 'foreignTxFeePct')],
  [/^intro(?:ductory)? (?:purchase )?apr\b/i, (v) => (/\b0(?:\.00)?%/.test(v) ? [{ field: 'introApr', value: true, start: 0, end: v.length }] : [])],
  [/^(?:welcome|intro|bonus|sign-?up|new cardmember) (?:offer|bonus)\b/i, (v) => parseFacts(v).filter((f) => f.field.startsWith('signupBonus.'))],
  [/^(?:rewards?(?: rate)?|earn(?:ing)?|points|cash back)\b/i, (v) => parseFacts(v).filter((f) => f.field.startsWith('earn.') || f.field === 'baseEarn')],
];
function rowFacts(label: string, value: string): Fact[] {
  const l = label.trim();
  for (const [re, fn] of LABELS) if (re.test(l)) return fn(value);
  return [];
}

export function tableStrategy(url: string, html: string, pageText: string, ctx: Ctx, observations: string[] = []): Candidate[] {
  const out: Candidate[] = [];
  const add = (label: string, value: string, own: 'own' | 'none') => {
    const facts = rowFacts(label, value);
    for (const c of factsToCandidates(facts, value, ctx, 'table', url, own, observations)) out.push({ ...c, snippet: `${label}: ${value}`.slice(0, 400) });
  };
  for (const t of html.matchAll(/<table\b[\s\S]*?<\/table>/gi)) {
    const rows = [...t[0].matchAll(/<tr\b[\s\S]*?<\/tr>/gi)].map((r) => [...r[0].matchAll(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((c) => cellText(c[1])));
    if (!rows.length) continue;
    // Comparison table: a header row naming cards. Use only this card's column; skip the table if it is not there.
    const head = rows[0]; const named = head.map((h) => (h ? whoIs(h, ctx) : 'none'));
    const caption = cellText((t[0].match(/<caption\b[^>]*>([\s\S]*?)<\/caption>/i) ?? ['', ''])[1]);
    if (named.filter((n) => n !== 'none').length >= 1 && head.length > 2) {
      const col = named.indexOf('own');
      if (col < 0) continue;
      for (const r of rows.slice(1)) if (r.length > col) add(r[0], r[col], 'own');
      continue;
    }
    // Plain two-column table; a caption naming another card disqualifies it.
    const capWho = caption ? whoIs(caption, ctx) : 'none';
    if (capWho === 'other') continue;
    for (const r of rows) if (r.length >= 2) add(r[0], r.slice(1).join(' '), capWho === 'own' ? 'own' : 'none');
  }
  for (const d of html.matchAll(/<dt\b[^>]*>([\s\S]*?)<\/dt>\s*<dd\b[^>]*>([\s\S]*?)<\/dd>/gi)) add(cellText(d[1]), cellText(d[2]), 'none');
  // "Annual fee" on its own line, value on the next line (div-based layouts).
  const lines = pageText.split('\n').map((l) => flat(l)).filter(Boolean);
  const joined = lines.join('\n');
  const hits = findNames(joined, ctx.names);
  let pos = 0;
  for (let i = 0; i < lines.length - 1; i++) {
    const l = lines[i];
    if (l.length <= 40 && LABELS.some(([re]) => re.test(l)) && !/\$|\d%/.test(l)) {
      const who = attribute(joined, pos, pos + l.length, ctx, hits);
      if (who !== 'other') add(l, lines[i + 1], who === 'own' ? 'own' : 'none');
    }
    pos += l.length + 1;
  }
  // The same row can appear in a <table> and as label/value lines: keep one per (field, value).
  const seen = new Set<string>();
  return out.filter((c) => { const k = `${c.field}|${JSON.stringify(c.value)}|${c.own}`; if (seen.has(k)) return false; seen.add(k); return true; });
}

/** All three strategies for one fetched page. */
export function analyzePage(url: string, html: string, text: string, ctx: Ctx, extractors?: Record<string, ExtractorSpec>) {
  const observations: string[] = [];
  const candidates = [
    ...structuredStrategy(url, html, ctx, observations),
    ...textStrategy(url, text, ctx, extractors, observations),
    ...tableStrategy(url, html, text, ctx, observations),
  ];
  return { candidates, observations: [...new Set(observations)] };
}
