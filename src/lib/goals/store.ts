// Goals storage: its own key, validated item by item. Never touches the wallet key ('perkpilot.v1').
import { isValidYMD } from '../dates';
import { GoalSchema, GoalsFileSchema, MAX_GOALS, emptyGoals, type GoalsState } from './types';

export const GOALS_KEY = 'perkpilot.goals.v1';
type KV = Pick<Storage, 'getItem' | 'setItem'>;
const browserStorage = (): KV | null => { try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; } };

/** Anything unreadable becomes empty; single bad goals are dropped, good ones kept. */
export function parseGoals(raw: unknown): GoalsState {
  const f = GoalsFileSchema.safeParse(raw);
  if (!f.success) return emptyGoals();
  const seen = new Set<string>();
  const goals = f.data.goals.flatMap(g => {
    const p = GoalSchema.safeParse(g);
    if (!p.success || seen.has(p.data.id) || !isValidYMD(p.data.createdAt) || (p.data.targetDate && !isValidYMD(p.data.targetDate))) return [];
    seen.add(p.data.id); return [p.data];
  }).slice(0, MAX_GOALS);
  return { v: 1, goals };
}
export function readGoals(storage: KV | null = browserStorage()): GoalsState {
  try { const t = storage?.getItem(GOALS_KEY); return t ? parseGoals(JSON.parse(t)) : emptyGoals(); } catch { return emptyGoals(); }
}
/** Returns false when the browser would not save. */
export function writeGoals(s: GoalsState, storage: KV | null = browserStorage()): boolean {
  try { if (!storage) return false; storage.setItem(GOALS_KEY, JSON.stringify(s)); return true; } catch { return false; }
}
