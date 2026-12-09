// SyncRemote backed by the Supabase `wallets` table (see supabase/schema.sql). RLS limits every query to the caller's row.
import { getSupabase } from '../auth/client';
import type { RemoteRow, SyncRemote } from './engine';

const fail = (e: { message: string } | null | undefined): never => { throw new Error(e?.message || 'Sync failed'); };

export const supabaseRemote: SyncRemote = {
  async fetch(userId) {
    const sb = await getSupabase();
    if (!sb) throw new Error('Sign-in is not set up.');
    const { data, error } = await sb.from('wallets').select('data, updated_at').eq('user_id', userId).maybeSingle();
    if (error) fail(error);
    return data ? ({ data: data.data, updatedAt: String(data.updated_at) } satisfies RemoteRow) : null;
  },
  async push(userId, payload) {
    const sb = await getSupabase();
    if (!sb) throw new Error('Sign-in is not set up.');
    const { data, error } = await sb.from('wallets').upsert({ user_id: userId, data: payload }, { onConflict: 'user_id' }).select('updated_at').single();
    if (error) fail(error);
    return String(data!.updated_at);
  },
};
