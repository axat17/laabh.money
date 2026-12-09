// Admin data layer (#/admin). Every call goes through Supabase with the signed-in admin's session; Postgres re-checks
// is_admin() (2FA + admins table) in RLS and in each RPC, so nothing here is trusted on its own. RPC names match
// supabase/migrations/*.sql exactly. The client is injectable for tests.
import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { Card, Currency, Merchant } from '../schema';
import { isAllowedImage } from '../imageHosts';
import { getSupabase } from '../auth/client';

export type Kind = 'card' | 'currency' | 'merchant' | 'source';
export type ItemStatus = 'draft' | 'published' | 'archived';
export const KINDS: { kind: Kind; label: string }[] = [
  { kind: 'card', label: 'Cards' }, { kind: 'currency', label: 'Currencies' }, { kind: 'merchant', label: 'Stores' }, { kind: 'source', label: 'Sources' },
];
export interface AdminStatus {
  deployHookSet: boolean; githubPublishSet: boolean; githubRepo: string | null; lastPublishAt: string | null;
  openProposals: number; newFeedback: number; drafts: number; lastRunAt: string | null;
}
export interface CatalogItem { kind: Kind; id: string; data: Record<string, unknown>; status: ItemStatus; version: number; updated_at: string }
export interface HistoryRow { id: number; kind: Kind; item_id: string; action: 'insert' | 'update' | 'delete'; before: Record<string, unknown> | null; after: Record<string, unknown> | null; status_before: string | null; status_after: string | null; changed_at: string }
export interface Proposal { id: number; kind: Kind; item_id: string; path: string[]; current_value: unknown; proposed_value: unknown; evidence: string | null; source_url: string | null; confidence: 'low' | 'medium' | 'high'; status: string; created_at: string }
export interface FeedbackRow { id: number; kind: string; message: string; context: string | null; created_at: string; status: 'new' | 'done' | 'spam' }
export interface BotToken { id: string; label: string; created_at: string }
export type Res<T> = { ok: true; data: T } | { ok: false; error: string };

export const ID_RE = /^[a-z0-9][a-z0-9-]{0,79}$/;
export const SourceData = z.object({ urls: z.array(z.string().url()).min(1), aliases: z.array(z.string()).optional(), extractors: z.record(z.string(), z.unknown()).optional() }).passthrough();
const SCHEMA: Record<Kind, z.ZodTypeAny> = { card: Card, currency: Currency, merchant: Merchant, source: SourceData };
/** Merchant ids are slugs of the store name ('+' becomes '-plus'), like the seed migration. */
export const slugId = (s: string) => s.toLowerCase().replace(/\+/g, '-plus').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);

/** Same zod contract as the public site; returns the cleaned data or the first problems in plain words. */
export function validateItem(kind: Kind, id: string, data: unknown): Res<Record<string, unknown>> {
  if (!ID_RE.test(id)) return { ok: false, error: 'The id must be lowercase letters, numbers and dashes (like “amex-gold”).' };
  const r = SCHEMA[kind].safeParse(data);
  if (!r.success) return { ok: false, error: r.error.issues.slice(0, 4).map(i => `${i.path.join('.') || 'data'}: ${i.message}`).join(' · ') };
  const out = r.data as Record<string, unknown>;
  if ((kind === 'card' || kind === 'currency') && out.id !== id) return { ok: false, error: `The “id” inside the data (${String(out.id)}) must match the id (${id}).` };
  if (kind === 'merchant' && slugId(String(out.name)) !== id) return { ok: false, error: `A store’s id must be made from its name: ${slugId(String(out.name))}.` };
  if (kind === 'card' && out.image && !isAllowedImage(out.image as { url: string })) return { ok: false, error: 'The picture must be an https link on the card issuer’s own website. Use “Remove picture” to clear it.' };
  return { ok: true, data: out };
}

/** Sets (or, with null, removes) a card's picture in its data. Size is a guess until the preview loads and reports the real one. */
export function withImage(data: Record<string, unknown>, url: string | null, today: string, size?: { w: number; h: number }): Record<string, unknown> {
  const { image: old, ...rest } = data as { image?: { url?: string; w?: number; h?: number } } & Record<string, unknown>;
  if (!url) return rest;
  const keep = old?.url === url;
  return { ...rest, image: { url, w: size?.w ?? (keep ? old?.w : undefined) ?? 480, h: size?.h ?? (keep ? old?.h : undefined) ?? 304, source: 'manual-override', checkedAt: today } };
}

/** Top-level fields that differ between two versions (for the history view). */
export function diffKeys(a: Record<string, unknown> | null, b: Record<string, unknown> | null): string[] {
  const keys = new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})]);
  return [...keys].filter(k => JSON.stringify(a?.[k]) !== JSON.stringify(b?.[k])).sort();
}

