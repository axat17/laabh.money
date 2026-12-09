// Toasts with an optional action (Undo, "Make a backup"), built on antd notification.
//   const toast = useToast(); toast({ text: 'Added Amex Gold', tone: 'success', action: { label: 'Undo', onClick } });
// Sits above the phone tab bar; max 3 at once; pauses on hover; announced politely to screen readers.
import { createContext, useCallback, useContext, useMemo, useRef, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, notification } from 'antd';
import { Check, Info } from 'lucide-react';

export interface ToastAction { label: string; onClick?: () => void; to?: string }
export interface ToastInput { text: ReactNode; action?: ToastAction; ms?: number; tone?: 'default' | 'success' | 'error' | 'info' }
type Show = (t: ToastInput) => void;
const Ctx = createContext<Show>(() => {});
export const MAX_TOASTS = 3;
/** Bottom offset: above the tab bar on phones/tablets, near the corner on desktop. */
export const toastBottom = (width: number) => (width < 1024 ? 68 + 20 : 28);

export function ToastProvider({ children }: { children: ReactNode }) {
  const bottom = typeof window === 'undefined' ? 28 : toastBottom(window.innerWidth);
  const [api, holder] = notification.useNotification({ placement: 'bottom', bottom, maxCount: MAX_TOASTS, stack: false, showProgress: false });
  const nav = useNavigate();
  const seq = useRef(0);
  const show = useCallback<Show>(t => {
    const key = `toast-${++seq.current}`;
    const act = t.action;
    api.open({
      key, role: 'status', className: `toast${t.tone === 'success' ? ' is-success' : ''}`,
      title: <span className="toast-text">{t.text}</span>,
      icon: <span className="toast-icon" aria-hidden="true">{t.tone === 'success' ? <Check size={16} strokeWidth={2.5} /> : <Info size={16} strokeWidth={2.5} />}</span>,
      duration: (t.ms ?? 6000) / 1000, pauseOnHover: true,
      actions: act ? (
        <Button type="text" className="toast-action" onClick={() => { act.onClick?.(); if (act.to) nav(act.to); api.destroy(key); }}>{act.label}</Button>
      ) : undefined,
    });
  }, [api, nav]);
  const value = useMemo(() => show, [show]);
  return <Ctx.Provider value={value}>{children}{holder}</Ctx.Provider>;
}
export const useToast = () => useContext(Ctx);
