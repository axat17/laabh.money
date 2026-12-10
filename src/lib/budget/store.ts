// Budget storage: its own key, versioned, validated item by item. Never touches the wallet key ('perkpilot.v1').
import { BudgetCategorySchema, BudgetFileSchema, EntrySchema, MAX_CATEGORIES, MAX_ENTRIES, emptyBudget, type BudgetState } from './types';
import { isValidYMD } from '../dates';

export const BUDGET_KEY = 'perkpilot.budget.v1';
type KV = Pick<Storage, 'getItem' | 'setItem'>;
const browserStorage = (): KV | null => { try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; } };

/** Anything unreadable becomes an empty budget; single bad items are dropped, good ones kept. */
export function parseBudget(raw: unknown): BudgetState {
  const f = BudgetFileSchema.safeParse(raw);
  if (!f.success) return emptyBudget();
  const seen = new Set<string>();
  const categories = f.data.categories.flatMap(c => { const p = BudgetCategorySchema.safeParse(c); if (!p.success || seen.has(p.data.id)) return []; seen.add(p.data.id); return [p.data]; }).slice(0, MAX_CATEGORIES);
  const ids = new Set(categories.map(c => c.id));
  const seenE = new Set<string>();
  const entries = f.data.entries.flatMap(e => { const p = EntrySchema.safeParse(e); if (!p.success || !isValidYMD(p.data.date) || !ids.has(p.data.categoryId) || seenE.has(p.data.id)) return []; seenE.add(p.data.id); return [p.data]; }).slice(0, MAX_ENTRIES);
  return { v: 1, categories, entries };
}
export function readBudget(storage: KV | null = browserStorage()): BudgetState {
  try { const t = storage?.getItem(BUDGET_KEY); return t ? parseBudget(JSON.parse(t)) : emptyBudget(); } catch { return emptyBudget(); }
}
/** Returns false when the browser would not save (private mode, full). */
export function writeBudget(s: BudgetState, storage: KV | null = browserStorage()): boolean {
  try { if (!storage) return false; storage.setItem(BUDGET_KEY, JSON.stringify(s)); return true; } catch { return false; }
}
