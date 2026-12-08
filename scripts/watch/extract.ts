import type { Card } from '../../src/lib/schema';
import { cleanText } from './text';

/**
 * A field an extractor may check. Only simple numbers:
 *  annualFeeUsd | signupBonus.amount | signupBonus.spendUsd | benefits.<benefitId>   (benefit = valueUsd per period)
 */
export type FieldPath = string;
export interface ExtractorSpec {
  pattern: string;               // JS regex source, case-insensitive, exactly ONE capture group holding the number
  urls?: string[];               // restrict to these pages (default: all pages of the card)
  valueMap?: Record<string, number>; // e.g. {"no": 0} for "No annual fee"
  min?: number; max?: number;    // sanity bounds; outside = unknown
}
export interface PageText { url: string; text: string }
export type ExtractResult =
  | { field: FieldPath; status: 'found'; value: number; urls: string[]; snippet: string }
  | { field: FieldPath; status: 'unknown'; reason: string; values: number[]; urls: string[] };

const DEFAULT_BOUNDS: Record<string, [number, number]> = {
  annualFeeUsd: [0, 2000], 'signupBonus.amount': [1, 1_000_000], 'signupBonus.spendUsd': [0, 100_000],
};
const bounds = (field: string): [number, number] => DEFAULT_BOUNDS[field] ?? (field.startsWith('benefits.') ? [0, 5000] : [0, 1e9]);

export function isSupportedField(field: string): boolean {
  return field in DEFAULT_BOUNDS || /^benefits\.[a-z0-9-]+$/.test(field);
}

function parseNumber(raw: string, map?: Record<string, number>): number | undefined {
  const key = raw.trim().toLowerCase();
  if (map && key in map) return map[key];
  if (!/^\d{1,3}(?:,\d{3})*(?:\.\d+)?$|^\d+(?:\.\d+)?$/.test(key)) return undefined;
  const n = Number(key.replace(/,/g, ''));
  return Number.isFinite(n) ? n : undefined;
}

/**
 * Card-name index for attribution. Issuer pages often carry comparison blocks for sibling cards
 * ("Chase Sapphire Reserve: Earn 100,000 bonus points...") on the page of another card, so every match must be
 * attributable to the page's own card. The index maps every catalog name/alias (lower-cased) to the card ids it names.
 */
export interface NameIndex { re: RegExp | null; owners: Map<string, string[]> }

const ISSUER_PREFIX = /^(?:the |chase |capital one |citi |american express |amex |wells fargo |bank of america |u\.s\. bank |\/ )+/i;
const CARD_SUFFIX = / (?:visa signature |visa infinite |visa )?(?:credit )?card(?: from american express| by citi)?$| from american express$| by citi$/i;
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Names a card goes by: its full name, configured aliases, and short forms (issuer prefix / "Card" suffix removed, >= 2 words). */
export function cardNames(name: string, aliases: string[] = []): string[] {
  const out = new Set<string>();
  const add = (n: string, derived = false) => {
    const t = cleanText(n).replace(/\s+/g, ' ').trim();
    if (!t || (derived && (!t.includes(' ') || /^the /i.test(t)))) return;
    out.add(t);
  };
  add(name); aliases.forEach((a) => add(a));
  const noPrefix = name.replace(ISSUER_PREFIX, '');
  for (const n of [noPrefix, name.replace(CARD_SUFFIX, ''), noPrefix.replace(CARD_SUFFIX, '')]) add(n, true);
  return [...out];
}

export function buildNameIndex(cards: { id: string; names: string[] }[]): NameIndex {
  const owners = new Map<string, string[]>();
  for (const c of cards) for (const n of c.names) {
    const k = n.toLowerCase();
    const ids = owners.get(k) ?? [];
    if (!ids.includes(c.id)) ids.push(c.id);
    owners.set(k, ids);
  }
  // Longest first, so at any position the longest name wins ("Sapphire Reserve" never matches as "Reserve").
  const names = [...owners.keys()].sort((a, b) => b.length - a.length).map(escapeRe);
  const re = names.length ? new RegExp(`(?<![a-z0-9])(?:${names.join('|')})(?![a-z0-9])`, 'gi') : null;
  return { re, owners };
}

interface NameHit { start: number; end: number; ids: string[]; name: string }
function findNames(text: string, idx: NameIndex): NameHit[] {
  if (!idx.re) return [];
  const hits: NameHit[] = [];
  for (const m of text.matchAll(idx.re)) hits.push({ start: m.index!, end: m.index! + m[0].length, ids: idx.owners.get(m[0].toLowerCase()) ?? [], name: m[0] });
  return hits;
}

/** Who a match belongs to: the card named closest before it (within `windowChars`), or inside the matched text. */
export interface Attribution { cardId: string; names: NameIndex; windowChars?: number }

