import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';

export interface ToastAction { label: string; onClick?: () => void; to?: string }
interface ToastItem { id: number; text: string; action?: ToastAction }
const Ctx = createContext<(t: { text: string; action?: ToastAction; ms?: number }) => void>(() => {});

/** Small friendly messages at the bottom ("✓ Added Amex Gold [Undo]"). Use: const toast = useToast(); toast({ text, action }). */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const seq = useRef(0);
  const nav = useNavigate();
  const close = useCallback((id: number) => setItems(xs => xs.filter(x => x.id !== id)), []);
  const show = useCallback((t: { text: string; action?: ToastAction; ms?: number }) => {
    const id = ++seq.current;
    setItems(xs => [...xs.slice(-1), { id, text: t.text, action: t.action }]);
    setTimeout(() => close(id), t.ms ?? 6000);
  }, [close]);
  const value = useMemo(() => show, [show]);
  return (
    <Ctx.Provider value={value}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map(t => (
          <div className="toast" key={t.id}>
            <span className="toast-text">{t.text}</span>
            <span className="toast-actions">
            {t.action && <button type="button" className="btn sm" onClick={() => { t.action!.onClick?.(); if (t.action!.to) nav(t.action!.to); close(t.id); }}>{t.action.label}</button>}
            <button type="button" className="x" aria-label="Close message" onClick={() => close(t.id)}>✕</button>
            </span>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
export const useToast = () => useContext(Ctx);
