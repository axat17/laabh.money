import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cx } from './cx';
import { useFocusTrap } from './useFocusTrap';

export interface SheetProps {
  open: boolean; onClose: () => void; title: ReactNode; description?: ReactNode; children?: ReactNode; footer?: ReactNode;
  /** 'auto' = bottom sheet on phones, centered dialog on bigger screens. */
  variant?: 'auto' | 'dialog' | 'sheet'; size?: 'sm' | 'md' | 'lg'; hideClose?: boolean; initialFocus?: RefObject<HTMLElement | null>;
  /** Accessible role. Use 'alertdialog' for "are you sure?" confirmations. */
  role?: 'dialog' | 'alertdialog';
}

/** Modal bottom sheet / dialog: focus trap, Esc closes, click on the dim background closes, swipe down closes on phones. */
export function Sheet({ open, onClose, title, description, children, footer, variant = 'auto', size = 'md', hideClose, initialFocus, role = 'dialog' }: SheetProps) {
  const box = useRef<HTMLDivElement>(null);
  const id = useId();
  const [drag, setDrag] = useState(0);
  const start = useRef<number | null>(null);
  useFocusTrap(box, open, onClose, initialFocus);
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [open]);
  if (!open) return null;
  const onDown = (e: React.PointerEvent) => { if (e.pointerType !== 'mouse') { start.current = e.clientY; (e.target as HTMLElement).setPointerCapture?.(e.pointerId); } };
  const onMove = (e: React.PointerEvent) => { if (start.current !== null) setDrag(Math.max(0, e.clientY - start.current)); };
  const onUp = () => { if (start.current === null) return; start.current = null; if (drag > 90) onClose(); setDrag(0); };
  return createPortal(
    <div className={cx('ui-sheet-layer', `v-${variant}`)}>
      <div className="ui-scrim" onClick={onClose} aria-hidden="true" />
      <div ref={box} className={cx('ui-sheet', `size-${size}`, drag > 0 && 'is-dragging')} role={role} aria-modal="true" aria-labelledby={id + 't'} aria-describedby={description ? id + 'd' : undefined}
        style={drag ? { transform: `translateY(${drag}px)` } : undefined} tabIndex={-1}>
        <div className="ui-sheet-grab" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} aria-hidden="true"><span /></div>
        <div className="ui-sheet-head">
          <h2 id={id + 't'} className="ui-sheet-title">{title}</h2>
          {!hideClose && <button type="button" className="ui-iconbtn is-ghost" aria-label="Close" onClick={onClose}><X size={20} aria-hidden="true" /></button>}
        </div>
        {description && <p id={id + 'd'} className="ui-sheet-desc">{description}</p>}
        <div className="ui-sheet-body">{children}</div>
        {footer && <div className="ui-sheet-foot">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
/** Alias: a centered dialog everywhere. */
export const Dialog = (p: Omit<SheetProps, 'variant'>) => <Sheet {...p} variant="dialog" />;
