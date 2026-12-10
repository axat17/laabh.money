// Card due dates and balances the person types in. Money is whole cents. Lives only on this device ('perkpilot.due.v1').
import { z } from 'zod';

export const MAX_CENTS = 1_000_000_000; // $10,000,000
export const MAX_CARDS = 200;

const Day = z.number().int().min(1).max(31);
export const DueDetailsSchema = z.object({
  limitCents: z.number().int().positive().max(MAX_CENTS).optional(),
  balanceCents: z.number().int().min(0).max(MAX_CENTS).optional(),
  closingDay: Day.optional(),
  dueDay: Day.optional(),
});
export type DueDetails = z.infer<typeof DueDetailsSchema>;

export const DueFileSchema = z.object({ v: z.literal(1), cards: z.record(z.string(), z.unknown()) });
export interface DueState { v: 1; cards: Record<string, DueDetails> }
export const emptyDue = (): DueState => ({ v: 1, cards: {} });
