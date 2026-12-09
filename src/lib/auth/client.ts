// Lazily created Supabase client. The supabase-js chunk is only downloaded when it is actually needed
// (sign-in/sign-up, an email link, or a stored session) — never when auth is disabled.
import type { SupabaseClient } from '@supabase/supabase-js';
import { AUTH_STORAGE_KEY, SUPABASE_ANON_KEY, SUPABASE_URL, authEnabled } from './config';

let pending: Promise<SupabaseClient | null> | null = null;

export function getSupabase(): Promise<SupabaseClient | null> {
  if (!authEnabled) return Promise.resolve(null);
  return (pending ??= import('@supabase/supabase-js').then(({ createClient }) => createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      flowType: 'implicit', // email links must work in any browser/device (PKCE codes only work where they were requested)
      detectSessionInUrl: false, // we parse ?code= / #access_token= ourselves (HashRouter + GitHub Pages subpath)
      persistSession: true,
      autoRefreshToken: true,
      storageKey: AUTH_STORAGE_KEY,
    },
  })).catch(e => { pending = null; throw e; }));
}

/** True when a Supabase session was saved on this device (so we should load the client at start-up). */
export function hasStoredSession(storage: Pick<Storage, 'getItem'> | null = safeLocalStorage()): boolean {
  try { return !!storage?.getItem(AUTH_STORAGE_KEY); } catch { return false; }
}
function safeLocalStorage(): Storage | null { try { return window.localStorage; } catch { return null; } }
