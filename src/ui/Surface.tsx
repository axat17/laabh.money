import type { ElementType, HTMLAttributes, ReactNode, Ref } from 'react';
import { useId } from 'react';
import { cx } from './cx';

export interface SurfaceProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  as?: ElementType; title?: ReactNode; titleAs?: 'h2' | 'h3'; description?: ReactNode; action?: ReactNode; footer?: ReactNode;
  tone?: 'default' | 'brand' | 'accent' | 'sunken' | 'hero'; padding?: 'sm' | 'md' | 'lg' | 'none'; interactive?: boolean;
  /** React 19: refs are plain props. */
  ref?: Ref<HTMLElement>;
}
/** The basic card. Header (title + description + action) and footer slots are optional.
 *  <Surface title="Coming up" action={<Link…>See all</Link>} footer={…}>…</Surface>  — a titled Surface is a labelled region. */
export function Surface({ as: As = 'section', title, titleAs: H = 'h2', description, action, footer, tone = 'default', padding = 'md', interactive, className, children, ...rest }: SurfaceProps) {
  const id = useId();
  return (
    <As className={cx('ui-surface', `tone-${tone}`, `pad-${padding}`, interactive && 'is-interactive', className)} aria-labelledby={title && As === 'section' ? id : undefined} {...rest}>
      {(title || action) && (
        <div className="ui-surface-head">
          <div className="grow">
            {title && <H id={id} className="ui-surface-title">{title}</H>}
            {description && <p className="ui-surface-desc">{description}</p>}
          </div>
          {action && <div className="ui-surface-action">{action}</div>}
        </div>
      )}
      {children}
      {footer && <div className="ui-surface-foot">{footer}</div>}
    </As>
  );
}

/** Big number with a plain label (`inline` = label left, number right — for lists). <Stat label="Used this year" value="$240" helper="of $1,200" delta={{ value: '+$30', tone: 'up' }} /> */
export function Stat({ label, value, helper, delta, icon, inline, className }: { inline?: boolean; label: ReactNode; value: ReactNode; helper?: ReactNode; delta?: { value: ReactNode; tone?: 'up' | 'down' | 'neutral' }; icon?: ReactNode; className?: string }) {
  return (
    <div className={cx('ui-stat', inline && 'is-inline', className)}>
      <div className="ui-stat-label">{icon && <span aria-hidden="true" className="ui-stat-icon">{icon}</span>}{label}</div>
      <div className="ui-stat-value num">{value}{delta && <span className={cx('ui-stat-delta', `is-${delta.tone ?? 'neutral'}`)}>{delta.value}</span>}</div>
      {helper && <div className="ui-stat-helper">{helper}</div>}
    </div>
  );
}
