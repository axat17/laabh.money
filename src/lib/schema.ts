// SHARED CONTRACT. Frontend, data files and pipeline all depend on this. Do not change without telling the lead.
import { z } from 'zod';
import { BRAND_IDS } from './brands';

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
  brand: z.enum(BRAND_IDS).optional(),  // only counts at this brand (src/lib/brands.ts), never for the whole category
});

export const SignupBonus = z.object({
  amount: z.number().positive(),        // points/miles or USD if cash back
  unit: z.enum(['points','miles','usd']),
  spendUsd: z.number().nonnegative(),
  months: z.number().positive(),
  estValueUsd: z.number().nonnegative().optional(),
  note: z.string().optional(),          // e.g. "Offer varies; check issuer page"
});

export const RotatingQuarter = z.object({
  year: z.number().int(), quarter: z.number().int().min(1).max(4),
  categories: z.array(CategoryId), label: z.string().optional(), // e.g. "Gas stations, EV charging"
  multiplier: z.number().positive(), capUsd: z.number().positive().optional(),
  activationRequired: z.boolean().default(true),
});

// Issuer-hosted card picture: we only store the issuer's own public URL and link to it (never copy/host it).
export const cardImageSchema = z.object({
  url: z.string().url().startsWith('https://'),
  w: z.number().int().min(1).max(10000), h: z.number().int().min(1).max(10000),
  source: z.string(),                    // page the image was found on, 'manual-override', or the Commons file page
  checkedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  license: z.string().optional(), author: z.string().optional(), attribution: z.string().optional(), // Commons only
});
export const CardImagesFile = z.record(z.string(), cardImageSchema);
export type CardImage = z.infer<typeof cardImageSchema>;

export const Card = z.object({
  id: z.string(),                       // kebab-case e.g. "amex-platinum"
  name: z.string(),
  issuer: z.string(),
  network: z.enum(['visa','mastercard','amex','discover']),
  annualFeeUsd: z.number().nonnegative(),
  currency: z.string(),                 // display name: "Membership Rewards", "Cash Back", ...
  currencyId: z.string(),               // key into currencies.json, e.g. "amex-mr", "chase-ur", "cash"
  rewardType: z.enum(['cashback','points','miles']),
  status: z.enum(['open','closed-to-new']).default('open'),
  tags: z.array(z.string()).default([]), // e.g. 'travel','hotel','airline','flat-rate','no-annual-fee','premium'
  foreignTxFeePct: z.number().nonnegative().default(0),
  signupBonus: SignupBonus.optional(),
  rotatingSchedule: z.array(RotatingQuarter).default([]), // only for rotating cards (Discover it, Freedom Flex)
  applicationRules: z.array(z.string()).default([]),       // e.g. "Chase 5/24 rule applies"
  firstYearAnnualFeeWaived: z.boolean().default(false),
  pointValueCents: z.number().positive(), // conservative cents-per-point used for ranking; 1 for cash back
  baseEarn: z.number().nonnegative(),   // multiplier on everything else
  earn: z.array(Earn),
  benefits: z.array(Benefit),
  sources: z.array(Source).min(1),
  lastVerified: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  confidence: z.enum(['verified','from-training-needs-check']), // honesty flag
  imageHue: z.number().min(0).max(360).optional(), // for generated card art
  image: cardImageSchema.optional(), // issuer-hosted card picture (see public/data/card-images.json)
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

export const TransferPartner = z.object({
  name: z.string(), type: z.enum(['airline','hotel']),
  ratio: z.string(),                    // "1:1", "1:2", "2:1.5"
  note: z.string().optional(),          // e.g. "Great for Business class to Europe"
});
export const Currency = z.object({
  id: z.string(), name: z.string(), issuer: z.string(),
  type: z.enum(['cashback','points','miles']),
  cppLow: z.number().positive(), cppHigh: z.number().positive(), cppDefault: z.number().positive(), // cents per point
  partners: z.array(TransferPartner).default([]),
  redemptionTips: z.array(z.string()).default([]),
  sources: z.array(Source).min(1),
});

export const Meta = z.object({ generatedAt: z.string(), schemaVersion: z.literal(1), cardCount: z.number() });

export const CardsFile = z.array(Card);
export const CategoriesFile = z.array(Category);
export const CurrenciesFile = z.array(Currency);
export const MerchantsFile = z.array(Merchant);

export type Card = z.infer<typeof Card>;
export type Benefit = z.infer<typeof Benefit>;
export type Earn = z.infer<typeof Earn>;
export type Category = z.infer<typeof Category>;
export type Currency = z.infer<typeof Currency>;
export type RotatingQuarter = z.infer<typeof RotatingQuarter>;
export type SignupBonus = z.infer<typeof SignupBonus>;
export type Merchant = z.infer<typeof Merchant>;
export type CategoryId = z.infer<typeof CategoryId>;
// Files: public/data/{cards,categories,merchants,currencies}.json and meta.json

// src/data/airlines.json: each airline loyalty program -> airline name + alliance (for "book a different airline" paths).
export const ALLIANCES = ['Star Alliance', 'oneworld', 'SkyTeam', 'none'] as const;
export const AirlineEntry = z.object({
  program: z.string().min(1),
  airline: z.string().min(1),
  alliance: z.enum(ALLIANCES),
  verified: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  confidence: z.enum(['verified', 'from-training-needs-check']),
  source: z.string().min(1),
});
export const AirlinesFile = z.array(AirlineEntry).min(1);
export type AirlineEntry = z.infer<typeof AirlineEntry>;
