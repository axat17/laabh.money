import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Search } from 'lucide-react';
import { cx } from './cx';

export interface ComboboxProps<T> {
  label: string; placeholder?: string; hint?: string;
  /** Results for a query (already ranked). */
  search: (q: string) => T[];
  getKey: (item: T) => string;
  renderOption: (item: T, state: { active: boolean; selected: boolean }) => ReactNode;
  onSelect: (item: T, how: 'pointer' | 'keyboard') => void;
  isSelected?: (item: T) => boolean;
  /** Accessible name of the results list, e.g. "Matching cards". */
  listLabel: string;
  emptyText?: ReactNode;
  /** Shown when the box is empty and focused (e.g. recent picks). */
  recent?: T[]; recentLabel?: string;
  size?: 'md' | 'lg'; max?: number; labelClassName?: string;
}

/**
 * Search box with a results list (ARIA 1.2 combobox). ↑/↓ move, Enter picks, Esc clears.
 * The list stays open after a pick so people can add several things in a row.
 */
export function Combobox<T>({ label, placeholder, hint, search, getKey, renderOption, onSelect, isSelected, listLabel, emptyText = 'Nothing matches. Try fewer letters.', recent, recentLabel = 'Recent picks', size = 'lg', max = 6, labelClassName }: ComboboxProps<T>) {
  const id = useId();
  const [q, setQ] = useState('');
  const [focused, setFocused] = useState(false);
  const [active, setActive] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const typed = q.trim().length > 0;
  const showingRecent = !typed && focused && !!recent?.length;
  const results = useMemo(() => (typed ? search(q).slice(0, max) : showingRecent ? recent!.slice(0, max) : []), [typed, q, search, max, showingRecent, recent]);
  const open = typed || showingRecent;
  useEffect(() => setActive(0), [q]);
  const optId = (i: number) => `${id}-o-${i}`;
  const pick = (item: T, how: 'pointer' | 'keyboard') => onSelect(item, how);
  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' && results.length) { e.preventDefault(); setActive(a => (a + 1) % results.length); }
    else if (e.key === 'ArrowUp' && results.length) { e.preventDefault(); setActive(a => (a - 1 + results.length) % results.length); }
    else if (e.key === 'Enter' && open && results[active]) { e.preventDefault(); pick(results[active], 'keyboard'); }
    else if (e.key === 'Escape' && q) { e.preventDefault(); setQ(''); }
  };
  useEffect(() => { document.getElementById(optId(active))?.scrollIntoView?.({ block: 'nearest' }); }, [active]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={wrap} className={cx('ui-combo', `is-${size}`, open && 'is-open')}
      onFocus={() => setFocused(true)} onBlur={e => { if (!wrap.current?.contains(e.relatedTarget as Node)) setFocused(false); }}>
      <label className={labelClassName ?? 'field-label'} htmlFor={id}>{label}</label>
      <div className="ui-combo-field">
        <Search className="ui-combo-icon" size={size === 'lg' ? 22 : 18} aria-hidden="true" />
        <input id={id} type="search" role="combobox" autoComplete="off" spellCheck={false} placeholder={placeholder} value={q}
          aria-expanded={open} aria-controls={id + '-list'} aria-autocomplete="list" aria-activedescendant={open && results[active] ? optId(active) : undefined}
          aria-describedby={hint ? id + '-hint' : undefined} onChange={e => setQ(e.target.value)} onKeyDown={onKey} />
      </div>
      {hint && <p id={id + '-hint'} className="sr-only">{hint}</p>}
      <div className="ui-combo-pop" hidden={!open}>
        {showingRecent && <div className="ui-combo-group" aria-hidden="true">{recentLabel}</div>}
        <div role="listbox" id={id + '-list'} aria-label={showingRecent ? recentLabel : listLabel} className="ui-combo-list">
          {results.map((item, i) => {
            const selected = !!isSelected?.(item);
            return (
              <div key={getKey(item)} id={optId(i)} role="option" aria-selected={selected} className={cx('ui-combo-opt', i === active && 'is-active', selected && 'is-selected')}
                onMouseDown={e => e.preventDefault()} onMouseMove={() => setActive(i)} onClick={() => pick(item, 'pointer')}>
                {renderOption(item, { active: i === active, selected })}
              </div>
            );
          })}
        </div>
        {typed && results.length === 0 && <p className="ui-combo-empty">{emptyText}</p>}
      </div>
    </div>
  );
}
