import { sha } from './text';

export interface FeedItem { id: string; title: string; link: string; date?: string; feed: string }
export interface NewsMatch { item: FeedItem; cardIds: string[] }

const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '-', mdash: '-', rsquo: "'", lsquo: "'", ldquo: '"', rdquo: '"', hellip: '…' };
function decode(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m)
    .replace(/\s+/g, ' ')
    .trim();
}
function tag(block: string, name: string): string | undefined {
  const m = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i'));
  return m ? decode(m[1]) : undefined;
}

/** Tiny RSS 2.0 / Atom parser: title, link, guid/id, date. Malformed input yields fewer items, never throws. */
export function parseFeed(xml: string, feed: string): FeedItem[] {
  const items: FeedItem[] = [];
  for (const m of xml.matchAll(/<(item|entry)\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
    const b = m[2];
    const title = tag(b, 'title') ?? '';
    let link = tag(b, 'link') ?? '';
    if (!link) link = b.match(/<link\b[^>]*?href=["']([^"']+)["'][^>]*?(?:rel=["']alternate["'])?[^>]*\/?>/i)?.[1] ?? '';
    const guid = tag(b, 'guid') ?? tag(b, 'id') ?? link ?? title;
    const date = tag(b, 'pubDate') ?? tag(b, 'updated') ?? tag(b, 'published');
    if (!title) continue;
    items.push({ id: sha(`${feed}|${guid || title}`), title, link: decode(link), date, feed });
  }
  return items;
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Match item titles against card names/aliases (case-insensitive, whole words). When two cards match overlapping
 * text, only the more specific one counts, so "Venture X" does not also count as "Venture".
 */
export function matchNews(items: FeedItem[], aliases: Record<string, string[]>): NewsMatch[] {
  const pats = Object.entries(aliases).flatMap(([id, as]) => as.filter(Boolean).map((a) => ({ id, re: new RegExp(`(?<![\\w])${esc(a)}(?![\\w])`, 'gi') })));
  const out: NewsMatch[] = [];
  for (const item of items) {
    const hits: { id: string; s: number; e: number }[] = [];
    for (const p of pats) for (const m of item.title.matchAll(p.re)) hits.push({ id: p.id, s: m.index!, e: m.index! + m[0].length });
    // Overlapping hits of different cards: the one reaching further right is the more specific name
    // ("Capital One Venture" vs "Venture X" in "Capital One Venture X"); same end -> the longer one.
    const keep = hits.filter((h) => !hits.some((o) => o.id !== h.id && o.s < h.e && h.s < o.e && (o.e > h.e || (o.e === h.e && o.s < h.s))));
    const ids = [...new Set(keep.map((h) => h.id))].sort();
    if (ids.length) out.push({ item, cardIds: ids });
  }
  return out;
}
