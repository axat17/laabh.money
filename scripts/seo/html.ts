// Small, dependency-free helpers for the static SEO pages: escaping, slugs, relative paths.

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' };
/** Escape any text for use in HTML text AND in quoted attribute values. Never pass data text un-escaped. */
export function esc(s: unknown): string {
  return String(s ?? '').replace(/[&<>"'`]/g, c => ESC[c]);
}

/** JSON for a <script type="application/ld+json"> block: `<`, `>`, `&` and line separators can't break out. */
export function jsonLd(obj: unknown): string {
  return JSON.stringify(obj)
    .replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
}

/** Tagged template: `${}` values are escaped unless wrapped with raw(). Arrays are joined. */
export class Raw { constructor(readonly html: string) {} toString() { return this.html; } }
export const raw = (s: string) => new Raw(s);
type Part = string | number | Raw | null | undefined | false | Part[];
const render = (v: Part): string => v == null || v === false ? '' : Array.isArray(v) ? v.map(render).join('') : v instanceof Raw ? v.html : esc(v);
export function html(strings: TemplateStringsArray, ...values: Part[]): Raw {
  let out = strings[0];
  values.forEach((v, i) => { out += render(v) + strings[i + 1]; });
  return new Raw(out);
}

/** FNV-1a 32-bit, base36: a short stable hash for slug tie-breaks. */
export function shortHash(s: string): string {
  let h = 0x811c9dc5;
  for (const ch of s) { h ^= ch.codePointAt(0)!; h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36).padStart(7, '0').slice(-6);
}

/** "Trader Joe's" -> "trader-joes", "Café & Bar" -> "cafe-and-bar". ASCII [a-z0-9-] only, max 80 chars. */
export function slugify(name: string): string {
  return name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ').replace(/\+/g, ' plus ')
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80).replace(/-+$/, '');
}

/**
 * Unique, stable slugs for a list of names. A name's slug depends only on the name itself:
 * the plain slug when nobody else shares it, otherwise slug + "-" + a hash of the exact name
 * (so adding/removing other stores never renames an existing page unless it newly collides).
 */
export function uniqueSlugs(names: string[]): Map<string, string> {
  const base = new Map<string, string[]>();
  for (const n of new Set(names)) {
    const s = slugify(n) || 'store';
    base.set(s, [...(base.get(s) ?? []), n]);
  }
  const out = new Map<string, string>();
  for (const [s, ns] of base) {
    if (ns.length === 1 && s !== 'store') out.set(ns[0], s);
    else for (const n of ns) out.set(n, `${s}-${shortHash(n)}`);
  }
  return out;
}

/** Relative prefix from a page directory path ("cards/amex-gold/") back to the site root ("../../"). */
export function relRoot(dir: string): string {
  const depth = dir.split('/').filter(Boolean).length;
  return depth ? '../'.repeat(depth) : './';
}

/** Visible text of a page (title + meta description + body text; JSON-LD, CSS and tags removed). */
export function visibleText(page: string): string {
  const title = page.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? '';
  const desc = page.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? '';
  const body = page.replace(/^[\s\S]*?<body[^>]*>/, '').replace(/<(script|style)\b[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ');
  return [title, desc, body].join('\n')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#96;/g, '`').replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ').trim();
}
