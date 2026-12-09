import type { Card, Merchant } from './schema';
import { issuerShort, shortName } from './plain';

export const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

function lev(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      rowMin = Math.min(rowMin, cur[j]);
    }
    if (rowMin > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

/** Score how well `query` matches `text` (0 = no match). Every query token must match some word. */
export function fuzzyScore(query: string, text: string): number {
  const q = norm(query), t = norm(text);
  if (!q) return 1;
  if (!t) return 0;
  if (t === q) return 100;
  let total = 0;
  const words = t.split(' ');
  for (const tok of q.split(' ')) {
    let best = 0;
    for (const w of words) {
      if (w === tok) best = Math.max(best, 10);
      else if (w.startsWith(tok)) best = Math.max(best, 8);
      else if (tok.length >= 3 && w.includes(tok)) best = Math.max(best, 5);
      else if (tok.length >= 4 && lev(tok, w.slice(0, tok.length), 1) <= 1) best = Math.max(best, 3);
      else if (tok.length >= 4 && lev(tok, w, 1) <= 1) best = Math.max(best, 3);
      else if (tok.length === 3 && w.length === 4 && lev(tok, w, 1) <= 1) best = Math.max(best, 2); // "amx" -> "amex"
    }
    if (!best && tok.length >= 3 && t.replace(/ /g, '').includes(tok)) best = 4; // "sapphirepref"
    if (!best) return 0;
    total += best;
  }
  if (t.startsWith(q)) total += 6;
  else if (t.includes(q)) total += 3;
  return total;
}

export function searchCards(cards: Card[], query: string): Card[] {
  if (!norm(query)) return cards;
  return cards
    .map(c => ({ c, s: Math.max(fuzzyScore(query, c.name) * 1.5, fuzzyScore(query, shortName(c)) * 1.6, fuzzyScore(query, `${issuerShort(c.issuer)} ${c.name}`), fuzzyScore(query, `${c.issuer} ${c.name}`), fuzzyScore(query, `${c.currency} ${c.issuer}`) * 0.6, fuzzyScore(query, c.tags.join(' ')) * 0.4) }))
    .filter(x => x.s > 0).sort((a, b) => b.s - a.s || isBiz(a.c) - isBiz(b.c) || a.c.name.localeCompare(b.c.name)).map(x => x.c);
}
/** On a tie, personal cards come before business cards (most people look for their own card). */
const isBiz = (c: Card) => (/\bbusiness\b/i.test(c.name) || c.tags.includes('business') ? 1 : 0);
export function searchMerchants(merchants: Merchant[], query: string): Merchant[] {
  if (!norm(query)) return [];
  return merchants
    .map(m => ({ m, s: Math.max(fuzzyScore(query, m.name) * 1.2, ...m.aliases.map(a => fuzzyScore(query, a))) }))
    .filter(x => x.s > 0).sort((a, b) => b.s - a.s || a.m.name.localeCompare(b.m.name)).map(x => x.m);
}
