import type { ReactNode } from 'react';
import { cx } from './cx';

const pct = (value: number, max: number) => (max > 0 ? Math.max(0, Math.min(1, value / max)) : 0);

/** Horizontal progress. `label` is the accessible name. <ProgressBar value={240} max={1200} label="Used this year" /> */
export function ProgressBar({ value, max, label, tone = 'success', size = 'md', valueText }: { value: number; max: number; label: string; tone?: 'success' | 'brand' | 'accent'; size?: 'sm' | 'md'; valueText?: string }) {
  return (
    <div className={cx('ui-progress', `tone-${tone}`, size === 'sm' && 'is-sm')} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.min(value, max)} aria-valuetext={valueText}>
      <i style={{ width: `${pct(value, max) * 100}%` }} />
    </div>
  );
}

/** Circular progress with anything in the middle. <ProgressRing value={17} max={47} label="Used this month">…</ProgressRing> */
export function ProgressRing({ value, max, label, size = 120, stroke = 10, tone = 'brand', valueText, children }: { value: number; max: number; label: string; size?: number; stroke?: number; tone?: 'brand' | 'success' | 'accent'; valueText?: string; children?: ReactNode }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, p = pct(value, max);
  return (
    <div className={cx('ui-ring', `tone-${tone}`)} style={{ width: size, height: size }} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.min(value, max)} aria-valuetext={valueText}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle className="ui-ring-track" cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} fill="none" />
        <circle className="ui-ring-bar" cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={`${c} ${c}`} strokeDashoffset={c * (1 - p)} transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ opacity: p === 0 ? 0 : 1 }} />
      </svg>
      {children && <div className="ui-ring-center">{children}</div>}
    </div>
  );
}
