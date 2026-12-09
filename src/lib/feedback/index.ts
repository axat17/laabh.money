// In-app feedback ("Tell us"): inserts one row into Supabase public.feedback (insert-only for anon via RLS).
// We collect no personal info: no name, no email — just the kind, the message and a short auto-filled context.
import type { SupabaseClient } from '@supabase/supabase-js';
import { authEnabled } from '../auth/config';
import { getSupabase } from '../auth/client';

export const FEEDBACK_KINDS = ['missing-card', 'missing-store', 'data-error', 'other'] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];
export const KIND_LABELS: Record<FeedbackKind, string> = {
  'missing-card': 'A card is missing', 'missing-store': 'A store is missing', 'data-error': 'Something is wrong', other: 'Something else',
};
export const MESSAGE_MAX = 1000;
export const CONTEXT_MAX = 200;
/** Feedback needs the Supabase project (hidden in builds without it, e.g. e2e). */
export const feedbackEnabled = authEnabled;

export interface FeedbackInput { kind: FeedbackKind; message: string; context?: string | null; /** Honeypot: real people leave it empty. */ website?: string }
export type FeedbackResult = { ok: true } | { ok: false; error: string; reason: 'invalid' | 'rate-limited' | 'failed' | 'disabled' };

/** Plain-language problem with the form, or null when it can be sent. */
export function validateFeedback(i: Pick<FeedbackInput, 'kind' | 'message'>): string | null {
  if (!FEEDBACK_KINDS.includes(i.kind)) return 'Please pick what this is about.';
  const m = i.message.trim();
  if (!m) return 'Please write a short message.';
  if (m.length > MESSAGE_MAX) return `Please keep it under ${MESSAGE_MAX} characters.`;
  return null;
}
/** "card amex-gold · /card/amex-gold" → trimmed to the column limit. */
export const cleanContext = (c?: string | null) => (c ? c.replace(/\s+/g, ' ').trim().slice(0, CONTEXT_MAX) : null);

export async function sendFeedback(input: FeedbackInput, client?: Pick<SupabaseClient, 'from'> | null): Promise<FeedbackResult> {
  const problem = validateFeedback(input);
  if (problem) return { ok: false, error: problem, reason: 'invalid' };
  if (input.website) return { ok: true }; // bot filled the hidden field: pretend it worked, send nothing
  const sb = client === undefined ? (feedbackEnabled ? await getSupabase().catch(() => null) : null) : client;
  if (!sb) return { ok: false, error: 'Sending messages is not available right now.', reason: 'disabled' };
  try {
    const { error } = await sb.from('feedback').insert({ kind: input.kind, message: input.message.trim(), context: cleanContext(input.context) });
    if (!error) return { ok: true };
    if ((error as { code?: string }).code === 'P0001') return { ok: false, error: 'Too many messages right now. Please try again later.', reason: 'rate-limited' };
    return { ok: false, error: 'We couldn’t send it. Check your internet and try again.', reason: 'failed' };
  } catch {
    return { ok: false, error: 'We couldn’t send it. Check your internet and try again.', reason: 'failed' };
  }
}
