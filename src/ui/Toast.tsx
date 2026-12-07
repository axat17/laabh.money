import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Info, X } from 'lucide-react';
import { cx } from './cx';

export interface ToastAction { label: string; onClick?: () => void; to?: string }
export interface ToastInput { text: string; action?: ToastAction; ms?: number; tone?: 'default' | 'success' }
interface ToastItem extends ToastInput { id: number }
type Show = (t: ToastInput) => void;
const Ctx = createContext<Show>(() => {});
export const MAX_TOASTS = 3;

function ToastView({ t, onClose }: { t: ToastItem; onClose: (id: number) => void }) {
  const nav = useNavigate();
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused) return;
    const h = setTimeout(() => onClose(t.id), t.ms ?? 6000);
    return () => clearTimeout(h);
  }, [paused, t.id, t.ms, onClose]);
  const Icon = t.tone === 'success' ? Check : Info;
  return (
    <div className={cx('toast', t.tone === 'success' && 'is-success')} onPointerEnter={() => setPaused(true)} onPointerLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      <span className="toast-icon" aria-hidden="true"><Icon size={16} strokeWidth={2.5} /></span>
      <span className="toast-text">{t.text}</span>
      <span className="toast-actions">
        {t.action && <button type="button" className="toast-btn" onClick={() => { t.action!.onClick?.(); if (t.action!.to) nav(t.action!.to); onClose(t.id); }}>{t.action.label}</button>}
        <button type="button" className="x" aria-label="Close message" onClick={() => onClose(t.id)}><X size={18} aria-hidden="true" /></button>
      </span>
    </div>
  );
}

/**
 * Stacked messages that sit above the tab bar (and above a sticky "Done" button).
 *   const toast = useToast(); toast({ text: 'Removed Amex Gold', tone: 'success', action: { label: 'Undo', onClick } });
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const seq = useRef(0);
  const close = useCallback((id: number) => setItems(xs => xs.filter(x => x.id !== id)), []);
  const show = useCallback<Show>(t => { const id = ++seq.current; setItems(xs => [...xs.slice(-(MAX_TOASTS - 1)), { ...t, id }]); }, []);
  const value = useMemo(() => show, [show]);
  return (
    <Ctx.Provider value={value}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map(t => <ToastView key={t.id} t={t} onClose={close} />)}
      </div>
    </Ctx.Provider>
  );
}
export const useToast = () => useContext(Ctx);
