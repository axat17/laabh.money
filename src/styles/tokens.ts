// Theme colours as CSS-variable references, for inline styles and SVG attributes (the values live in theme.css and flip with .dark).
export const token = {
  primary: 'var(--primary)', primaryBg: 'var(--accent)', text: 'var(--foreground)', muted: 'var(--muted-foreground)',
  success: 'var(--success)', successBg: 'var(--success-soft)', warning: 'var(--warning)', warningBg: 'var(--warning-soft)', error: 'var(--destructive)',
  border: 'var(--border)', fill: 'var(--muted)', surface: 'var(--card)', brand: 'var(--brand)', brandText: 'var(--brand-text)',
} as const;
