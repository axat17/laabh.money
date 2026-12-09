// A search box with a pick-list under it (WAI-ARIA combobox, list autocomplete). Used for "Which cards do you have?" and store search.
// Enter picks the highlighted (first) match; arrows move; Esc closes. The list is capped by the caller, so it stays fast on any phone.
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Input } from './kit';
import { cn } from '@/lib/utils';

export interface ComboOption { id: string; label: ReactNode; text?: string }

export function Combobox({ id, value, onValueChange, options, onPick, placeholder, prefix, notFound, 'aria-describedby': describedBy, 'aria-label': ariaLabel, className, inputClassName, onEnterEmpty, enterKeyHint, openOnFocus, invalid }: {
  id?: string; value: string; onValueChange: (v: string) => void; options: ComboOption[]; onPick: (id: string) => void; placeholder?: string; prefix?: ReactNode;
  notFound?: ReactNode; 'aria-describedby'?: string; 'aria-label'?: string; className?: string; inputClassName?: string; onEnterEmpty?: () => void; enterKeyHint?: 'search' | 'go' | 'done'; openOnFocus?: boolean; invalid?: boolean;
}) {
  const auto = useId();
  const listId = `${id ?? auto}-list`;
  const [focus, setFocus] = useState(false);
  const [active, setActive] = useState(0);
  const ref = useRef<HTMLUListElement>(null);
  const open = focus && (openOnFocus || value.trim().length > 0);
  useEffect(() => { setActive(0); }, [options]);
  useEffect(() => { if (open) ref.current?.children[active]?.scrollIntoView?.({ block: 'nearest' }); }, [active, open]);
  const pick = (i: number) => { const o = options[i]; if (o) onPick(o.id); };
  return (
    <div className={cn('relative w-full', className)}>
      <Input id={id} value={value} prefix={prefix} placeholder={placeholder} allowClear autoComplete="off" spellCheck={false} className={inputClassName} enterKeyHint={enterKeyHint}
        role="combobox" aria-expanded={open && options.length > 0} aria-controls={listId} aria-autocomplete="list" aria-describedby={describedBy} aria-label={ariaLabel} aria-invalid={invalid || undefined}
        aria-activedescendant={open && options.length ? `${listId}-${active}` : undefined}
        onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
        onChange={e => onValueChange(e.target.value)}
        onKeyDown={e => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => Math.min(options.length - 1, a + 1)); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(0, a - 1)); }
          else if (e.key === 'Enter') { if (open && options.length) { e.preventDefault(); pick(active); } else if (onEnterEmpty) { e.preventDefault(); onEnterEmpty(); } }
          else if (e.key === 'Escape' && open) { e.stopPropagation(); setFocus(false); }
        }} />
      {open && options.length > 0 && (
        <ul ref={ref} id={listId} role="listbox" data-combobox="" aria-label="Matches" className="absolute inset-x-0 top-full z-40 mt-1 max-h-80 overflow-y-auto rounded-xl border bg-popover p-1 text-popover-foreground shadow-lg">
          {options.map((o, i) => (
            <li key={o.id} id={`${listId}-${i}`} role="option" aria-selected={i === active} onMouseDown={e => e.preventDefault()} onMouseMove={() => i !== active && setActive(i)} onClick={() => pick(i)}
              className={cn('min-h-11 cursor-pointer rounded-lg px-2 py-1.5', i === active && 'bg-accent')}>{o.label}</li>
          ))}
        </ul>
      )}
      {open && options.length === 0 && notFound && <div role="status" className="absolute inset-x-0 top-full z-40 mt-1 rounded-xl border bg-popover p-3 text-sm text-muted-foreground shadow-lg">{notFound}</div>}
    </div>
  );
}