export function isStale(item: Pick<CatalogItem, 'kind' | 'data'>, today: string, days = 90): boolean {
  if (item.kind !== 'card') return false;
  const lv = String(item.data.lastVerified ?? '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(lv)) return true;
  return (Date.parse(today) - Date.parse(lv)) / 864e5 > days;
}

const plain = (e: { message?: string; code?: string } | null | undefined): string => {
  if (!e) return 'Something went wrong.';
  if (e.code === '42501') return 'Only admins with two-step sign-in can do this.';
  if (e.code === 'P0002') return 'That item is no longer there (maybe someone else changed it).';
  return e.message || 'Something went wrong.';
};
type Client = Pick<SupabaseClient, 'from' | 'rpc'>;

export function adminApi(client: Client) {
  const rpc = async <T>(fn: string, args?: Record<string, unknown>): Promise<Res<T>> => {
    const { data, error } = await client.rpc(fn, args);
    return error ? { ok: false, error: plain(error) } : { ok: true, data: data as T };
  };
  const q = async <T>(p: PromiseLike<{ data: unknown; error: { message?: string; code?: string } | null }>): Promise<Res<T>> => {
    const { data, error } = await p;
    return error ? { ok: false, error: plain(error) } : { ok: true, data: data as T };
  };
  return {
    status: () => rpc<AdminStatus>('admin_status'),
    publish: () => rpc<{ request: number }>('admin_publish'),
    setDeployHook: (url: string) => rpc<void>('admin_set_deploy_hook', { p_url: url }),
    setGithubPublish: (repo: string, token: string) => rpc<void>('admin_set_github_publish', { p_repo: repo, p_token: token }),
    listBotTokens: () => rpc<BotToken[]>('admin_list_bot_tokens'),
    createBotToken: (label: string) => rpc<string>('admin_create_bot_token', { p_label: label }),
    revokeBotToken: (id: string) => rpc<void>('admin_revoke_bot_token', { p_id: id }),
    decideProposal: (id: number, accept: boolean, value?: unknown, note?: string) =>
      rpc<void>('admin_decide_proposal', { p_id: id, p_accept: accept, p_value: value === undefined ? null : value, p_note: note ?? null }),
    listProposals: () => q<Proposal[]>(client.from('proposals').select('*').eq('status', 'open').order('created_at', { ascending: false }).limit(300)),
    listItems: (kind: Kind) => q<CatalogItem[]>(client.from('catalog_items').select('kind,id,data,status,version,updated_at').eq('kind', kind).order('id').range(0, 4999)),
    saveItem: async (kind: Kind, id: string, data: unknown, status: ItemStatus): Promise<Res<null>> => {
      const v = validateItem(kind, id, data);
      if (!v.ok) return v;
      return q<null>(client.from('catalog_items').upsert({ kind, id, data: v.data, status }, { onConflict: 'kind,id' }));
    },
    setItemStatus: (kind: Kind, id: string, status: ItemStatus) => q<null>(client.from('catalog_items').update({ status }).eq('kind', kind).eq('id', id)),
    deleteItem: (kind: Kind, id: string) => q<null>(client.from('catalog_items').delete().eq('kind', kind).eq('id', id)),
    history: (kind: Kind, id: string) => q<HistoryRow[]>(client.from('catalog_history').select('*').eq('kind', kind).eq('item_id', id).order('changed_at', { ascending: false }).limit(50)),
    listFeedback: () => q<FeedbackRow[]>(client.from('feedback').select('id,kind,message,context,created_at,status').order('created_at', { ascending: false }).limit(300)),
    setFeedbackStatus: (id: number, status: FeedbackRow['status']) => q<null>(client.from('feedback').update({ status }).eq('id', id)),
    deleteFeedback: (id: number) => q<null>(client.from('feedback').delete().eq('id', id)),
    /** One-time: copy the bundled catalog into catalog_items as published rows. Existing rows are kept (on conflict do nothing). */
    importStartingData: async (rows: { kind: Kind; id: string; data: Record<string, unknown> }[]): Promise<Res<number>> => {
      let n = 0;
      for (let i = 0; i < rows.length; i += 500) {
        const chunk = rows.slice(i, i + 500).map(r => ({ ...r, status: 'published' as const }));
        const r = await q<null>(client.from('catalog_items').upsert(chunk, { onConflict: 'kind,id', ignoreDuplicates: true }));
        if (!r.ok) return r;
        n += chunk.length;
      }
      return { ok: true, data: n };
    },
  };
}
export type AdminApi = ReturnType<typeof adminApi>;

export async function getAdminApi(): Promise<AdminApi | null> {
  const sb = await getSupabase();
  return sb ? adminApi(sb) : null;
}

/** Rows for "Import starting data", built from the same files the site ships. */
export function startingRows(input: { cards: { id: string }[]; currencies: { id: string }[]; merchants: { name: string }[]; sources: Record<string, Record<string, unknown>> }) {
  return [
    ...input.cards.map(c => ({ kind: 'card' as const, id: c.id, data: c as unknown as Record<string, unknown> })),
    ...input.currencies.map(c => ({ kind: 'currency' as const, id: c.id, data: c as unknown as Record<string, unknown> })),
    ...[...new Map(input.merchants.map(m => [slugId(m.name), m])).entries()].filter(([id]) => ID_RE.test(id)).map(([id, m]) => ({ kind: 'merchant' as const, id, data: m as unknown as Record<string, unknown> })),
    ...Object.entries(input.sources).filter(([id]) => ID_RE.test(id)).map(([id, s]) => ({ kind: 'source' as const, id, data: s })),
  ];
}
