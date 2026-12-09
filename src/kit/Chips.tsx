import { Button } from 'antd';

/**
 * Filter chips: a row of toggle buttons (aria-pressed) that scrolls sideways on phones. 44px tall.
 *   <ChipGroup label="Show free money from" value={only} onChange={setOnly} allLabel="All cards" options={[{ value: id, label: 'Amex Gold' }]} />
 */
export function ChipGroup<V extends string>({ label, value, onChange, options, allLabel, className, multi }: {
  label: string; value: V | null; onChange: (v: V | null) => void; options: { value: V; label: string }[]; allLabel?: string; className?: string;
  /** Tapping the selected chip again clears it (back to "all"). */ multi?: boolean;
}) {
  return (
    <div className={`pp-chips${className ? ' ' + className : ''}`} role="group" aria-label={label}>
      {allLabel && <Button className="pp-chipbtn" aria-pressed={value === null} onClick={() => onChange(null)}>{allLabel}</Button>}
      {options.map(o => <Button key={o.value} className="pp-chipbtn" aria-pressed={value === o.value} onClick={() => onChange(value === o.value && (multi || allLabel) ? null : o.value)}>{o.label}</Button>)}
    </div>
  );
}
