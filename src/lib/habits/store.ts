// Weekly check-in storage: its own key, on this device only ('perkpilot.habits.v1'). Anything unreadable becomes empty.
import { z } from 'zod';
import { isValidYMD, type YMD } from '../dates';

export const HABITS_KEY = 'perkpilot.habits.v1';
export const MAX_WEEKS = 520;
/** `weeks`: the Monday of every week with a check-in, oldest first. `off`: the person hid the weekly check-in on Home. */
export interface HabitsState { v: 1; weeks: YMD[]; off: boolean }
export const emptyHabits = (): HabitsState => ({ v: 1, weeks: [], off: false });

const FileSchema = z.object({ v: z.literal(1), weeks: z.array(z.unknown()).catch([]), off: z.boolean().catch(false) });
type KV = Pick<Storage, 'getItem' | 'setItem'>;
const browserStorage = (): KV | null => { try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; } };

export function parseHabits(raw: unknown): HabitsState {
  const f = FileSchema.safeParse(raw);
  if (!f.success) return emptyHabits();
  return { v: 1, weeks: [...new Set(f.data.weeks.filter(isValidYMD))].sort().slice(-MAX_WEEKS), off: f.data.off };
}
export function readHabits(storage: KV | null = browserStorage()): HabitsState {
  try { const t = storage?.getItem(HABITS_KEY); return t ? parseHabits(JSON.parse(t)) : emptyHabits(); } catch { return emptyHabits(); }
}
/** Returns false when the browser would not save. */
export function writeHabits(s: HabitsState, storage: KV | null = browserStorage()): boolean {
  try { if (!storage) return false; storage.setItem(HABITS_KEY, JSON.stringify(s)); return true; } catch { return false; }
}
