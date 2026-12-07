import type { ReactNode } from 'react';
import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react';
import { cx } from './cx';

const ICONS = { info: Info, warning: TriangleAlert, success: CircleCheck, danger: CircleAlert };
/**
 * A soft note with an icon: caveats ("Good to know"), warnings, good news.
 * <Callout tone="info" title="Good to know"><ul>…</ul></Callout>
 */
export function Callout({ tone = 'info', title, children, icon, role, className, action }: {
  tone?: 'info' | 'warning' | 'success' | 'danger'; title?: ReactNode; children?: ReactNode; icon?: ReactNode;
  role?: 'status' | 'alert' | 'note'; className?: string; action?: ReactNode;
}) {
  const Icon = ICONS[tone];
  return (
    <div className={cx('ui-callout', `tone-${tone}`, className)} role={role}>
      <span className="ui-callout-icon" aria-hidden="true">{icon ?? <Icon size={20} />}</span>
      <div className="ui-callout-body">
        {title && <p className="ui-callout-title">{title}</p>}
        {children}
        {action && <div className="ui-callout-action">{action}</div>}
      </div>
    </div>
  );
}
