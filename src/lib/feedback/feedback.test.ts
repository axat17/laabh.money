import { describe, expect, it, vi } from 'vitest';
import { cleanContext, MESSAGE_MAX, sendFeedback, validateFeedback } from './index';

const client = (error: unknown = null) => {
  const insert = vi.fn(async () => ({ error }));
  return { from: vi.fn(() => ({ insert })), insert };
};

describe('feedback', () => {
  it('validates kind and message length', () => {
    expect(validateFeedback({ kind: 'other', message: '  ' })).toMatch(/short message/);
    expect(validateFeedback({ kind: 'other', message: 'x'.repeat(MESSAGE_MAX + 1) })).toMatch(/under 1000/);
    expect(validateFeedback({ kind: 'nope' as never, message: 'hi' })).toMatch(/pick/);
    expect(validateFeedback({ kind: 'missing-card', message: 'Add the Bilt card' })).toBeNull();
  });
  it('inserts kind, trimmed message and a short context (no select)', async () => {
    const c = client();
    const r = await sendFeedback({ kind: 'data-error', message: '  wrong fee  ', context: 'card amex-gold\n' + 'x'.repeat(300) }, c as never);
    expect(r).toEqual({ ok: true });
    expect(c.from).toHaveBeenCalledWith('feedback');
    const row = (c.insert.mock.calls[0] as unknown[])[0] as { kind: string; message: string; context: string };
    expect(row.kind).toBe('data-error'); expect(row.message).toBe('wrong fee'); expect(row.context.length).toBe(200);
    expect(Object.keys(row).sort()).toEqual(['context', 'kind', 'message']);
  });
  it('honeypot: pretends to succeed and sends nothing', async () => {
    const c = client();
    expect(await sendFeedback({ kind: 'other', message: 'buy now', website: 'spam.example' }, c as never)).toEqual({ ok: true });
    expect(c.from).not.toHaveBeenCalled();
  });
  it('maps P0001 to "too many messages" and other errors to a retry message', async () => {
    expect(await sendFeedback({ kind: 'other', message: 'hi' }, client({ code: 'P0001', message: 'rate' }) as never)).toMatchObject({ ok: false, reason: 'rate-limited', error: expect.stringMatching(/Too many/) });
    expect(await sendFeedback({ kind: 'other', message: 'hi' }, client({ code: '42501' }) as never)).toMatchObject({ ok: false, reason: 'failed' });
    expect(await sendFeedback({ kind: 'other', message: 'hi' }, null)).toMatchObject({ ok: false, reason: 'disabled' });
  });
  it('cleans context', () => { expect(cleanContext(null)).toBeNull(); expect(cleanContext(' a \n b ')).toBe('a b'); });
});
