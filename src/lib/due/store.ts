// Own key, versioned, validated card by card. Never touches the wallet key ('perkpilot.v1').
import { DueDetailsSchema, DueFileSchema, MAX_CARDS, emptyDue, type DueState } from './types';

export const DUE_KEY = 'perkpilot.due.v1';
type KV = Pick<Storage, 'getItem' | 'setItem'>;
const browserStorage = (): KV | null => { try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; } };

/** Anything unreadable becomes empty; single bad entries are dropped, good ones kept. */
export function parseDue(raw: unknown): DueState {
  const f = DueFileSchema.safeParse(raw);
  if (!f.success) return emptyDue();
  const cards: DueState['cards'] = {};
  for (const [id, v] of Object.entries(f.data.cards).slice(0, MAX_CARDS)) {
    const p = DueDetailsSchema.safeParse(v);
    if (p.success && id.length > 0 && id.length <= 64) cards[id] = p.data;
  }
  return { v: 1, cards };
}
export function readDue(storage: KV | null = browserStorage()): DueState {
  try { const t = storage?.getItem(DUE_KEY); return t ? parseDue(JSON.parse(t)) : emptyDue(); } catch { return emptyDue(); }
}
/** Returns false when the browser would not save. */
export function writeDue(s: DueState, storage: KV | null = browserStorage()): boolean {
  try { if (!storage) return false; storage.setItem(DUE_KEY, JSON.stringify(s)); return true; } catch { return false; }
}
