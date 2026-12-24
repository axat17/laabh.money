/* Supabase I/O for the watch: read the published catalog (anon key, RLS: published rows only) and submit
   suggestions through the bot_submit RPC (token = GitHub secret PERKPILOT_BOT_TOKEN). */
import { Card } from '../../src/lib/schema';
import type { Proposal } from './score';

export interface SupaEnv { url?: string; anonKey?: string; token?: string }
export function supaEnv(env: NodeJS.ProcessEnv): SupaEnv {
  const raw = (env.SUPABASE_URL || env.VITE_SUPABASE_URL || '').trim();
  let url = raw; try { url = new URL(raw).origin; } catch { /* not a URL: rejected below */ } // drops a pasted "/rest/v1/"
  const anonKey = (env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY || '').trim();
  const token = (env.PERKPILOT_BOT_TOKEN || '').trim();
  return { url: /^https:\/\//.test(url) ? url : undefined, anonKey: anonKey || undefined, token: token || undefined };
}

const headers = (key: string) => ({ apikey: key, Authorization: `Bearer ${key}` });

/** All published rows of one kind, paginated with Range headers (PostgREST caps pages at 1000). */
export async function fetchRows(e: SupaEnv, kind: 'card' | 'source', f: typeof fetch = fetch, page = 1000): Promise<{ id: string; data: any }[]> {
  if (!e.url || !e.anonKey) throw new Error('Supabase URL/anon key not set');
  const out: { id: string; data: any }[] = [];
  for (let from = 0; ; from += page) {
    const r = await f(`${e.url}/rest/v1/catalog_items?kind=eq.${kind}&status=eq.published&select=id,data&order=id.asc`, {
      headers: { ...headers(e.anonKey), 'Range-Unit': 'items', Range: `${from}-${from + page - 1}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(30_000),
    });
    if (!r.ok && r.status !== 206) throw new Error(`catalog_items ${kind}: HTTP ${r.status}`);
    const rows = (await r.json()) as { id: string; data: any }[];
    out.push(...rows);
    if (rows.length < page) break;
  }
  return out;
}

/** Cards from Supabase; rows that fail the schema are skipped (and named). */
export async function fetchCards(e: SupaEnv, f: typeof fetch = fetch): Promise<{ cards: Card[]; invalid: string[] }> {
  const cards: Card[] = []; const invalid: string[] = [];
  for (const r of await fetchRows(e, 'card', f)) {
    const p = Card.safeParse({ ...r.data, id: r.id });
    if (p.success) cards.push(p.data); else invalid.push(r.id);
  }
  return { cards, invalid };
}

export async function submit(e: SupaEnv, summary: unknown, proposals: Proposal[], f: typeof fetch = fetch): Promise<{ run: number; added: number }[]> {
  if (!e.url || !e.anonKey || !e.token) throw new Error('missing Supabase URL, anon key or bot token');
  const results: { run: number; added: number }[] = [];
  const chunks: Proposal[][] = [];
  for (let i = 0; i < proposals.length; i += 500) chunks.push(proposals.slice(i, i + 500));
  if (!chunks.length) chunks.push([]);
  for (let i = 0; i < chunks.length; i++) {
    const body = { p_token: e.token, p_summary: chunks.length > 1 ? { ...(summary as object), part: `${i + 1}/${chunks.length}` } : summary, p_proposals: chunks[i] };
    let last = '';
    for (let a = 0; a < 3; a++) {
      const r = await f(`${e.url}/rest/v1/rpc/bot_submit`, { method: 'POST', headers: { ...headers(e.anonKey), 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(60_000) });
      if (r.ok) { results.push(await r.json()); last = ''; break; }
      last = `bot_submit: HTTP ${r.status} ${(await r.text()).slice(0, 300)}`;
      if (r.status < 500) break; // auth/shape errors will not fix themselves
      await new Promise((res) => setTimeout(res, 2000 * 2 ** a));
    }
    if (last) throw new Error(last);
  }
  return results;
}
