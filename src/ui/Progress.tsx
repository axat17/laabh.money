// Compatibility layer: progress = antd Progress / kit MoneyRing.
import type { ReactNode } from 'react';
import { Progress } from 'antd';
import { MoneyRing } from '../kit/MoneyRing';

export function ProgressBar({ value, max, label, size = 'md', valueText }: { value: number; max: number; label: string; tone?: 'success' | 'brand' | 'accent'; size?: 'sm' | 'md'; valueText?: string }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.min(value, max)} aria-valuetext={valueText} className="ui-progress-wrap">
      <Progress percent={pct} showInfo={false} size={size === 'sm' ? 'small' : 'default'} strokeLinecap="round" aria-hidden="true" />
    </div>
  );
}
export function ProgressRing({ value, max, label, size = 120, valueText, children }: { value: number; max: number; label: string; size?: number; stroke?: number; tone?: 'brand' | 'success' | 'accent'; valueText?: string; children?: ReactNode }) {
  return <MoneyRing value={value} max={max} label={label} size={size} valueText={valueText}>{children}</MoneyRing>;
}
