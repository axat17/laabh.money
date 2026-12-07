import type { ReactNode } from 'react';
import { cx } from './cx';

export interface TimelineItem { id: string; when: ReactNode; title: ReactNode; meta?: ReactNode; icon?: ReactNode; tone?: 'default' | 'soon' | 'done'; aside?: ReactNode }
/** Vertical list of dated things, joined by a line. Used for "Coming up". */
export function Timeline({ items, label }: { items: TimelineItem[]; label: string }) {
  return (
    <ol className="ui-timeline" aria-label={label}>
      {items.map(i => (
        <li key={i.id} className={cx('ui-tl-item', i.tone && `is-${i.tone}`)}>
          <span className="ui-tl-dot" aria-hidden="true">{i.icon}</span>
          <div className="ui-tl-body">
            <div className="ui-tl-when">{i.when}</div>
            <div className="ui-tl-title">{i.title}</div>
            {i.meta && <div className="ui-tl-meta">{i.meta}</div>}
          </div>
          {i.aside && <div className="ui-tl-aside">{i.aside}</div>}
        </li>
      ))}
    </ol>
  );
}
