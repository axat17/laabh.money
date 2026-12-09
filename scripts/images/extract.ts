/* Pure helpers for card-image discovery: URL resolution, candidate extraction from issuer HTML, image-size parsing,
   shape/URL rejection heuristics. No network here (see discover.ts).

   Ranked strategies (score = trust, higher first):
     jsonld   90/70  JSON-LD `image` (Product/CreditCard/FinancialProduct = 90, anything else 70)
     img      80/75  <img>/<picture>/<source>/srcset/data-src whose alt/src/class/title names the card (80) or says
                     "card art"/"cardart"/"product-card" (75)
     cdn      65     any URL in the markup matching a known issuer card-art CDN pattern (CDN_PATTERNS)
     og       60     og:image / og:image:secure_url
     twitter  55     twitter:image
   Logos/favicons/banners/heroes are dropped by URL heuristics; shape is checked after the real GET. */

export type Strategy = 'jsonld' | 'img' | 'cdn' | 'og' | 'twitter';
export interface Candidate { url: string; strategy: Strategy; score: number }

/** Issuer card-art CDN/path patterns (observed or documented by the issuers; see docs/CARD-IMAGES.md). */
export const CDN_PATTERNS: { issuer: string; re: RegExp }[] = [
  { issuer: 'American Express', re: /https?:\/\/icm\.aexp-static\.com\/[^\s"'<>)]*(?:card|cart|art)[^\s"'<>)]*\.(?:png|jpe?g|webp)/gi },
  { issuer: 'American Express', re: /https?:\/\/[a-z0-9.-]*aexp-static\.com\/[^\s"'<>)]*\/cards?\/[^\s"'<>)]*\.(?:png|jpe?g|webp)/gi },
  { issuer: 'Chase', re: /https?:\/\/creditcards\.chase\.com\/[^\s"'<>)]*(?:card-?art|cardart|\/cards?\/|-card)[^\s"'<>)]*\.(?:png|jpe?g|webp)/gi },
  { issuer: 'Chase', re: /https?:\/\/(?:media|www)\.chase\.com\/[^\s"'<>)]*(?:card|cardart)[^\s"'<>)]*\.(?:png|jpe?g|webp)/gi },
  { issuer: 'Capital One', re: /https?:\/\/ui\.capitalone\.com\/[^\s"'<>)]*\.(?:png|jpe?g|webp)/gi },
  { issuer: 'Citi', re: /https?:\/\/[a-z0-9.-]*citi\.com\/[^\s"'<>)]*(?:card-?art|cardart|\/cards?\/)[^\s"'<>)]*\.(?:png|jpe?g|webp)/gi },
  { issuer: 'Discover', re: /https?:\/\/[a-z0-9.-]*discover(?:card)?\.com\/[^\s"'<>)]*(?:card-?art|cardart|card-)[^\s"'<>)]*\.(?:png|jpe?g|webp)/gi },
  { issuer: 'Wells Fargo', re: /https?:\/\/[a-z0-9.-]*wellsfargo\.com\/[^\s"'<>)]*(?:card-?art|cardart|\/cards?\/)[^\s"'<>)]*\.(?:png|jpe?g|webp)/gi },
  { issuer: 'Bank of America', re: /https?:\/\/[a-z0-9.-]*bankofamerica\.com\/[^\s"'<>)]*(?:card-?art|cardart|\/cards?\/)[^\s"'<>)]*\.(?:png|jpe?g|webp)/gi },
  { issuer: 'U.S. Bank', re: /https?:\/\/[a-z0-9.-]*usbank\.com\/[^\s"'<>)]*(?:card-?art|cardart|\/cards?\/)[^\s"'<>)]*\.(?:png|jpe?g|webp)/gi },
  { issuer: 'Barclays', re: /https?:\/\/[a-z0-9.-]*barclay(?:s|card)(?:us)?\.com\/[^\s"'<>)]*(?:card-?art|cardart|\/cards?\/)[^\s"'<>)]*\.(?:png|jpe?g|webp)/gi },
  { issuer: 'Apple', re: /https?:\/\/[a-z0-9.-]*apple\.com\/[^\s"'<>)]*(?:apple-?card|card)[^\s"'<>)]*\.(?:png|jpe?g|webp)/gi },
];

const BAD_URL = /(^|[\/_.\-])(logo|logos|favicon|sprite|icon|icons|avatar|banner|hero|header|footer|masthead|social|share|sharing|og-default|placeholder|spacer|pixel|tracking|background|bg|badge|seal|qr|arrow|chevron|loader|flag)([\/_.\-0-9]|$)/i;
const BAD_EXT = /\.(svg|gif|ico|css|js|mp4|webm|pdf)(\?|#|$)/i;

export function resolveUrl(raw: string, base: string): string | null {
  const s = raw.trim().replace(/&amp;/g, '&');
  if (!s || s.startsWith('data:') || s.startsWith('javascript:') || s.startsWith('#')) return null;
  try {
    const u = new URL(s, base);
    if (u.protocol === 'http:') u.protocol = 'https:'; // issuers all serve https; we only ever store https
    if (u.protocol !== 'https:') return null;
    u.hash = '';
    return u.toString();
  } catch { return null; }
}

/** Cheap URL-only screen. SVG is allowed through here and judged by its viewBox later. */
export function urlLooksBad(url: string): string | null {
  let path: string; try { path = new URL(url).pathname; } catch { return 'bad url'; }
  if (BAD_URL.test(path)) return 'logo/icon/banner/hero-like path';
  if (/\.(gif|ico|css|js|mp4|webm|pdf)(\?|#|$)/i.test(path)) return 'not an image type we accept';
  return null;
}
export { BAD_EXT };

/** Shape rule: width >= 200 and ratio (w/h) within the credit-card band (1.586 +/- 0.25, or generously 1.0-1.8). */
export function shapeOk(w: number, h: number): string | null {
  if (!(w > 0 && h > 0)) return 'unknown dimensions';
  if (w < 200) return `too small (${w}px wide)`;
  const r = w / h;
  if (!((r >= 1.336 && r <= 1.836) || (r >= 1.0 && r <= 1.8))) return `aspect ratio ${r.toFixed(2)} outside card band`;
  return null;
}
export const ratioScore = (w: number, h: number) => -Math.abs(w / h - 1.586);

// ---------------------------------------------------------------- image dimensions from bytes
export type ImgType = 'png' | 'jpeg' | 'webp' | 'avif' | 'svg';
export function sniffType(b: Uint8Array): ImgType | null {
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'png';
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg';
  const s = (o: number, n: number) => String.fromCharCode(...b.subarray(o, o + n));
  if (b.length > 12 && s(0, 4) === 'RIFF' && s(8, 4) === 'WEBP') return 'webp';
  if (b.length > 12 && s(4, 4) === 'ftyp' && /avif|avis/.test(s(8, 8))) return 'avif';
  if (/<svg[\s>]/i.test(new TextDecoder().decode(b.subarray(0, 2048)))) return 'svg';
  return null;
}

export function imageSize(b: Uint8Array): { type: ImgType; w: number; h: number } | null {
  const type = sniffType(b); if (!type) return null;
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  try {
    if (type === 'png') return { type, w: dv.getUint32(16), h: dv.getUint32(20) };
    if (type === 'jpeg') {
      let o = 2;
      while (o + 9 < b.length) {
        if (b[o] !== 0xff) { o++; continue; }
        const m = b[o + 1];
        if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { o += 2; continue; }
        const len = dv.getUint16(o + 2);
        if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { type, h: dv.getUint16(o + 5), w: dv.getUint16(o + 7) };
        o += 2 + len;
      }
      return null;
    }
    if (type === 'webp') {
      const fmt = String.fromCharCode(...b.subarray(12, 16));
      if (fmt === 'VP8X') return { type, w: 1 + (b[24] | (b[25] << 8) | (b[26] << 16)), h: 1 + (b[27] | (b[28] << 8) | (b[29] << 16)) };
      if (fmt === 'VP8L') { const v = dv.getUint32(21, true); return { type, w: (v & 0x3fff) + 1, h: ((v >> 14) & 0x3fff) + 1 }; }
      if (fmt === 'VP8 ') return { type, w: dv.getUint16(26, true) & 0x3fff, h: dv.getUint16(28, true) & 0x3fff };
      return null;
    }
    if (type === 'avif') { // find the 'ispe' box: [size]['ispe'][ver/flags 4][w 4][h 4]
      for (let i = 12; i + 20 < Math.min(b.length, 4096); i++) {
        if (b[i] === 0x69 && b[i + 1] === 0x73 && b[i + 2] === 0x70 && b[i + 3] === 0x65) return { type, w: dv.getUint32(i + 8), h: dv.getUint32(i + 12) };
      }
      return null;
    }
    const head = new TextDecoder().decode(b.subarray(0, 4096));
    const vb = /viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(head);
    if (vb) return { type, w: Math.round(+vb[1]), h: Math.round(+vb[2]) };
    return null; // svg without viewBox: reject
  } catch { return null; }
}

// ---------------------------------------------------------------- extraction
const decode = (s: string) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#x2F;/gi, '/').replace(/&#39;/g, "'");
const attrs = (tag: string): Record<string, string> => {
  const o: Record<string, string> = {};
  for (const m of tag.matchAll(/([a-zA-Z_:][-\w:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) o[m[1].toLowerCase()] = decode(m[2] ?? m[3] ?? m[4] ?? '');
  return o;
};
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const STOP = new Set(['the', 'from', 'card', 'credit', 'visa', 'signature', 'mastercard', 'world', 'elite', 'american', 'express', 'bank', 'of', 'america', 'card®', 'rewards', 'for', 'with', 'and', 'a']);

/** Name variants for a card; haystack must contain every significant token of at least one variant (>= 60% for long names). */
export function nameTokens(names: string[]): string[][] {
  const out: string[][] = [];
  for (const n of names) {
    const t = norm(n).split(' ').filter((w) => w.length > 1 && !STOP.has(w));
    if (t.length) out.push(t);
  }
  return out;
}
export function mentionsCard(hay: string, variants: string[][]): boolean {
  const h = ' ' + norm(hay) + ' ';
  const hj = h.replace(/ /g, '');
  return variants.some((t) => t.every((w) => h.includes(` ${w} `) || hj.includes(w)) );
}

export function srcsetUrls(v: string): string[] {
  const parts = v.split(',').map((p) => p.trim().split(/\s+/)).filter((p) => p[0]);
  // widest descriptor first
  return parts.sort((a, b) => (parseFloat(b[1] ?? '0') || 0) - (parseFloat(a[1] ?? '0') || 0)).map((p) => p[0]);
}

const CARD_ART = /card[\s_-]?art|cardart|product[\s_-]?card|card[\s_-]?face|card[\s_-]?image|card[\s_-]?hero/i;

function walkJsonLd(n: any, out: { url: string; strong: boolean }[], strong = false) {
  if (Array.isArray(n)) { n.forEach((x) => walkJsonLd(x, out, strong)); return; }
  if (!n || typeof n !== 'object') return;
  const t = ([] as string[]).concat(n['@type'] ?? []).join(' ');
  const s = strong || /Product|CreditCard|FinancialProduct|BankOrCreditUnion/i.test(t);
  const img = n.image ?? n.thumbnailUrl;
  for (const i of ([] as any[]).concat(img ?? [])) {
    if (typeof i === 'string') out.push({ url: i, strong: s });
    else if (i && typeof i === 'object' && typeof (i.url ?? i.contentUrl) === 'string') out.push({ url: i.url ?? i.contentUrl, strong: s });
  }
  for (const k of Object.keys(n)) if (k !== 'image') walkJsonLd(n[k], out, s);
}

export function extractCandidates(html: string, pageUrl: string, names: string[]): Candidate[] {
  const found = new Map<string, Candidate>();
  const add = (raw: string | undefined, strategy: Strategy, score: number) => {
    if (!raw) return;
    const url = resolveUrl(raw, pageUrl);
    if (!url || urlLooksBad(url)) return;
    const key = url.split('?')[0]; // same file with/without a query string is one candidate; keep the query (CDNs may need it)
    const prev = found.get(key);
    if (!prev) found.set(key, { url, strategy, score });
    else if (score > prev.score) found.set(key, { url: url.length >= prev.url.length ? url : prev.url, strategy, score });
    else if (url.length > prev.url.length) prev.url = url;
  };
  const variants = nameTokens(names);

  // 1. JSON-LD
  for (const m of html.matchAll(/<script[^>]+type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try { const out: { url: string; strong: boolean }[] = []; walkJsonLd(JSON.parse(m[1].trim()), out); for (const o of out) add(o.url, 'jsonld', o.strong ? 90 : 70); } catch { /* bad JSON-LD */ }
  }
  // 2. <img>/<source> (srcset, data-src, data-srcset, lazy variants)
  const hayOf = (a: Record<string, string>) => `${a.alt ?? ''} ${a.title ?? ''} ${a.class ?? ''} ${a.id ?? ''} ${a['aria-label'] ?? ''}`;
  const scan = (tag: string, inherited = '') => {
    const a = attrs(tag); const hay = `${hayOf(a)} ${inherited}`;
    const urls = [...srcsetUrls(a.srcset ?? a['data-srcset'] ?? ''), a['data-src'], a['data-lazy-src'], a['data-original'], a.src].filter(Boolean) as string[];
    for (const u of urls) {
      const full = `${hay} ${u}`;
      if (mentionsCard(full, variants)) add(u, 'img', 80);
      else if (CARD_ART.test(full)) add(u, 'img', 75);
    }
  };
  for (const pic of html.matchAll(/<picture\b[\s\S]*?<\/picture>/gi)) { // <source> inherits the <img> alt/class
    const img = /<img\b[^>]*>/i.exec(pic[0]); const inh = img ? hayOf(attrs(img[0])) : '';
    for (const m of pic[0].matchAll(/<(?:img|source)\b[^>]*>/gi)) scan(m[0], inh);
  }
  for (const m of html.matchAll(/<img\b[^>]*>/gi)) scan(m[0]);
  // 3. issuer CDN patterns anywhere in the markup (inline JSON state, CSS, data attributes)
  const flat = decode(html).replace(/\\\//g, '/').replace(/\\u002F/gi, '/');
  for (const { re } of CDN_PATTERNS) for (const m of flat.matchAll(re)) add(m[0], 'cdn', 65);
  // 4. og / twitter
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
    const a = attrs(m[0]); const k = (a.property ?? a.name ?? '').toLowerCase();
    if (k === 'og:image' || k === 'og:image:secure_url' || k === 'og:image:url') add(a.content, 'og', 60);
    else if (k === 'twitter:image' || k === 'twitter:image:src') add(a.content, 'twitter', 55);
  }
  return [...found.values()].sort((a, b) => b.score - a.score);
}
