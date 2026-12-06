import { z } from 'zod';
import { Card } from '../../src/lib/schema';

export const MODEL = 'claude-sonnet-5-5';

export const LlmOutput = z.object({
  card: Card.partial(),
  fieldSources: z.record(z.string(), z.string().url()).default({}),
});
export type LlmOutput = z.infer<typeof LlmOutput>;

export interface SourceText { url: string; kind: 'issuer' | 'aggregator'; text: string }

export const SYSTEM_PROMPT = `You extract US credit card facts into JSON for a free, non-commercial comparison tool.
Rules:
- FACTS ONLY (fees, multipliers, caps, credit amounts, periods, bonus terms). Never copy marketing prose; write short original descriptions.
- Use ONLY the provided source texts. Do not use memory or guess.
- If you are not sure about a field, OMIT it (or use null). A missing field is better than a wrong one.
- Issuer sources outrank aggregator sources; if they conflict, use the issuer value.
- fieldSources maps each extracted field path (e.g. "annualFeeUsd", "benefits.uber-cash", "earn.dining") to the exact source URL it came from.
- Output a single JSON object {"card": {...partial Card...}, "fieldSources": {...}} and nothing else.`;

export function buildPrompt(cardId: string, current: unknown, sources: SourceText[], schemaHint: string): string {
  const docs = sources.map((s) => `<source url="${s.url}" kind="${s.kind}">\n${s.text}\n</source>`).join('\n');
  return `Card id: ${cardId}
Current stored data (may be outdated; update only what sources support):
${JSON.stringify(current ?? null)}

Card schema fields: ${schemaHint}

${docs}`;
}

export function stripNulls(v: unknown): unknown {
  if (Array.isArray(v)) return v.filter((x) => x !== null).map(stripNulls);
  if (v && typeof v === 'object')
    return Object.fromEntries(Object.entries(v).filter(([, x]) => x !== null && x !== undefined).map(([k, x]) => [k, stripNulls(x)]));
  return v;
}

/** Pull a JSON object from model text (tolerates ```json fences / leading prose). */
export function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const body = fenced ? fenced[1] : text;
  const a = body.indexOf('{'), b = body.lastIndexOf('}');
  if (a < 0 || b < a) throw new Error('no JSON object in model output');
  return JSON.parse(body.slice(a, b + 1));
}

/** Parse + validate raw model text. Throws on invalid output (never trusts the LLM). */
export function parseLlmOutput(text: string): { raw: Record<string, unknown>; parsed: LlmOutput } {
  const json = stripNulls(extractJson(text)) as Record<string, unknown>;
  const parsed = LlmOutput.parse(json);
  return { raw: (json.card ?? {}) as Record<string, unknown>, parsed };
}

export interface LlmClient { messages: { create(args: any): Promise<{ content: { type: string; text?: string }[] }> } }

export async function callClaude(client: LlmClient, prompt: string): Promise<string> {
  const res = await client.messages.create({
    model: MODEL, max_tokens: 8000, temperature: 0, system: SYSTEM_PROMPT,
    messages: [{ role: 'user', content: prompt }],
  });
  return res.content.filter((c) => c.type === 'text').map((c) => c.text ?? '').join('');
}
