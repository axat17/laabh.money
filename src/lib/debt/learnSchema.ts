import { z } from 'zod';

export const DISCLAIMER = 'This is general information, not financial advice.';
export const NEWCOMER_DISCLAIMER = 'Not financial advice. Rules differ by bank.';
export const WIDGET_IDS = ['apr', 'cardinterest', 'mintrap', 'simplecompound', 'fixedvar', 'amort', 'avalsnow', 'util', 'pmi', 'points', 'transfer', 'gooddebt', 'score'] as const;
const words = (a: string[]) => a.filter(p => p !== DISCLAIMER && p !== NEWCOMER_DISCLAIMER).join(' ').split(/\s+/).filter(Boolean).length;

export const LearnInput = z.object({
  id: z.string(), label: z.string(), min: z.number(), max: z.number(), step: z.number().positive(), value: z.number(),
  unit: z.enum(['$', '%', 'yrs', 'mos', '']),
}).refine(i => i.value >= i.min && i.value <= i.max, 'value outside min..max');
export const LearnTopic = z.object({
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  title: z.string().min(3).max(60),
  summary: z.string().min(10).max(120),
  gist: z.string().min(10).max(160),                    // the tiny "What's this?" popover text
  body: z.array(z.string().min(1)).min(2),
  widget: z.object({ id: z.enum(WIDGET_IDS), inputs: z.array(LearnInput).max(4) }).optional(), // the "New to the US?" guides have none
  group: z.literal('new-to-us').optional(),
  verified: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  links: z.array(z.object({ to: z.string().regex(/^\//), label: z.string().min(1) })).default([]),
  related: z.array(z.string()).default([]),
}).refine(t => words(t.body) <= (t.group ? 350 : 150), 'body is too long')
  .refine(t => t.body.at(-1) === (t.group ? NEWCOMER_DISCLAIMER : DISCLAIMER), 'last line must be the "not financial advice" line')
  .refine(t => !t.group || (!!t.verified && !t.widget), 'guides need a verified date and no widget')
  .refine(t => t.group || !!t.widget, 'topics need a widget');
export const LearnFile = z.array(LearnTopic).superRefine((a, ctx) => {
  const slugs = new Set(a.map(t => t.slug));
  if (slugs.size !== a.length) ctx.addIssue({ code: 'custom', message: 'duplicate slug' });
  for (const t of a) for (const r of t.related) if (!slugs.has(r)) ctx.addIssue({ code: 'custom', message: `${t.slug}: related "${r}" is not a topic` });
});
export type LearnTopic = z.infer<typeof LearnTopic>;
export const wordCount = words;
