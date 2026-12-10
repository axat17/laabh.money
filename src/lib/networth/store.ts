// Net worth storage: its own key, validated item by item. Never touches the wallet key ('perkpilot.v1').
import { LineSchema, MAX_LINES, MAX_SNAPSHOTS, NetWorthFileSchema, SnapshotSchema, emptyNetWorth, type Line, type NetWorthState } from './types';
import { saveSnapshot } from './calc';

export const NETWORTH_KEY = 'perkpilot.networth.v1';
type KV = Pick<Storage, 'getItem' | 'setItem'>;
const browserStorage = (): KV | null => { try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; } };

function lines(raw: unknown[]): Line[] {
  const seen = new Set<string>();
  return raw.flatMap(l => { const p = LineSchema.safeParse(l); if (!p.success || seen.has(p.data.id)) return []; seen.add(p.data.id); return [p.data]; }).slice(0, MAX_LINES);
}
/** Anything unreadable becomes empty; single bad items are dropped, good ones kept. */
export function parseNetWorth(raw: unknown): NetWorthState {
  const f = NetWorthFileSchema.safeParse(raw);
  if (!f.success) return emptyNetWorth();
  const snaps = f.data.snapshots.flatMap(s => { const p = SnapshotSchema.safeParse(s); return p.success ? [p.data] : []; });
  return { v: 1, own: lines(f.data.own), owe: lines(f.data.owe), snapshots: snaps.reduce(saveSnapshot, [] as typeof snaps).slice(-MAX_SNAPSHOTS) };
}
export function readNetWorth(storage: KV | null = browserStorage()): NetWorthState {
  try { const t = storage?.getItem(NETWORTH_KEY); return t ? parseNetWorth(JSON.parse(t)) : emptyNetWorth(); } catch { return emptyNetWorth(); }
}
/** Returns false when the browser would not save. */
export function writeNetWorth(s: NetWorthState, storage: KV | null = browserStorage()): boolean {
  try { if (!storage) return false; storage.setItem(NETWORTH_KEY, JSON.stringify(s)); return true; } catch { return false; }
}
