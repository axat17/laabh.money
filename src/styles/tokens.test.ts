import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// WCAG AA checks for the brand tokens in theme.css (light :root and .dark).
const css = readFileSync('src/styles/theme.css', 'utf8')
const block = (sel: RegExp) => css.match(sel)?.[1] ?? ''
const parse = (b: string) => Object.fromEntries([...b.matchAll(/--([\w-]+):\s*(#[0-9A-Fa-f]{6})/g)].map(m => [m[1], m[2]]))
const light = parse(block(/:root\s*\{([\s\S]*?)\n\}/))
const dark = { ...light, ...parse(block(/\.dark\s*\{([\s\S]*?)\n\}/)) }

const lum = (hex: string) => {
  const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
}
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }

const TEXT_PAIRS: [string, string][] = [
  ['foreground', 'background'], ['card-foreground', 'card'], ['muted-foreground', 'background'], ['muted-foreground', 'card'],
  ['muted-foreground', 'muted'], ['primary-foreground', 'primary'], ['brand-foreground', 'brand'], ['brand-text', 'background'],
  ['brand-text', 'card'], ['brand-text', 'info-soft'], ['brand-text', 'accent'], ['success', 'card'], ['success', 'background'], ['success', 'success-soft'],
  ['destructive', 'card'], ['destructive', 'background'], ['destructive', 'destructive-soft'], ['warning', 'card'], ['warning', 'warning-soft'],
  ['accent-foreground', 'accent'], ['foreground', 'nav-active'], ['popover-foreground', 'popover'], ['secondary-foreground', 'secondary'],
]

describe('brand tokens meet WCAG AA', () => {
  for (const [name, t] of [['light', light], ['dark', dark]] as const) {
    it(`${name}: text pairs >= 4.5:1`, () => {
      for (const [fg, bg] of TEXT_PAIRS) expect(ratio(t[fg], t[bg]), `${name} ${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5)
    })
    it(`${name}: input borders and focus ring >= 3:1 against the surface`, () => {
      expect(ratio(t.input, t.card), `${name} input`).toBeGreaterThanOrEqual(3)
      expect(ratio(t.ring, t.background), `${name} ring`).toBeGreaterThanOrEqual(3)
    })
  }
})
