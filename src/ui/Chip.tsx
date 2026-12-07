import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cx } from './cx';

/** Static label chip: <Chip icon={<Lock />}>Stays on your device</Chip> */
export function Chip({ icon, children, tone = 'neutral', className }: { icon?: ReactNode; children: ReactNode; tone?: 'neutral' | 'brand' | 'success'; className?: string }) {
  return <span className={cx('ui-chip', `tone-${tone}`, className)}>{icon && <span aria-hidden="true" className="ui-chip-icon">{icon}</span>}{children}</span>;
}

/** Toggle chip for filters (aria-pressed). <FilterChip selected={x} onClick={…}>Amex</FilterChip> */
export function FilterChip({ selected, icon, children, className, ...rest }: { selected: boolean; icon?: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className={cx('chip', className)} aria-pressed={selected} {...rest}>{icon && <span aria-hidden="true" className="ui-chip-icon">{icon}</span>}{children}</button>;
}

/** Small status pill. tone: neutral | brand | success | warning | danger | info */
export function Badge({ tone = 'neutral', children, icon, className }: { tone?: 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'info'; children: ReactNode; icon?: ReactNode; className?: string }) {
  return <span className={cx('ui-badge', `tone-${tone}`, className)}>{icon && <span aria-hidden="true">{icon}</span>}{children}</span>;
}
