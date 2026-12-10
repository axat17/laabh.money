import { z } from 'zod';

export const AppRule = z.object({
  id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  issuer: z.string().min(1),
  title: z.string().min(1),
  text: z.string().min(10).max(300),
  counts: z.boolean(),                                           // true: show the live "X of 5" count under this rule
  verified: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  confidence: z.enum(['verified', 'from-training-needs-check']),
  source: z.string().min(10),
}).refine(r => !/\b(always|never|guarantee[sd]?|definitely)\b/i.test(r.text), 'rules must be worded as commonly/often/reported');
export const AppRulesFile = z.array(AppRule).superRefine((a, ctx) => {
  if (new Set(a.map(r => r.id)).size !== a.length) ctx.addIssue({ code: 'custom', message: 'duplicate id' });
});
export type AppRule = z.infer<typeof AppRule>;
