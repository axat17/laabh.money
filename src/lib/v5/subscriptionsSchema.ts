import { z } from 'zod';
import { CategoryId } from '../schema';

/** A card credit that may pay for (part of) a subscription. `covers` counts toward "covered by credits"; `maybe` is only a hint. */
export const SubCredit = z.object({ cardId: z.string(), benefitId: z.string(), kind: z.enum(['covers', 'maybe']), note: z.string().optional() });
export const Subscription = z.object({
  id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  name: z.string().min(1),
  group: z.enum(['Streaming', 'Music & audio', 'Delivery & rides', 'News', 'Fitness & travel', 'Shopping']),
  monthlyUsd: z.number().positive(),          // typical price per month in the US; the person can change it
  category: CategoryId,                        // what the charge usually counts as when no credit applies
  credits: z.array(SubCredit).default([]),
});
export const SubscriptionsFile = z.array(Subscription);
export type Subscription = z.infer<typeof Subscription>;
export type SubCredit = z.infer<typeof SubCredit>;
