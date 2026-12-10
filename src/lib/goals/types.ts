// Savings goals the person types in. Money is whole cents. Lives only on this device ('perkpilot.goals.v1').
import { z } from 'zod';

export const MAX_CENTS = 1_000_000_000; // $10,000,000
export const MAX_GOALS = 30;
const YMD = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const GoalSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().trim().min(1).max(40),
  targetCents: z.number().int().positive().max(MAX_CENTS),
  savedCents: z.number().int().min(0).max(MAX_CENTS),
  targetDate: YMD.optional(),
  createdAt: YMD,
});
export type Goal = z.infer<typeof GoalSchema>;
export const GoalsFileSchema = z.object({ v: z.literal(1), goals: z.array(z.unknown()) });
export interface GoalsState { v: 1; goals: Goal[] }
export const emptyGoals = (): GoalsState => ({ v: 1, goals: [] });
export const EXAMPLE_NAMES = ['Emergency fund', 'Trip', 'Car repairs'];
export const newGoalId = () => 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
