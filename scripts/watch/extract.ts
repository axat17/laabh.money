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
 * Run one extractor over the pages it applies to. Fails closed: the result is `found` only when at least one
 * match exists and ALL matches (across all pages) agree on one value inside the sanity bounds. Anything else
 * (no match, two different numbers, unparsable capture, out-of-range) is `unknown` - never a guess.
 */
export function runExtractor(field: FieldPath, spec: ExtractorSpec, pages: PageText[]): ExtractResult {
  let re: RegExp;
  try { re = new RegExp(spec.pattern, 'gi'); } catch (e) { return { field, status: 'unknown', reason: `bad pattern: ${(e as Error).message}`, values: [], urls: [] }; }
  const groups = new RegExp(`${spec.pattern}|`).exec('')!.length - 1;
  if (groups !== 1) return { field, status: 'unknown', reason: `pattern must have exactly 1 capture group (has ${groups})`, values: [], urls: [] };
  const use = spec.urls?.length ? pages.filter((p) => spec.urls!.includes(p.url)) : pages;
  if (!use.length) return { field, status: 'unknown', reason: 'no fetched page to check', values: [], urls: [] };
  const [lo, hi] = [spec.min ?? bounds(field)[0], spec.max ?? bounds(field)[1]];
  const values = new Set<number>(); const urls = new Set<string>(); let snippet = ''; let bad = '';
  for (const p of use) {
    const text = cleanText(p.text).replace(/\s+/g, ' ');
    for (const m of text.matchAll(re)) {
      const v = m[1] === undefined ? undefined : parseNumber(m[1], spec.valueMap);
      if (v === undefined) { bad = `unparsable capture "${m[1]}"`; continue; }
      if (v < lo || v > hi) { bad = `value ${v} outside ${lo}..${hi}`; continue; }
      values.add(v); urls.add(p.url);
      if (!snippet) snippet = text.slice(Math.max(0, m.index! - 60), m.index! + m[0].length + 60).trim();
    }
  }
  const vs = [...values].sort((a, b) => a - b);
  if (bad) return { field, status: 'unknown', reason: bad, values: vs, urls: [...urls] };
  if (vs.length === 0) return { field, status: 'unknown', reason: 'no match', values: [], urls: [] };
  if (vs.length > 1) return { field, status: 'unknown', reason: `ambiguous: ${vs.length} different values`, values: vs, urls: [...urls] };
  return { field, status: 'found', value: vs[0], urls: [...urls], snippet };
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
