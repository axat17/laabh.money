import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Info } from 'lucide-react';

/**
 * Small "i" button that shows a short explanation on hover, focus or tap (Esc / tap outside hides it).
 * Never the only place important info lives. <Tooltip label="What does this mean?">We count each point as about 1¢.</Tooltip>
 */
export function Tooltip({ label, children, icon }: { label: string; children: ReactNode; icon?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const wrap = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const off = (e: PointerEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', off); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', off); document.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <span ref={wrap} className="ui-tooltip" onPointerEnter={e => e.pointerType === 'mouse' && setOpen(true)} onPointerLeave={e => e.pointerType === 'mouse' && setOpen(false)}>
      <button type="button" className="ui-iconbtn is-ghost is-sm" aria-label={label} aria-expanded={open} aria-describedby={open ? id : undefined}
        onClick={() => setOpen(o => !o)} onFocus={() => setOpen(true)} onBlur={() => setOpen(false)}>
        <span aria-hidden="true">{icon ?? <Info size={16} />}</span>
      </button>
      {open && <span role="tooltip" id={id} className="ui-tooltip-bubble">{children}</span>}
    </span>
  );
}
