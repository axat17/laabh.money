import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Design-system guard (docs/DESIGN-SYSTEM.md §8): raw hex colors live only in tokens.css.
describe('styles use tokens', () => {
  const dir = join(__dirname);
  for (const f of readdirSync(dir).filter(f => f.endsWith('.css') && f !== 'tokens.css')) {
    it(`${f} has no hex colors`, () => {
      const hits = readFileSync(join(dir, f), 'utf8').match(/#[0-9a-fA-F]{3,8}\b/g) ?? [];
      expect(hits).toEqual([]);
    });
  }
  it('tokens.css defines light and dark values for the core aliases', () => {
    const css = readFileSync(join(dir, 'tokens.css'), 'utf8');
    for (const t of ['--bg', '--surface', '--text', '--brand', '--border']) expect(css.split(`${t}:`).length - 1).toBeGreaterThanOrEqual(3);
  });
});
