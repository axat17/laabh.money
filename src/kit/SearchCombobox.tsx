// Search box with a results list (ARIA combobox pattern) on antd Input + a virtual list.
// Enter picks the highlighted result (the first one unless arrows moved it). Esc closes. Tap picks.
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Input, type InputRef } from 'antd';
import { Search } from 'lucide-react';
import { VirtualList, type VirtualListHandle } from './VirtualList';

export interface SearchComboboxProps<T> {
  label: ReactNode;
  /** Hide the label visually (still read by screen readers). */
  hideLabel?: boolean;
  labelClassName?: string;
  placeholder?: string;
  hint?: ReactNode;
  search: (q: string) => readonly T[];
  getKey: (item: T) => string;
  /** One line used for the screen-reader name of an option. */
  getText: (item: T) => string;
  renderOption: (item: T, state: { active: boolean; selected: boolean }) => ReactNode;
  onSelect: (item: T, how: 'click' | 'keyboard') => void;
  isSelected?: (item: T) => boolean;
  listLabel: string;
  emptyText?: ReactNode;
  /** "12 stores found" */
  countText?: (n: number) => string;
  /** Keep the list open after picking (adding several cards in a row). */
  stayOpen?: boolean;
  /** Clear the text after picking. */
  clearOnSelect?: boolean;
  debounceMs?: number;
  rowHeight?: number;
  visibleRows?: number;
  /** Most results to keep (the list is virtual, so this can be large). */
  limit?: number;
  size?: 'middle' | 'large';
  className?: string;
  id?: string;
  autoFocus?: boolean;
}

export function SearchCombobox<T>({
  label, hideLabel, labelClassName, placeholder, hint, search, getKey, getText, renderOption, onSelect, isSelected, listLabel, emptyText,
  countText, stayOpen = false, clearOnSelect = false, debounceMs = 0, rowHeight = 64, visibleRows = 6, limit = 400, size = 'large', className, id, autoFocus,
}: SearchComboboxProps<T>) {
  const uid = useId();
  const inputId = id ?? `cb-${uid}`;
  const listId = `${inputId}-list`;
  const hintId = `${inputId}-hint`;
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef<InputRef>(null);
  const list = useRef<VirtualListHandle>(null);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!debounceMs || text === '') { setQ(text); return; }
    const h = setTimeout(() => setQ(text), debounceMs);
    return () => clearTimeout(h);
  }, [text, debounceMs]);
  const results = useMemo(() => (q.trim() ? search(q).slice(0, limit) : []), [q, search, limit]);
  useEffect(() => { setActive(0); }, [results]);
  useEffect(() => { list.current?.scrollToIndex(active); }, [active]);
  const shown = open && q.trim().length > 0;

  const pick = useCallback((item: T, how: 'click' | 'keyboard') => {
    onSelect(item, how);
    if (clearOnSelect) { setText(''); setQ(''); }
    if (!stayOpen) setOpen(false);
    input.current?.focus();
  }, [onSelect, clearOnSelect, stayOpen]);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive(a => Math.min(results.length - 1, a + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(0, a - 1)); }
    else if (e.key === 'Home' && shown) { setActive(0); }
    else if (e.key === 'End' && shown) { setActive(Math.max(0, results.length - 1)); }
    else if (e.key === 'Enter') {
      // Enter adds the first match (or the one the arrows moved to) — even before the list has painted.
      const now = text.trim() && q !== text ? search(text) : results;
      const item = now[q !== text ? 0 : active] ?? now[0];
      if (item) { e.preventDefault(); setOpen(true); pick(item, 'keyboard'); }
    } else if (e.key === 'Escape') {
      if (shown) { e.preventDefault(); e.stopPropagation(); setOpen(false); } else if (text) { setText(''); setQ(''); }
    }
  };

  // Close when focus leaves the whole widget.
  const onBlur = (e: React.FocusEvent) => { if (!wrap.current?.contains(e.relatedTarget as Node)) setOpen(false); };
  const activeId = shown && results.length ? `${listId}-o${active}` : undefined;

  return (
    <div className={`pp-combo${className ? ' ' + className : ''}`} ref={wrap} onBlur={onBlur}>
      <label htmlFor={inputId} className={hideLabel ? 'sr-only' : labelClassName ?? 'pp-field-label'}>{label}</label>
      {hint && <p id={hintId} className="pp-field-hint">{hint}</p>}
      <div className="pp-combo-anchor">
        <Input
          ref={input} id={inputId} size={size} value={text} placeholder={placeholder} autoComplete="off" spellCheck={false} autoFocus={autoFocus}
          prefix={<Search size={20} aria-hidden="true" className="pp-combo-icon" />} allowClear
          role="combobox" aria-autocomplete="list" aria-expanded={shown} aria-controls={listId} aria-activedescendant={activeId}
          aria-describedby={hint ? hintId : undefined} type="search" enterKeyHint="search"
          onChange={e => { setText(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onKeyDown={onKey}
        />
        <div className="pp-combo-pop" hidden={!shown}>
          {results.length > 0 ? (
            <VirtualList<T>
              ref={list} id={listId} role="listbox" aria-label={listLabel} tabIndex={-1} className="pp-combo-list"
              items={results} rowHeight={rowHeight} maxHeight={rowHeight * visibleRows + rowHeight / 2}
              renderRow={(item, i, style) => {
                const sel = !!isSelected?.(item);
                return (
                  <div key={getKey(item)} id={`${listId}-o${i}`} role="option" aria-selected={i === active} aria-setsize={results.length} aria-posinset={i + 1}
                    aria-label={`${getText(item)}${isSelected ? (sel ? ', added' : '') : ''}`}
                    className={`pp-combo-opt${i === active ? ' is-active' : ''}${sel ? ' is-selected' : ''}`} style={style}
                    onMouseDown={e => e.preventDefault()} onMouseMove={() => i !== active && setActive(i)} onClick={() => pick(item, 'click')}>
                    {renderOption(item, { active: i === active, selected: sel })}
                  </div>
                );
              }} />
          ) : (
            <div id={listId} className="pp-combo-empty">{q !== text ? null : <p>{emptyText ?? 'No matches.'}</p>}</div>
          )}
        </div>
        <span className="sr-only" role="status" aria-live="polite">{shown && q === text ? (countText ? countText(results.length) : `${results.length} results`) : ''}</span>
      </div>
    </div>
  );
}
