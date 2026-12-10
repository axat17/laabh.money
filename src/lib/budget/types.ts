// Budget data the person types in. Money is whole cents (integers) everywhere. Lives only on this device ('perkpilot.budget.v1').
import { z } from 'zod';
import { CategoryId } from '../schema';

export const MAX_CENTS = 1_000_000_000; // $10,000,000
export const MAX_CATEGORIES = 30;
export const MAX_ENTRIES = 5000;

export const BudgetCategorySchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().trim().min(1).max(40),
  /** Matches a card-app category (public/data/categories.json) so we can name the best card. Optional. */
  cat: CategoryId.optional(),
  budgetCents: z.number().int().min(0).max(MAX_CENTS),
});
export type BudgetCategory = z.infer<typeof BudgetCategorySchema>;

export const EntrySchema = z.object({
  id: z.string().min(1).max(64),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  categoryId: z.string().min(1).max(64),
  cents: z.number().int().positive().max(MAX_CENTS),
  note: z.string().trim().max(80).optional(),
});
export type BudgetEntry = z.infer<typeof EntrySchema>;

export const BudgetFileSchema = z.object({ v: z.literal(1), categories: z.array(z.unknown()), entries: z.array(z.unknown()) });
export interface BudgetState { v: 1; categories: BudgetCategory[]; entries: BudgetEntry[] }
export const emptyBudget = (): BudgetState => ({ v: 1, categories: [], entries: [] });

/** Starter categories: names match the card app's categories where one exists. Amounts are whole dollars. */
export const STARTERS: { name: string; cat?: CategoryId; dollars: number }[] = [
  { name: 'Groceries', cat: 'groceries', dollars: 600 },
  { name: 'Dining', cat: 'dining', dollars: 250 },
  { name: 'Gas', cat: 'gas', dollars: 150 },
  { name: 'Transport', cat: 'transit', dollars: 100 },
  { name: 'Shopping', cat: 'online-shopping', dollars: 200 },
  { name: 'Bills & phone', cat: 'utilities', dollars: 300 },
  { name: 'Subscriptions', cat: 'streaming', dollars: 50 },
  { name: 'Health', cat: 'drugstore', dollars: 100 },
  { name: 'Fun', cat: 'entertainment', dollars: 150 },
  { name: 'Everything else', cat: 'other', dollars: 100 },
];
export const newId = () => 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