/**
 * Run one extractor over the pages it applies to. Fails closed: the result is `found` only when at least one
 * match exists and ALL matches (across all pages) agree on one value inside the sanity bounds. Anything else
 * (no match, two different numbers, unparsable capture, out-of-range) is `unknown` - never a guess.
 *
 * With `attr`, each match is first attributed: if the nearest catalog card name in the text before it
 * (default 200 chars) or inside it names a DIFFERENT card, the match is dropped (it belongs to a comparison block).
 * If the remaining matches disagree, matches whose nearest name is the card's own name are preferred; if that
 * still is not exactly one value, the result is `unknown`.
 */
export function runExtractor(field: FieldPath, spec: ExtractorSpec, pages: PageText[], attr?: Attribution): ExtractResult {
  let re: RegExp;
  try { re = new RegExp(spec.pattern, 'gi'); } catch (e) { return { field, status: 'unknown', reason: `bad pattern: ${(e as Error).message}`, values: [], urls: [] }; }
  const groups = new RegExp(`${spec.pattern}|`).exec('')!.length - 1;
  if (groups !== 1) return { field, status: 'unknown', reason: `pattern must have exactly 1 capture group (has ${groups})`, values: [], urls: [] };
  const use = spec.urls?.length ? pages.filter((p) => spec.urls!.includes(p.url)) : pages;
  if (!use.length) return { field, status: 'unknown', reason: 'no fetched page to check', values: [], urls: [] };
  const [lo, hi] = [spec.min ?? bounds(field)[0], spec.max ?? bounds(field)[1]];
  const win = attr?.windowChars ?? 200;
  interface Hit { value: number; url: string; snippet: string; own: boolean }
  const hits: Hit[] = []; const rejected: string[] = []; let bad = '';
  for (const p of use) {
    const text = cleanText(p.text).replace(/\s+/g, ' ');
    const names = attr ? findNames(text, attr.names) : [];
    for (const m of text.matchAll(re)) {
      const start = m.index!, end = start + m[0].length;
      let own = false;
      if (attr) {
        const near = names.filter((n) => n.start >= start - win && n.start < end).pop();
        if (near && !near.ids.includes(attr.cardId)) { rejected.push(near.name); continue; }
        own = !!near;
      }
      const v = m[1] === undefined ? undefined : parseNumber(m[1], spec.valueMap);
      if (v === undefined) { bad = `unparsable capture "${m[1]}"`; continue; }
      if (v < lo || v > hi) { bad = `value ${v} outside ${lo}..${hi}`; continue; }
      hits.push({ value: v, url: p.url, own, snippet: text.slice(Math.max(0, start - 60), end + 60).trim() });
    }
  }
  const distinct = (hs: Hit[]) => [...new Set(hs.map((h) => h.value))].sort((a, b) => a - b);
  const urlsOf = (hs: Hit[]) => [...new Set(hs.map((h) => h.url))];
  const vs = distinct(hits);
  const skipped = rejected.length ? `; ${rejected.length} match(es) skipped as belonging to another card (${[...new Set(rejected)].join(', ')})` : '';
  if (bad) return { field, status: 'unknown', reason: bad + skipped, values: vs, urls: urlsOf(hits) };
  if (vs.length === 0) return { field, status: 'unknown', reason: rejected.length ? `no match attributable to this card${skipped}` : 'no match', values: [], urls: [] };
  let chosen = hits;
  if (vs.length > 1) {
    const own = hits.filter((h) => h.own);
    if (distinct(own).length !== 1) return { field, status: 'unknown', reason: `ambiguous: ${vs.length} different values${skipped}`, values: vs, urls: urlsOf(hits) };
    chosen = own;
  }
  const value = chosen[0].value;
  const same = chosen.filter((h) => h.value === value);
  return { field, status: 'found', value, urls: urlsOf(same), snippet: same[0].snippet };
}

/** Current value of a field in cards.json (undefined if the card has no such field/benefit). */
export function getField(card: Card, field: FieldPath): number | undefined {
  if (field === 'annualFeeUsd') return card.annualFeeUsd;
  if (field === 'signupBonus.amount') return card.signupBonus?.amount;
  if (field === 'signupBonus.spendUsd') return card.signupBonus?.spendUsd;
  if (field.startsWith('benefits.')) return card.benefits.find((b) => b.id === field.slice(9))?.valueUsd;
  return undefined;
}

/** Set an existing field. Returns false (and changes nothing) if the field/benefit does not exist: we never create or delete. */
export function setField(card: Card, field: FieldPath, value: number): boolean {
  if (field === 'annualFeeUsd') { card.annualFeeUsd = value; return true; }
  if (field === 'signupBonus.amount' && card.signupBonus) { card.signupBonus.amount = value; return true; }
  if (field === 'signupBonus.spendUsd' && card.signupBonus) { card.signupBonus.spendUsd = value; return true; }
  if (field.startsWith('benefits.')) {
    const b = card.benefits.find((x) => x.id === field.slice(9));
    if (b) { b.valueUsd = value; return true; }
  }
  return false;
}
