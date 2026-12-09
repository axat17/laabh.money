import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { CornerDownLeft, Search } from 'lucide-react';
import { fuzzyScore } from '../lib/search';
import { cx } from './cx';
import { useFocusTrap } from './useFocusTrap';

export interface PaletteItem { id: string; group: string; label: string; hint?: string; icon?: ReactNode; keywords?: string; to: string }
const GROUP_ORDER = ['Pages', 'Your cards', 'What are you buying?', 'Stores', 'All cards'];

/** Rank items for a query, best first; empty query keeps the given order. Exported for tests. */
export function rankPalette(items: PaletteItem[], q: string, perGroup = 5): PaletteItem[] {
  const scored = q.trim()
    ? items.map(it => ({ it, s: Math.max(fuzzyScore(q, it.label) * 1.4, it.keywords ? fuzzyScore(q, it.keywords) : 0) })).filter(x => x.s > 0)
    : items.filter(it => it.group === 'Pages' || it.group === 'Your cards').map((it, i) => ({ it, s: -i }));
  scored.sort((a, b) => b.s - a.s);
  const count: Record<string, number> = {};
  const kept = scored.filter(x => (count[x.it.group] = (count[x.it.group] ?? 0) + 1) <= perGroup).map(x => x.it);
  const rank = (g: string) => { const i = GROUP_ORDER.indexOf(g); return i < 0 ? 99 : i; };
  return q.trim() ? kept.sort((a, b) => rank(a.group) - rank(b.group)) : kept.sort((a, b) => rank(a.group) - rank(b.group));
}

/**
 * ⌘K / Ctrl+K search: jump to a card, category, store or page.
 * <CommandPalette open={open} onClose={close} items={items} onSelect={item => navigate(item.to)} />
 */
export function CommandPalette({ open, onClose, items, onSelect }: { open: boolean; onClose: () => void; items: PaletteItem[]; onSelect: (item: PaletteItem) => void }) {
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  useFocusTrap(box, open, onClose, input);
  const results = useMemo(() => rankPalette(items, q), [items, q]);
  useEffect(() => setActive(0), [q]);
  useEffect(() => { if (!open) setQ(''); }, [open]);
  useEffect(() => { document.getElementById(`${id}-${active}`)?.scrollIntoView?.({ block: 'nearest' }); }, [active, id]);
  if (!open) return null;
  const choose = (it: PaletteItem) => { onSelect(it); onClose(); };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' && results.length) { e.preventDefault(); setActive(a => (a + 1) % results.length); }
    else if (e.key === 'ArrowUp' && results.length) { e.preventDefault(); setActive(a => (a - 1 + results.length) % results.length); }
    else if (e.key === 'Enter' && results[active]) { e.preventDefault(); choose(results[active]); }
  };
  let lastGroup = '';
  return createPortal(
    <div className="ui-sheet-layer v-palette">
      <div className="ui-scrim" onClick={onClose} aria-hidden="true" />
      <div ref={box} className="ui-palette" role="dialog" aria-modal="true" aria-label="Search PerkPilot">
        <div className="ui-palette-field">
          <Search size={20} aria-hidden="true" />
          <input ref={input} type="text" role="combobox" aria-label="Search cards, stores and pages" placeholder="Search cards, stores, pages…" value={q}
            aria-expanded="true" aria-controls={id + '-list'} aria-autocomplete="list" aria-activedescendant={results[active] ? `${id}-${active}` : undefined}
            onChange={e => setQ(e.target.value)} onKeyDown={onKey} autoComplete="off" spellCheck={false} />
          <kbd className="ui-kbd">Esc</kbd>
        </div>
        <div role="listbox" id={id + '-list'} aria-label="Results" className="ui-palette-list">
          {results.map((it, i) => {
            const head = it.group !== lastGroup ? (lastGroup = it.group) : null;
            return (
              <div key={it.id} role="presentation">
                {head && <div className="ui-palette-group" role="presentation">{head}</div>}
                <div id={`${id}-${i}`} role="option" aria-selected={i === active} className={cx('ui-palette-opt', i === active && 'is-active')}
                  onMouseMove={() => setActive(i)} onMouseDown={e => e.preventDefault()} onClick={() => choose(it)}>
                  {it.icon && <span className="ui-palette-icon" aria-hidden="true">{it.icon}</span>}
                  <span className="grow"><span className="ui-palette-label">{it.label}</span>{it.hint && <span className="ui-palette-hint">{it.hint}</span>}</span>
                  {i === active && <CornerDownLeft size={16} aria-hidden="true" className="ui-palette-enter" />}
                </div>
              </div>
            );
          })}
          {results.length === 0 && <p className="ui-palette-empty">Nothing found for “{q}”. Try a card name, a store, or “groceries”.</p>}
        </div>
      </div>
    </div>,
    document.body,
  );
}
