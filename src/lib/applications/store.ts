// Own key, versioned, validated entry by entry. Never touches the card key ('perkpilot.v1').
import { AppsFileSchema, ApplicationSchema, FeeMonth, MAX_APPS, MAX_FEES, emptyApps, type AppsState } from './types';

export const APPS_KEY = 'perkpilot.applications.v1';
type KV = Pick<Storage, 'getItem' | 'setItem'>;
const browserStorage = (): KV | null => { try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; } };

/** Anything unreadable becomes empty; single bad entries are dropped, good ones kept. */
export function parseApps(raw: unknown): AppsState {
  const f = AppsFileSchema.safeParse(raw);
  if (!f.success) return emptyApps();
  const seen = new Set<string>();
  const apps = f.data.apps.slice(0, MAX_APPS).flatMap(a => {
    const p = ApplicationSchema.safeParse(a);
    if (!p.success || seen.has(p.data.id)) return [];
    seen.add(p.data.id); return [p.data];
  });
  const feeMonths: AppsState['feeMonths'] = {};
  for (const [id, v] of Object.entries(f.data.feeMonths).slice(0, MAX_FEES)) {
    const p = FeeMonth.safeParse(v);
    if (p.success && id.length > 0 && id.length <= 64) feeMonths[id] = p.data;
  }
  return { v: 1, apps, feeMonths };
}
export function readApps(storage: KV | null = browserStorage()): AppsState {
  try { const t = storage?.getItem(APPS_KEY); return t ? parseApps(JSON.parse(t)) : emptyApps(); } catch { return emptyApps(); }
}
/** Returns false when the browser would not save. */
export function writeApps(s: AppsState, storage: KV | null = browserStorage()): boolean {
  try { if (!storage) return false; storage.setItem(APPS_KEY, JSON.stringify(s)); return true; } catch { return false; }
}
