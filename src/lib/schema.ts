// SHARED CONTRACT. Frontend, data files and pipeline all depend on this. Do not change without telling the lead.
import { z } from 'zod';

export const CATEGORY_IDS = [
  'groceries','dining','gas','travel','flights','hotels','transit','streaming',
  'online-shopping','drugstore','entertainment','utilities','wholesale-clubs','other',
] as const;
export const CategoryId = z.enum(CATEGORY_IDS);

export const Period = z.enum(['monthly','quarterly','semiannual','annual','multiyear','onetime']);
// calendar = resets Jan 1 / quarter starts / etc. anniversary = resets on user's card-open date (needs user input).
export const ResetBasis = z.enum(['calendar','anniversary']);

export const Source = z.object({ url: z.string().url(), title: z.string().optional() });

export const Benefit = z.object({
  id: z.string(),                       // unique within card, kebab-case
  name: z.string(),
  valueUsd: z.number().nonnegative(),   // max value per period
  period: Period,
  resetBasis: ResetBasis.default('calendar'),
  // for semiannual with calendar basis: resets Jan 1 & Jul 1. For quarterly: Jan/Apr/Jul/Oct 1.
  description: z.string(),
  enrollmentRequired: z.boolean().default(false),
  howToUse: z.string().optional(),      // e.g. "Pay with the card at Saks Fifth Avenue"
  expiresOn: z.string().optional(),     // YYYY-MM-DD if the benefit is time-limited
});

export const Earn = z.object({
  category: CategoryId,
  multiplier: z.number().positive(),    // points/cash-back per $1
  cap: z.object({ amountUsd: z.number().positive(), period: z.enum(['monthly','quarterly','annual']) }).optional(),
  multiplierAfterCap: z.number().nonnegative().optional(), // defaults to baseEarn
  note: z.string().optional(),          // e.g. "Booked via Amex Travel only"
  rotating: z.boolean().default(false), // true = only active in some quarters
});

export const Card = z.object({
  id: z.string(),                       // kebab-case e.g. "amex-platinum"
  name: z.string(),
  issuer: z.string(),
  network: z.enum(['visa','mastercard','amex','discover']),
  annualFeeUsd: z.number().nonnegative(),
  currency: z.string(),                 // "Membership Rewards", "Cash Back", ...
  pointValueCents: z.number().positive(), // conservative cents-per-point used for ranking; 1 for cash back
  baseEarn: z.number().nonnegative(),   // multiplier on everything else
  earn: z.array(Earn),
  benefits: z.array(Benefit),
  sources: z.array(Source).min(1),
  lastVerified: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  confidence: z.enum(['verified','from-training-needs-check']), // honesty flag
  imageHue: z.number().min(0).max(360).optional(), // for generated card art
});

export const Category = z.object({ id: CategoryId, label: z.string(), icon: z.string(), hint: z.string().optional() });

export const Merchant = z.object({
  name: z.string(),
  aliases: z.array(z.string()).default([]),
  category: CategoryId,
  note: z.string().optional(),          // e.g. "Codes as general retail, not grocery, on most cards"
  // overrides where a specific card treats the merchant differently
  overrides: z.array(z.object({ cardId: z.string(), category: CategoryId, note: z.string().optional() })).default([]),
});

export const Meta = z.object({ generatedAt: z.string(), schemaVersion: z.literal(1), cardCount: z.number() });

export const CardsFile = z.array(Card);
export const CategoriesFile = z.array(Category);
export const MerchantsFile = z.array(Merchant);

export type Card = z.infer<typeof Card>;
export type Benefit = z.infer<typeof Benefit>;
export type Earn = z.infer<typeof Earn>;
export type Category = z.infer<typeof Category>;
export type Merchant = z.infer<typeof Merchant>;
export type CategoryId = z.infer<typeof CategoryId>;
// Files: public/data/{cards,categories,merchants}.json and meta.json
