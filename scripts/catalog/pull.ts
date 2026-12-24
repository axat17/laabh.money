// Build step: read the PUBLISHED catalog (cards, currencies, stores) from Supabase with the public anon key and write
// public/data/*.json. Visitors never query the database; this runs only at build time (docs/ADMIN.md).
// Fail-soft: with no Supabase env, on any network/validation problem, or an empty result, the committed JSON is kept as is.
// Usage: tsx scripts/catalog/pull.ts   (needs VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY; CATALOG_PULL=0 turns it off)
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { validateAll } from '../validate-data';

export type Kind = 'card' | 'currency' | 'merchant';
export interface Row { kind: string; id: string; data: Record<string, unknown> }
export const FILES: Record<Kind, string> = { card: 'cards.json', currency: 'currencies.json', merchant: 'merchants.json' };
const PAGE = 1000;
/** The project address with or without a trailing path (".../rest/v1/"): keep only the origin. */
const origin = (raw: string) => { try { return new URL(raw.trim()).origin; } catch { return raw.trim().replace(/\/+$/, ''); } };
/** Published card vs the committed one: the card that was checked more recently wins, so an old database copy never undoes
 *  a newer correction. Brand-only markers (earn.brand) missing from an older row are carried over from the committed card. */
export function newerCard(committed: Record<string, any>, row: Record<string, any>): Record<string, any> {
  if (String(committed.lastVerified ?? '') > String(row.lastVerified ?? '')) return committed;
  if (!Array.isArray(row.earn) || !Array.isArray(committed.earn)) return row;
  let touched = false;
  const earn = row.earn.map((e: any) => {
    const same = e.brand ? undefined : committed.earn.find((c: any) => c.brand && c.category === e.category && c.note === e.note);
    if (!same) return e;
    touched = true; return { ...e, brand: same.brand };
  });
  return touched ? { ...row, earn } : row;
}

/** Merchant ids in the catalog are slugs of the store name ('+' becomes '-plus'), as in the seed migration. */
export const slug = (s: string) => s.toLowerCase().replace(/\+/g, '-plus').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
const keyOf = (kind: Kind, item: Record<string, unknown>) => (kind === 'merchant' ? slug(String(item.name ?? '')) : String(item.id ?? ''));

/**
 * New file contents for one kind: published rows replace committed items with the same id, keep the committed order,
 * new items go at the end (sorted by id), and items missing from the database are dropped (archived/deleted by an admin).
 * Returns null when there is nothing usable (then the committed file stays).
 */
export function mergeKind(kind: Kind, committed: Record<string, unknown>[], rows: Row[]): Record<string, unknown>[] | null {
  const mine = rows.filter(r => r.kind === kind && r.data && typeof r.data === 'object');
  if (!mine.length) return null;
  const byId = new Map(mine.map(r => [r.id, kind === 'card' || kind === 'currency' ? { ...r.data, id: r.id } : r.data]));
  const out: Record<string, unknown>[] = [];
  for (const item of committed) { const k = keyOf(kind, item); const next = byId.get(k); if (next) { out.push(kind === 'card' ? newerCard(item, next) : next); byId.delete(k); } }
  for (const id of [...byId.keys()].sort()) out.push(byId.get(id)!);
  return out;
}

async function fetchPublished(url: string, key: string, fetchImpl: typeof fetch = fetch): Promise<Row[]> {
  const rows: Row[] = [];
  for (let from = 0; ; from += PAGE) {
    const res = await fetchImpl(`${origin(url)}/rest/v1/catalog_items?select=kind,id,data&status=eq.published&kind=in.(card,currency,merchant)&order=kind,id`, {
      headers: { apikey: key, Authorization: `Bearer ${key}`, Range: `${from}-${from + PAGE - 1}`, 'Range-Unit': 'items' },
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok && res.status !== 206) throw new Error(`HTTP ${res.status}`);
    const page = (await res.json()) as Row[];
    rows.push(...page);
    if (page.length < PAGE) return rows;
  }
}

export async function pull(opts: { dir: string; url?: string; key?: string; fetchImpl?: typeof fetch; log?: (m: string) => void }): Promise<'pulled' | 'unchanged' | 'skipped' | 'fallback'> {
  const log = opts.log ?? (m => console.log(`catalog: ${m}`));
  if (!opts.url || !opts.key) { log('no Supabase env, using the committed JSON'); return 'skipped'; }
  let rows: Row[];
  try { rows = await fetchPublished(opts.url, opts.key, opts.fetchImpl); } catch (e) { log(`could not read the published catalog (${(e as Error).message}); using the committed JSON`); return 'fallback'; }
  if (!rows.length) { log('published catalog is empty; using the committed JSON'); return 'fallback'; }
  const tmp = mkdtempSync(join(tmpdir(), 'pp-catalog-'));
  try {
    cpSync(opts.dir, tmp, { recursive: true });
    let changed = false;
    for (const kind of Object.keys(FILES) as Kind[]) {
      const file = join(tmp, FILES[kind]);
      const committed = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>[];
      const next = mergeKind(kind, committed, rows);
      if (!next) { log(`no published ${kind} rows; keeping ${FILES[kind]}`); continue; }
      const text = JSON.stringify(next, null, 1) + '\n';
      if (text !== readFileSync(file, 'utf8')) { writeFileSync(file, text); changed = true; }
    }
    const metaFile = join(tmp, 'meta.json');
    const meta = JSON.parse(readFileSync(metaFile, 'utf8'));
    meta.cardCount = (JSON.parse(readFileSync(join(tmp, 'cards.json'), 'utf8')) as unknown[]).length;
    if (changed) writeFileSync(metaFile, JSON.stringify({ ...meta, generatedAt: new Date().toISOString() }, null, 1) + '\n');
    const { errors } = validateAll(tmp);
    if (errors.length) { log(`published catalog failed validation (${errors.slice(0, 3).join('; ')}); using the committed JSON`); return 'fallback'; }
    if (!changed) { log('published catalog matches the committed JSON'); return 'unchanged'; }
    for (const f of [...Object.values(FILES), 'meta.json']) writeFileSync(join(opts.dir, f), readFileSync(join(tmp, f)));
    log(`wrote ${rows.length} published items to ${opts.dir}`);
    return 'pulled';
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const dir = resolve(fileURLToPath(new URL('../../public/data', import.meta.url)));
  const off = process.env.CATALOG_PULL === '0';
  pull({ dir, url: off ? undefined : process.env.VITE_SUPABASE_URL, key: off ? undefined : process.env.VITE_SUPABASE_ANON_KEY })
    .catch(e => console.log(`catalog: unexpected problem (${(e as Error).message}); using the committed JSON`))
    .finally(() => process.exit(0)); // never fails the build
}
