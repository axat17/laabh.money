import { useId, useRef, type ReactNode } from 'react';
import { cx } from './cx';

/** Pick one of a few options (radio group look-alike). Arrow keys move. <SegmentedControl label="Show" value={v} onChange={setV} options={[{ value: 'm', label: 'This month' }]} /> */
export function SegmentedControl<T extends string>({ label, value, onChange, options, size = 'md' }: { label: string; value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[]; size?: 'sm' | 'md' }) {
  const ref = useRef<HTMLDivElement>(null);
  const move = (d: number) => {
    const i = options.findIndex(o => o.value === value), n = options[(i + d + options.length) % options.length];
    onChange(n.value);
    requestAnimationFrame(() => ref.current?.querySelector<HTMLElement>('[aria-checked=true]')?.focus());
  };
  return (
    <div ref={ref} className={cx('ui-segmented', size === 'sm' && 'is-sm')} role="radiogroup" aria-label={label}
      onKeyDown={e => { if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); move(1); } if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); move(-1); } }}>
      {options.map(o => (
        <button key={o.value} type="button" role="radio" aria-checked={o.value === value} tabIndex={o.value === value ? 0 : -1} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

/** Tabs with panels (ARIA tabs pattern). <Tabs label="Card facts" tabs={[{ id: 'earn', label: 'What it gives', content: … }]} /> */
export function Tabs({ label, tabs, value, onChange }: { label: string; tabs: { id: string; label: ReactNode; content: ReactNode }[]; value: string; onChange: (id: string) => void }) {
  const base = useId();
  const ref = useRef<HTMLDivElement>(null);
  const move = (d: number) => {
    const i = tabs.findIndex(t => t.id === value), n = tabs[(i + d + tabs.length) % tabs.length];
    onChange(n.id);
    requestAnimationFrame(() => ref.current?.querySelector<HTMLElement>('[aria-selected=true]')?.focus());
  };
  return (
    <div className="ui-tabs">
      <div ref={ref} role="tablist" aria-label={label} className="ui-tablist"
        onKeyDown={e => { if (e.key === 'ArrowRight') { e.preventDefault(); move(1); } if (e.key === 'ArrowLeft') { e.preventDefault(); move(-1); } }}>
        {tabs.map(t => (
          <button key={t.id} type="button" role="tab" id={`${base}-t-${t.id}`} aria-controls={`${base}-p-${t.id}`} aria-selected={t.id === value} tabIndex={t.id === value ? 0 : -1} onClick={() => onChange(t.id)}>{t.label}</button>
        ))}
      </div>
      {tabs.map(t => (
        <div key={t.id} role="tabpanel" id={`${base}-p-${t.id}`} aria-labelledby={`${base}-t-${t.id}`} hidden={t.id !== value} tabIndex={0} className="ui-tabpanel">{t.content}</div>
      ))}
    </div>
  );
}
