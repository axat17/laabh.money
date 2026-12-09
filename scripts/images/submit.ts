/* Send card-images.json entries as admin suggestions (kind:'card', path:['image']) via bot_submit. Skips without a token.
   Usage: npx tsx scripts/images/submit.ts [--file public/data/card-images.json] */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Proposal } from '../watch/score';
import { fetchRows, submit, supaEnv } from '../watch/supabase';

export function buildProposals(images: Record<string, any>, current: Record<string, any>): Proposal[] {
  return Object.entries(images).filter(([id, v]) => JSON.stringify(current[id] ?? null) !== JSON.stringify(v)).map(([id, v]) => ({
    kind: 'card' as const, itemId: id, path: ['image'], currentValue: current[id] ?? null,
    proposedValue: v, evidence: `Issuer-hosted card image found on ${v.source} (${v.w}x${v.h}, checked ${v.checkedAt}). Linked, not copied.`,
    sourceUrl: String(v.source).startsWith('https://') ? v.source : v.url, confidence: 'medium' as const,
  }));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const i = process.argv.indexOf('--file'); const file = resolve(i > 0 ? process.argv[i + 1] : 'public/data/card-images.json');
  const e = supaEnv(process.env);
  if (!e.url || !e.anonKey || !e.token) { console.log('Supabase URL/anon key/bot token not set: skipping suggestions.'); process.exit(0); }
  const images = JSON.parse(readFileSync(file, 'utf8'));
  const rows = await fetchRows(e, 'card'); const known = new Set(rows.map((r) => r.id));
  const current = Object.fromEntries(rows.filter((r) => r.data?.image).map((r) => [r.id, r.data.image]));
  const ps = buildProposals(Object.fromEntries(Object.entries(images).filter(([id]) => known.has(id))), current);
  console.log(`${ps.length} image suggestions`);
  if (ps.length) console.log(JSON.stringify(await submit(e, { source: 'card-images', count: ps.length }, ps)));
}
