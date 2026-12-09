// Debt records the person types in. They live only on this device (never synced, never in secret links).
import { z } from 'zod';

export const DEBT_TYPES = ['card', 'car', 'home', 'student', 'personal', 'other'] as const;
export type DebtType = typeof DEBT_TYPES[number];
export const DEBT_TYPE_LABEL: Record<DebtType, string> = { card: 'Credit card', car: 'Car', home: 'Home', student: 'Student', personal: 'Personal', other: 'Other' };
export const MAX_DEBTS = 30;

export const DebtSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().trim().min(1).max(60),
  type: z.enum(DEBT_TYPES),
  balance: z.number().min(0).max(100_000_000),        // what they owe now, dollars
  aprPct: z.number().min(0).max(100),                  // yearly interest rate, percent
  minPayment: z.number().min(0).max(10_000_000),       // smallest monthly payment, dollars
  limit: z.number().positive().max(100_000_000).optional(),       // cards only
  dueDay: z.number().int().min(1).max(28).optional(),             // day of month (1 to 28 so every month has it)
  originalAmount: z.number().positive().max(100_000_000).optional(),
  termMonths: z.number().int().positive().max(1200).optional(),
  walletCardId: z.string().max(100).optional(),                    // picked from the wallet (for the name only)
  remind: z.boolean().optional(),                                  // "Remind me" before the due day
});
export type Debt = z.infer<typeof DebtSchema>;

export const newDebtId = () => 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
