// Compatibility layer over the kit Panel (src/kit/Panel.tsx).
import type { ElementType, HTMLAttributes, ReactNode, Ref } from 'react';
import { Panel } from '../kit/Panel';
import { cx } from './cx';

export interface SurfaceProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  as?: ElementType; title?: ReactNode; titleAs?: 'h2' | 'h3'; description?: ReactNode; action?: ReactNode; footer?: ReactNode;
  tone?: 'default' | 'brand' | 'accent' | 'sunken' | 'hero'; padding?: 'sm' | 'md' | 'lg' | 'none'; interactive?: boolean;
  ref?: Ref<HTMLElement>;
}
const TONE = { default: 'default', brand: 'gold', accent: 'gold', sunken: 'soft', hero: 'velvet' } as const;
export function Surface({ as, title, titleAs, description, action, footer, tone = 'default', padding = 'md', interactive, className, ref, ...rest }: SurfaceProps) {
  return (
    <Panel ref={ref as never} as={(as as 'section') ?? 'section'} title={title} titleAs={titleAs} description={description} extra={action} footer={footer}
      tone={TONE[tone]} padding={padding === 'sm' ? 'md' : padding} className={cx(interactive && 'is-interactive', className)} {...rest} />
  );
}

/** Big number with a plain label. */
export function Stat({ label, value, helper, delta, icon, inline, className }: { inline?: boolean; label: ReactNode; value: ReactNode; helper?: ReactNode; delta?: { value: ReactNode; tone?: 'up' | 'down' | 'neutral' }; icon?: ReactNode; className?: string }) {
  return (
    <div className={cx('ui-stat', inline && 'is-inline', className)}>
      <div className="ui-stat-label">{icon && <span aria-hidden="true" className="ui-stat-icon">{icon}</span>}{label}</div>
      <div className="ui-stat-value num">{value}{delta && <span className={cx('ui-stat-delta', `is-${delta.tone ?? 'neutral'}`)}>{delta.value}</span>}</div>
      {helper && <div className="ui-stat-helper">{helper}</div>}
    </div>
  );
}
