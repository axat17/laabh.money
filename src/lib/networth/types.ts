// Net worth snapshot the person types in. Money is whole cents. Lives only on this device ('perkpilot.networth.v1').
import { z } from 'zod';

export const MAX_CENTS = 1_000_000_000_000; // $10,000,000,000 cap per line is plenty; keeps sums safe
export const MAX_LINE_CENTS = 1_000_000_000; // $10,000,000 per line
export const MAX_LINES = 30;
export const MAX_SNAPSHOTS = 240;

export const LineSchema = z.object({ id: z.string().min(1).max(64), name: z.string().trim().min(1).max(40), cents: z.number().int().min(0).max(MAX_LINE_CENTS) });
export type Line = z.infer<typeof LineSchema>;
export const SnapshotSchema = z.object({
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  ownCents: z.number().int().min(0).max(MAX_CENTS),
  oweCents: z.number().int().min(0).max(MAX_CENTS),
});
export type Snapshot = z.infer<typeof SnapshotSchema>;
export const NetWorthFileSchema = z.object({ v: z.literal(1), own: z.array(z.unknown()), owe: z.array(z.unknown()), snapshots: z.array(z.unknown()) });
export interface NetWorthState { v: 1; own: Line[]; owe: Line[]; snapshots: Snapshot[] }
export const emptyNetWorth = (): NetWorthState => ({ v: 1, own: [], owe: [], snapshots: [] });
export const OWN_EXAMPLES = ['Cash', 'Savings', 'Retirement', 'Car'];
export const newLineId = () => 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
