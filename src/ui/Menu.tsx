import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { MoreHorizontal } from 'lucide-react';
import { cx } from './cx';

export interface MenuItem { label: string; icon?: ReactNode; onSelect?: () => void; to?: string; tone?: 'default' | 'danger' }
/**
 * Overflow "⋯" menu. The trigger's accessible name is `label` (e.g. "More options for Amex Gold").
 * Arrow keys move, Enter/Space choose, Esc closes and returns focus. Rendered in a portal so scroll areas don't clip it.
 * <Menu label="More options for Amex Gold" items={[{ label: 'See details', to: '/card/amex-gold' }, { label: 'Remove', tone: 'danger', onSelect }]} />
 */
export function Menu({ label, items, icon, align = 'end', triggerClassName }: { label: string; items: MenuItem[]; icon?: ReactNode; align?: 'start' | 'end'; triggerClassName?: string }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const id = useId();
  const nav = useNavigate();
  const close = useCallback((refocus = true) => { setOpen(false); if (refocus) btn.current?.focus(); }, []);
  const place = useCallback(() => {
    const r = btn.current?.getBoundingClientRect(); if (!r) return;
    const w = list.current?.offsetWidth ?? 200, h = list.current?.offsetHeight ?? 120;
    let left = align === 'end' ? r.right - w : r.left;
    left = Math.max(8, Math.min(left, window.innerWidth - w - 8));
    const below = r.bottom + 6, top = below + h > window.innerHeight - 8 && r.top - h - 6 > 8 ? r.top - h - 6 : below;
    setPos({ top, left });
  }, [align]);
  useLayoutEffect(() => { if (open) { place(); list.current?.querySelector<HTMLElement>('[role=menuitem]')?.focus(); } }, [open, place]);
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: PointerEvent) => { if (!list.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) close(false); };
    const follow = () => place(); // stay attached to the button while the page scrolls
    document.addEventListener('pointerdown', onDoc);
    window.addEventListener('resize', follow);
    window.addEventListener('scroll', follow, true);
    return () => { document.removeEventListener('pointerdown', onDoc); window.removeEventListener('resize', follow); window.removeEventListener('scroll', follow, true); };
  }, [open, close, place]);
  const choose = (it: MenuItem) => { close(); it.onSelect?.(); if (it.to) nav(it.to); };
  const onKey = (e: React.KeyboardEvent) => {
    const els = [...(list.current?.querySelectorAll<HTMLElement>('[role=menuitem]') ?? [])];
    const i = els.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); els[(i + 1) % els.length]?.focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); els[(i - 1 + els.length) % els.length]?.focus(); }
    else if (e.key === 'Home') { e.preventDefault(); els[0]?.focus(); }
    else if (e.key === 'End') { e.preventDefault(); els[els.length - 1]?.focus(); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    else if (e.key === 'Tab') close(false);
  };
  return (
    <>
      <button ref={btn} type="button" className={cx('ui-iconbtn is-ghost', triggerClassName)} aria-label={label} aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined}
        onClick={() => setOpen(o => !o)} onKeyDown={e => { if (e.key === 'ArrowDown' && !open) { e.preventDefault(); setOpen(true); } }}>
        <span aria-hidden="true">{icon ?? <MoreHorizontal size={20} />}</span>
      </button>
      {open && createPortal(
        <div ref={list} id={id} role="menu" aria-label={label} className="ui-menu" style={pos ? { top: pos.top, left: pos.left } : { visibility: 'hidden', top: 0, left: 0 }} onKeyDown={onKey}>
          {items.map(it => (
            <button key={it.label} type="button" role="menuitem" tabIndex={-1} className={cx('ui-menu-item', it.tone === 'danger' && 'is-danger')} onClick={() => choose(it)}>
              {it.icon && <span aria-hidden="true" className="ui-menu-icon">{it.icon}</span>}{it.label}
            </button>
          ))}
        </div>, document.body)}
    </>
  );
}
