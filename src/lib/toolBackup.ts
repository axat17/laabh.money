// The money tools (budget, due dates, goals, net worth, card applications, weekly check-ins) each save under their own key on this device.
// This puts them in the backup file, only when the person ticks the box, and reads them back through each tool's own checks.
import { parseApps, readApps, writeApps } from './applications/store';
import { parseBudget, readBudget, writeBudget } from './budget/store';
import { parseDue, readDue, writeDue } from './due/store';
import { parseGoals, readGoals, writeGoals } from './goals/store';
import { parseHabits, readHabits, writeHabits } from './habits/store';
import { parseNetWorth, readNetWorth, writeNetWorth } from './networth/store';

type KV = Pick<Storage, 'getItem' | 'setItem'>;
interface Tool<T> { label: string; read: (s?: KV | null) => T; write: (v: T, s?: KV | null) => boolean; parse: (raw: unknown) => T; empty: (v: T) => boolean }
const tool = <T,>(t: Tool<T>) => t as unknown as Tool<unknown>;
export const TOOLS: Record<string, Tool<unknown>> = {
  budget: tool({ label: 'budget', read: readBudget, write: writeBudget, parse: parseBudget, empty: v => !v.categories.length && !v.entries.length }),
  due: tool({ label: 'due dates', read: readDue, write: writeDue, parse: parseDue, empty: v => !Object.keys(v.cards).length }),
  goals: tool({ label: 'savings goals', read: readGoals, write: writeGoals, parse: parseGoals, empty: v => !v.goals.length }),
  networth: tool({ label: 'net worth', read: readNetWorth, write: writeNetWorth, parse: parseNetWorth, empty: v => !v.own.length && !v.owe.length && !v.snapshots.length }),
  habits: tool({ label: 'weekly check-ins', read: readHabits, write: writeHabits, parse: parseHabits, empty: v => !v.weeks.length && !v.off }),
  applications: tool({ label: 'card applications', read: readApps, write: writeApps, parse: parseApps, empty: v => !v.apps.length && !Object.keys(v.feeMonths).length }),
};
export type ToolData = Record<string, unknown>;

/** Everything the person has typed into the tools (tools with nothing in them are left out). */
export function readTools(storage?: KV | null): ToolData {
  return Object.fromEntries(Object.entries(TOOLS).map(([k, t]) => [k, t.read(storage)] as const).filter(([k, v]) => !TOOLS[k].empty(v)));
}
export const toolLabels = (d: ToolData): string[] => Object.keys(d).filter(k => TOOLS[k]).map(k => TOOLS[k].label);

/** Adds `tools` to a backup file's text. */
export function withTools(json: string, tools: ToolData): string {
  return Object.keys(tools).length ? JSON.stringify({ ...JSON.parse(json), tools }, null, 2) : json;
}
/** The tool data inside a backup file: checked item by item, unknown or empty parts skipped. */
export function toolsIn(text: string): ToolData {
  let raw: unknown;
  try { raw = (JSON.parse(text) as { tools?: unknown } | null)?.tools; } catch { return {}; }
  if (!raw || typeof raw !== 'object') return {};
  return Object.fromEntries(Object.entries(raw).filter(([k]) => Object.hasOwn(TOOLS, k)).map(([k, v]) => [k, TOOLS[k].parse(v)] as const).filter(([k, v]) => !TOOLS[k].empty(v)));
}
/** Saves tool data (replacing only the tools that are in it). Returns what was there before, for Undo. */
export function restoreTools(data: ToolData, storage?: KV | null): { before: ToolData; ok: boolean } {
  const keys = Object.keys(data).filter(k => Object.hasOwn(TOOLS, k));
  const before = Object.fromEntries(keys.map(k => [k, TOOLS[k].read(storage)]));
  return { before, ok: keys.map(k => TOOLS[k].write(data[k], storage)).every(Boolean) };
}
