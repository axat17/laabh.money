// The "rule of 8": every px value we write in the debt components must be a multiple of 8 (4 is allowed for tight icon gaps; 1-2 px hairlines are allowed). There is no CSS here any more: everything comes from the MUI theme.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const dir = __dirname;
const ALLOWED_SMALL = new Set([0, 1, 2, 4]);

describe('8-pt grid in the debt pages', () => {
  const files = readdirSync(dir).filter(f => f.endsWith('.css'));
  it('has no CSS files (styling comes only from the MUI theme)', () => { expect(files).toEqual([]); });
  for (const f of files) {
    it(`${f}: every px value is a multiple of 8 (or 0/1/2/4)`, () => {
      const bad: string[] = [];
      readFileSync(join(dir, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').split('\n').forEach((line, i) => {
        if (/@media/.test(line)) return; // breakpoints are not spacing
        for (const m of line.matchAll(/(-?\d+(?:\.\d+)?)px/g)) {
          const v = Math.abs(Number(m[1]));
          if (ALLOWED_SMALL.has(v) || v % 8 === 0) continue;
          bad.push(`${f}:${i + 1} ${m[0]}`);
        }
        // line-height as a bare number would not be on the grid: require px
        if (/line-height\s*:\s*[\d.]+\s*;/.test(line)) bad.push(`${f}:${i + 1} line-height without px`);
      });
      expect(bad).toEqual([]);
    });
  }
  it('inline sizes in the components (padding, gap, width, fontSize...) are multiples of 8 (or 0/1/2/4)', () => {
    const bad: string[] = [];
    const re = /\b(padding\w*|margin\w*|gap|width|height|minWidth|maxWidth|minHeight|fontSize|lineHeight|borderRadius)\s*[:=]\s*\{?\s*'?(\d+)(?:px)?(?![\d%])/g;
    for (const f of readdirSync(dir).filter(x => x.endsWith('.tsx'))) {
      readFileSync(join(dir, f), 'utf8').split('\n').forEach((l, i) => {
        if (/viewBox|<svg|<circle|<line|strokeWidth|<polyline|cx=|stroke/.test(l) && !/style=/.test(l)) return;
        for (const m of l.matchAll(re)) { const v = Number(m[2]); if (!ALLOWED_SMALL.has(v) && v % 8 !== 0) bad.push(`${f}:${i + 1} ${m[0]}`); }
      });
    }
    expect(bad).toEqual([]);
  });
  it('no hard-coded colours in the debt components', () => {
    const bad: string[] = [];
    for (const f of readdirSync(dir).filter(x => /\.(tsx|css)$/.test(x))) {
      readFileSync(join(dir, f), 'utf8').split('\n').forEach((l, i) => { if (/#[0-9a-fA-F]{3,8}\b|rgba?\(/.test(l)) bad.push(`${f}:${i + 1}`); });
    }
    expect(bad).toEqual([]);
  });
});
