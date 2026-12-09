/* Card-image pipeline core (network injected so it is unit-testable). */
import { extractCandidates, imageSize, ratioScore, shapeOk, urlLooksBad, type Candidate } from './extract';
import { isCommonsHost, isIssuerHost } from './hosts';

export const MAX_IMAGE_BYTES = 1_500_000;
export interface ImageEntry { url: string; w: number; h: number; source: string; checkedAt: string; license?: string; author?: string; attribution?: string }
export interface Net {
  /** HTML page text, or a failure reason. */
  page(url: string): Promise<{ ok: true; html: string; url: string } | { ok: false; reason: string }>;
  /** Image bytes (capped at MAX_IMAGE_BYTES), or a failure reason. */
  image(url: string): Promise<{ ok: true; bytes: Uint8Array; contentType: string } | { ok: false; reason: string }>;
}

export type Checked = { ok: true; w: number; h: number } | { ok: false; reason: string };

/** Real GET + content checks + dimensions read from the bytes + shape rule. */
export async function checkImage(net: Net, url: string, opts: { allowCommons?: boolean } = {}): Promise<Checked> {
  let host: string; try { const u = new URL(url); if (u.protocol !== 'https:') return { ok: false, reason: 'not https' }; host = u.hostname; } catch { return { ok: false, reason: 'bad url' }; }
  if (!isIssuerHost(host) && !(opts.allowCommons && isCommonsHost(host))) return { ok: false, reason: `host ${host} is not an issuer/network domain` };
  const bad = urlLooksBad(url); if (bad && !opts.allowCommons) return { ok: false, reason: bad };
  const r = await net.image(url);
  if (!r.ok) return { ok: false, reason: r.reason };
  if (!/^image\//i.test(r.contentType)) return { ok: false, reason: `content-type ${r.contentType || 'missing'}` };
  if (r.bytes.length > MAX_IMAGE_BYTES) return { ok: false, reason: 'over 1.5 MB' };
  const s = imageSize(r.bytes);
  if (!s) return { ok: false, reason: 'unreadable dimensions / unsupported type' };
  const why = shapeOk(s.w, s.h); if (why) return { ok: false, reason: why };
  return { ok: true, w: s.w, h: s.h };
}

export interface CardJob { id: string; names: string[]; pages: string[] }

/** Try pages in order; best valid candidate (highest strategy score, then closest to 1.586) wins. */
export async function discoverCard(net: Net, job: CardJob, today: string, maxTries = 6): Promise<{ entry?: ImageEntry; reasons: string[] }> {
  const reasons: string[] = [];
  if (!job.pages.length) return { reasons: ['no issuer page in sources'] };
  for (const pageUrl of job.pages) {
    const p = await net.page(pageUrl);
    if (!p.ok) { reasons.push(`${new URL(pageUrl).host}: ${p.reason}`); continue; }
    const cands: Candidate[] = extractCandidates(p.html, p.url, job.names).filter((c) => isIssuerHost(new URL(c.url).hostname));
    if (!cands.length) { reasons.push(`${new URL(pageUrl).host}: no candidate image markup`); continue; }
    const good: { c: Candidate; w: number; h: number }[] = [];
    for (const c of cands.slice(0, maxTries)) {
      const r = await checkImage(net, c.url);
      if (r.ok) { good.push({ c, w: r.w, h: r.h }); if (c.score >= 75) break; } else reasons.push(`${c.strategy} ${c.url.slice(0, 90)}: ${r.reason}`);
    }
    if (good.length) {
      good.sort((a, b) => b.c.score - a.c.score || ratioScore(b.w, b.h) - ratioScore(a.w, a.h));
      const b = good[0];
      return { entry: { url: b.c.url, w: b.w, h: b.h, source: pageUrl, checkedAt: today }, reasons };
    }
  }
  return { reasons };
}

export interface CommonsHit { fileUrl: string; pageUrl: string; w: number; h: number; license: string; author: string; attribution: string; title: string }
const strip = (s: string) => s.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const LICENSE_OK = /^(public domain|pd[- ]|cc0|cc[- ]by(?:[- ]sa)?[- ]\d)/i;

/** Parse Commons API (generator=search, prop=imageinfo) response; only explicit PD / CC0 / CC BY(-SA), with author recorded. */
export function parseCommons(json: any, nameVariants: string[][]): CommonsHit[] {
  const out: CommonsHit[] = [];
  for (const p of Object.values<any>(json?.query?.pages ?? {})) {
    const ii = p.imageinfo?.[0]; if (!ii || !/^image\/(png|jpeg|webp)$/.test(ii.mime ?? '')) continue;
    const md = ii.extmetadata ?? {};
    const license = strip(md.LicenseShortName?.value ?? ''); const author = strip(md.Artist?.value ?? '');
    if (!LICENSE_OK.test(license) || !author) continue;
    const title = String(p.title ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ');
    if (!nameVariants.some((t) => t.every((w) => title.includes(w)))) continue;
    if (shapeOk(ii.width, ii.height)) continue;
    out.push({ fileUrl: ii.url, pageUrl: ii.descriptionurl ?? ii.url, w: ii.width, h: ii.height, license, author, attribution: strip(md.Attribution?.value ?? '') || `${author}, ${license}, via Wikimedia Commons` , title: p.title });
  }
  return out;
}
