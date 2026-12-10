import { describe, expect, it } from 'vitest';
import type { WidgetId } from './learnTypes';
import topics from '../../data/learn.json';
import { DISCLAIMER, NEWCOMER_DISCLAIMER, LearnFile, WIDGET_IDS, wordCount } from './learnSchema';
import { effectiveApr, minimumTrap, widgetOut } from './learnMath';
import { monthlyPayment } from './amortization';

describe('learn.json', () => {
  const parsed = LearnFile.safeParse(topics);
  it('validates', () => { expect(parsed.success, JSON.stringify(parsed.error?.issues.slice(0, 3))).toBe(true); });
  const main = topics.filter(t => !('group' in t)), guides = topics.filter(t => 'group' in t);
  it('has the 13 topics, each under 150 words, each ending with the disclaimer', () => {
    expect(main).toHaveLength(13);
    for (const t of main) { expect(wordCount(t.body)).toBeLessThanOrEqual(150); expect(t.body.at(-1)).toBe(DISCLAIMER); }
  });
  it('has 4 newcomer guides under 350 words, with a date, the bank line and no banned words', () => {
    expect(guides).toHaveLength(4);
    for (const t of guides) { expect(wordCount(t.body)).toBeLessThanOrEqual(350); expect(t.body.at(-1)).toBe(NEWCOMER_DISCLAIMER); expect(t.verified).toBe('2026-12-10'); expect(t.links!.length).toBeGreaterThan(0); }
    expect(JSON.stringify(guides)).not.toMatch(/wallet|benefits|visa status|immigration (lawyer|status)/i);
  });
  it('every widget id is used once and every widget renders with its default inputs', () => {
    expect(new Set(main.map(t => t.widget!.id))).toEqual(new Set(WIDGET_IDS));
    for (const t of main) {
      const out = widgetOut(t.widget!.id as WidgetId, Object.fromEntries(t.widget!.inputs.map(i => [i.id, i.value])));
      expect(out.headline.length, t.slug).toBeGreaterThan(0); expect(out.lines.length).toBeGreaterThan(0);
      expect(JSON.stringify(out)).not.toMatch(/NaN|Infinity|undefined/);
    }
  });
  it('plain words: no banned jargon', () => {
    const text = JSON.stringify(topics);
    for (const w of ['multiplier', 'cpp', 'valuation', 'wallet']) expect(text.toLowerCase()).not.toContain(w);
  });
  it('reading level is low: short sentences', () => {
    for (const t of topics) { const s = t.body.slice(0, -1).join(' ').split(/[.!?]\s/); const avg = s.join(' ').split(/\s+/).length / s.length; expect(avg, t.slug).toBeLessThan(20); }
  });
});

describe('live examples', () => {
  it('APR is above the rate when there are fees, equal with none', () => {
    expect(effectiveApr(10000, 6, 0, 36)).toBeCloseTo(6, 3);
    expect(effectiveApr(10000, 6, 300, 36)).toBeGreaterThan(6.5);
    // closed form check: pv of payments at the found rate equals amount - fees
    const apr = effectiveApr(10000, 6, 300, 36), r = apr / 1200, pay = monthlyPayment(10000, 6, 36);
    expect((pay * (1 - Math.pow(1 + r, -36))) / r).toBeCloseTo(9700, 0);
  });
  it('minimum trap: years and a big cost, and extra helps', () => {
    const a = minimumTrap(3000, 22, 0), b = minimumTrap(3000, 22, 50);
    expect(a.months!).toBeGreaterThan(60); expect(a.interest!).toBeGreaterThan(1000); expect(b.months!).toBeLessThan(a.months!);
  });
});
