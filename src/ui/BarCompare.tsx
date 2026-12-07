import type { ReactNode } from 'react';
import { cx } from './cx';

export interface BarRow { id: string; label: ReactNode; value: number; lead?: ReactNode; highlight?: boolean; note?: ReactNode }
/**
 * Horizontal bars for "$ back per $100" comparisons. Bars scale to the biggest value. The number is always shown as text.
 * <BarCompare label="Your cards for groceries" rows={[{ id, label: 'Amex Gold', value: 4, highlight: true }]} format={v => `$${v}`} />
 */
export function BarCompare({ rows, format, label, max }: { rows: BarRow[]; format: (v: number) => string; label: string; max?: number }) {
  const top = max ?? Math.max(...rows.map(r => r.value), 0.0001);
  return (
    <ul className="ui-bars" aria-label={label}>
      {rows.map(r => (
        <li key={r.id} className={cx('ui-bar-row', r.highlight && 'is-best')}>
          {r.lead && <span className="ui-bar-lead" aria-hidden="true">{r.lead}</span>}
          <div className="ui-bar-main">
            <div className="ui-bar-top"><span className="ui-bar-label">{r.label}</span><span className="ui-bar-value num">{format(r.value)}</span></div>
            <div className="ui-bar-track" aria-hidden="true"><i style={{ width: `${Math.max(2, (r.value / top) * 100)}%` }} /></div>
            {r.note && <div className="ui-bar-note">{r.note}</div>}
          </div>
        </li>
      ))}
    </ul>
  );
}
