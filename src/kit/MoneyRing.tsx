import { Progress } from 'antd';
import type { ReactNode } from 'react';

/**
 * Gold progress ring (antd Progress, type circle) with anything in the middle.
 *   <MoneyRing value={17} max={47} label="Free money used this month" valueText="$17 of $47 used">42%</MoneyRing>
 */
export function MoneyRing({ value, max, label, valueText, size = 112, onDark = false, children }: {
  value: number; max: number; label: string; valueText?: string; size?: number; onDark?: boolean; children?: ReactNode;
}) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className={`pp-ring${onDark ? ' on-dark' : ''}`} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max}
      aria-valuenow={Math.min(value, max)} aria-valuetext={valueText}>
      <span aria-hidden="true" className="pp-ring-svg">
        <Progress type="circle" percent={pct} size={size} strokeWidth={7} showInfo={false} strokeLinecap="round"
          strokeColor={onDark ? { '0%': '#EAD7AE', '100%': '#C9A45C' } : undefined} railColor={onDark ? 'rgba(241,236,226,.14)' : undefined} />
      </span>
      {children && <div className="pp-ring-center">{children}</div>}
    </div>
  );
}
