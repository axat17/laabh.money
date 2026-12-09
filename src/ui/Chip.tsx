// Compatibility layer: chips and badges = antd Tag / kit chip buttons.
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Button, Tag } from 'antd';

const TAG = { neutral: undefined, brand: 'is-gold', success: 'is-ok', warning: 'is-warn', danger: 'is-danger', info: 'is-info' } as const;
export function Chip({ icon, children, tone = 'neutral', className }: { icon?: ReactNode; children: ReactNode; tone?: 'neutral' | 'brand' | 'success'; className?: string }) {
  return <Tag className={[TAG[tone], className].filter(Boolean).join(' ')} icon={icon ? <span aria-hidden="true">{icon}</span> : undefined}>{children}</Tag>;
}
export function FilterChip({ selected, icon, children, className, onClick, disabled, ...rest }: { selected: boolean; icon?: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <Button className={['pp-chipbtn', className].filter(Boolean).join(' ')} aria-pressed={selected} onClick={onClick as never} disabled={disabled}
    icon={icon ? <span aria-hidden="true">{icon}</span> : undefined} aria-label={rest['aria-label']}>{children}</Button>;
}
export function Badge({ tone = 'neutral', children, icon, className }: { tone?: 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'info'; children: ReactNode; icon?: ReactNode; className?: string }) {
  return <Tag className={[TAG[tone], className].filter(Boolean).join(' ')} icon={icon ? <span aria-hidden="true">{icon}</span> : undefined}>{children}</Tag>;
}
