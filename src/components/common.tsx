// The few app-specific helpers pages share: Page, LinkButton, toasts and toggle chips.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button, type ButtonProps } from './kit';

/** A page: vertical stack with an 8px-grid rhythm. `narrow` keeps forms and lists readable on wide screens. */
export function Page({ children, narrow, className }: { children: ReactNode; narrow?: boolean; className?: string }) {
  return <div className={cn('flex flex-col gap-4 md:gap-6', narrow && 'max-w-[720px]', className)}>{children}</div>;
}

/** A Button that is a real link to an app route (HashRouter: href="#/route"). */
export function LinkButton({ to, ...rest }: Omit<ButtonProps, 'href'> & { to: string }) {
  return <Button {...rest} href={`#${to.startsWith('/') ? to : '/' + to}`} />;
}

/** Serif for the one headline per screen and for money numbers. */
export const serif = { fontFamily: 'var(--font-serif)', fontWeight: 600 } as const;
/** Champagne accent colour for text that sits on the navy answer panel. */
export const spark = { color: 'var(--panel-accent)' } as const;

// ---------------------------------------------------------------- toasts (with an optional action like Undo)
export interface ToastAction { label: string; onClick?: () => void; to?: string }
export interface ToastInput { text: ReactNode; action?: ToastAction; ms?: number; tone?: 'default' | 'success' | 'error' | 'info' }
type Show = (t: ToastInput) => void;
const Ctx = createContext<Show>(() => {});
export const MAX_TOASTS = 3;
interface Live extends ToastInput { key: number }

export function ToastProvider({ children }: { children: ReactNode }) {
  const [list, setList] = useState<Live[]>([]);
  const nav = useNavigate();
  const seq = useRef(0);
  const timers = useRef(new Map<number, number>());
  const drop = useCallback((key: number) => { window.clearTimeout(timers.current.get(key)); timers.current.delete(key); setList(l => l.filter(t => t.key !== key)); }, []);
  const show = useCallback<Show>(t => {
    const key = ++seq.current;
    setList(l => [...l, { ...t, key }].slice(-MAX_TOASTS));
    timers.current.set(key, window.setTimeout(() => drop(key), t.ms ?? 6000));
  }, [drop]);
  useEffect(() => { const m = timers.current; return () => m.forEach(h => window.clearTimeout(h)); }, []);
  const value = useMemo(() => show, [show]);
  return (
    <Ctx.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-16 z-[60] flex flex-col items-center gap-2 px-4">
        {list.map(t => (
          <div key={t.key} role="status" className={cn('toast pointer-events-auto flex w-full max-w-md items-center gap-2 rounded-xl border bg-popover py-1.5 ps-4 pe-1.5 text-sm text-popover-foreground shadow-lg animate-in fade-in-0 slide-in-from-top-2',
            t.tone === 'success' && 'border-success/50', t.tone === 'error' && 'border-destructive/60')}>
            <span className="min-w-0 flex-1">{t.text}</span>
            {t.action && <Button type="text" size="small" className="font-semibold text-gold-text" onClick={() => { t.action!.onClick?.(); if (t.action!.to) nav(t.action!.to); drop(t.key); }}>{t.action.label}</Button>}
            <button type="button" aria-label="Dismiss" onClick={() => drop(t.key)} className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-accent"><X size={16} aria-hidden="true" /></button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
export const useToast = () => useContext(Ctx);

/** A toggle chip: an outlined round button with aria-pressed (filled navy / champagne when on). */
export function Chip({ on, onClick, icon, children, disabled }: { on: boolean; onClick: () => void; icon?: ReactNode; children: ReactNode; disabled?: boolean }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} disabled={disabled}
      className={cn('inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50',
        on ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-card text-foreground hover:bg-accent')}>{icon}{children}</button>
  );
}
