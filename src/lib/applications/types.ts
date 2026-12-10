// Card applications the person logs, plus the month each card's yearly fee posts. Lives only on this device ('perkpilot.applications.v1').
import { z } from 'zod';
import { isValidYMD } from '../dates';

export const MAX_APPS = 500;
export const MAX_FEES = 200;
const YMD = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(isValidYMD, 'not a real date');
export const OUTCOMES = ['approved', 'declined', 'pending'] as const;
export type Outcome = typeof OUTCOMES[number];

export const ApplicationSchema = z.object({
  id: z.string().min(1).max(64),
  cardId: z.string().min(1).max(64).optional(),
  name: z.string().trim().min(1).max(80),
  applied: YMD,
  outcome: z.enum(OUTCOMES),
  opened: YMD.optional(),
  note: z.string().max(200).optional(),
  personal: z.boolean(),
});
export type Application = z.infer<typeof ApplicationSchema>;

/** Fee month 1-12, or 0 meaning "same month I opened it". */
export const FeeMonth = z.number().int().min(0).max(12);
export const AppsFileSchema = z.object({ v: z.literal(1), apps: z.array(z.unknown()), feeMonths: z.record(z.string(), z.unknown()).default({}) });
export interface AppsState { v: 1; apps: Application[]; feeMonths: Record<string, number> }
export const emptyApps = (): AppsState => ({ v: 1, apps: [], feeMonths: {} });
export const newId = () => 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
