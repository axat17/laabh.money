import type { ReactNode } from 'react';
import { cx } from './cx';

export type Illustration = 'cards' | 'search' | 'gift' | 'calendar' | 'error' | 'offline' | 'done';
/** Calm inline SVG illustrations (tokens via currentColor + CSS vars — fine in dark mode). */
function Art({ kind }: { kind: Illustration }) {
  const common = { width: 160, height: 120, viewBox: '0 0 160 120', 'aria-hidden': true as const, className: 'ui-empty-art' };
  const blob = <ellipse cx="80" cy="64" rx="64" ry="48" className="f-soft" />;
  switch (kind) {
    case 'cards': return (<svg {...common}>{blob}
      <rect x="34" y="40" width="72" height="46" rx="8" className="f-card2" transform="rotate(-10 70 63)" />
      <rect x="52" y="34" width="76" height="48" rx="8" className="f-brand" />
      <rect x="62" y="48" width="14" height="10" rx="2" className="f-chip" />
      <rect x="62" y="68" width="34" height="5" rx="2.5" className="f-line" />
      <circle cx="120" cy="34" r="12" className="f-accent" /><path d="M120 28v12M114 34h12" className="s-white" /></svg>);
    case 'search': return (<svg {...common}>{blob}
      <circle cx="72" cy="58" r="24" className="f-card s-brand" strokeWidth="6" /><path d="M90 76l18 18" className="s-brand" strokeWidth="8" strokeLinecap="round" />
      <path d="M62 58h20" className="s-line" strokeWidth="4" strokeLinecap="round" /></svg>);
    case 'gift': return (<svg {...common}>{blob}
      <rect x="46" y="52" width="68" height="44" rx="6" className="f-brand" /><rect x="40" y="40" width="80" height="16" rx="5" className="f-brand2" />
      <rect x="74" y="40" width="12" height="56" className="f-accent" /><path d="M80 40c-6-14-22-14-20-4 1 5 12 4 20 4zm0 0c6-14 22-14 20-4-1 5-12 4-20 4z" className="f-accent" /></svg>);
    case 'calendar': return (<svg {...common}>{blob}
      <rect x="44" y="32" width="72" height="62" rx="8" className="f-card s-border" strokeWidth="2" /><rect x="44" y="32" width="72" height="16" rx="8" className="f-brand" />
      {[0, 1, 2].map(r => [0, 1, 2, 3].map(c => <rect key={`${r}${c}`} x={54 + c * 14} y={56 + r * 12} width="8" height="6" rx="2" className={r === 1 && c === 2 ? 'f-accent' : 'f-line'} />))}</svg>);
    case 'error': return (<svg {...common}>{blob}
      <path d="M80 30l40 64H40z" className="f-card s-border" strokeWidth="2" strokeLinejoin="round" /><path d="M80 52v22" className="s-accent" strokeWidth="6" strokeLinecap="round" /><circle cx="80" cy="84" r="3.5" className="f-accent" /></svg>);
    case 'offline': return (<svg {...common}>{blob}
      <path d="M44 60a52 52 0 0172 0M56 72a34 34 0 0148 0M68 84a16 16 0 0124 0" className="s-brand" strokeWidth="6" strokeLinecap="round" fill="none" /><path d="M48 36l64 64" className="s-accent" strokeWidth="6" strokeLinecap="round" /></svg>);
    case 'done': return (<svg {...common}>{blob}
      <circle cx="80" cy="62" r="30" className="f-success" /><path d="M66 62l10 10 20-20" className="s-white" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <circle cx="40" cy="36" r="4" className="f-accent" /><circle cx="122" cy="30" r="3" className="f-brand" /><circle cx="128" cy="88" r="4" className="f-accent" /></svg>);
  }
}

/** Friendly "nothing here yet" block: picture + title + one line + the next step. */
export function EmptyState({ art = 'cards', title, titleAs: H = 'h2', children, action, compact, className, role }: { art?: Illustration; title: ReactNode; titleAs?: 'h1' | 'h2' | 'h3'; children?: ReactNode; action?: ReactNode; compact?: boolean; className?: string; role?: 'status' | 'alert' }) {
  return (
    <div className={cx('ui-empty', compact && 'is-compact', className)} role={role}>
      <Art kind={art} />
      <H className="ui-empty-title">{title}</H>
      {children && <div className="ui-empty-text">{children}</div>}
      {action && <div className="ui-empty-action">{action}</div>}
    </div>
  );
}
