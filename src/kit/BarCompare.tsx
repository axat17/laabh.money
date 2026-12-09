import type { ReactNode } from 'react';

export interface BarRow { id: string; label: ReactNode; value: number; lead?: ReactNode; highlight?: boolean; note?: ReactNode }
/**
 * Horizontal bars for "$ back per $100" comparisons. Bars scale to the biggest value; the number is always shown as text.
 *   <BarCompare label="Your cards for groceries" rows={[{ id, label: 'Amex Gold', value: 4, highlight: true }]} format={v => `$${v}`} />
 */
export function BarCompare({ rows, format, label, max }: { rows: BarRow[]; format: (v: number) => string; label: string; max?: number }) {
  const top = max ?? Math.max(...rows.map(r => r.value), 0.0001);
  return (
    <ul className="pp-bars" aria-label={label}>
      {rows.map(r => (
        <li key={r.id} className={`pp-bar${r.highlight ? ' is-best' : ''}`}>
          {r.lead && <span className="pp-bar-lead" aria-hidden="true">{r.lead}</span>}
          <div className="pp-bar-main">
            <div className="pp-bar-top"><span className="pp-bar-label">{r.label}</span><span className="pp-bar-value num">{format(r.value)}</span></div>
            <div className="pp-bar-track" aria-hidden="true"><i style={{ width: `${Math.max(2, (r.value / top) * 100)}%` }} /></div>
            {r.note && <div className="pp-bar-note">{r.note}</div>}
          </div>
        </li>
      ))}
    </ul>
  );
}
