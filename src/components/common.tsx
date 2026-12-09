// The few app-specific helpers pages share. Everything renders stock Ant Design; there is no CSS here.
import { createContext, useCallback, useContext, useMemo, useRef, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Flex, message, theme, type ButtonProps } from 'antd';
import { FONT_SERIF, palette } from '../theme/palette';

/** A page: vertical stack with a 16px rhythm. `narrow` keeps forms and lists readable on wide screens. */
export function Page({ children, narrow, className }: { children: ReactNode; narrow?: boolean; className?: string }) {
  return <Flex vertical gap={16} className={className} style={narrow ? { maxWidth: 720 } : undefined}>{children}</Flex>;
}

/** An antd Button that is a real link to an app route (HashRouter: href="#/route"). */
export function LinkButton({ to, ...rest }: Omit<ButtonProps, 'href'> & { to: string }) {
  return <Button {...rest} href={`#${to.startsWith('/') ? to : '/' + to}`} />;
}

export const serif = { fontFamily: FONT_SERIF, fontWeight: 600 } as const;
export const yellowText = (mode: 'light' | 'dark') => palette[mode].yellowText;


// ---------------------------------------------------------------- toasts (antd message, with an optional action like Undo)
export interface ToastAction { label: string; onClick?: () => void; to?: string }
export interface ToastInput { text: ReactNode; action?: ToastAction; ms?: number; tone?: 'default' | 'success' | 'error' | 'info' }
type Show = (t: ToastInput) => void;
const Ctx = createContext<Show>(() => {});
export const MAX_TOASTS = 3;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [api, holder] = message.useMessage({ maxCount: MAX_TOASTS, top: 64 });
  const nav = useNavigate();
  const seq = useRef(0);
  const show = useCallback<Show>(t => {
    const key = `toast-${++seq.current}`;
    const act = t.action;
    api.open({
      key, type: t.tone === 'success' ? 'success' : t.tone === 'error' ? 'error' : 'info', duration: (t.ms ?? 6000) / 1000,
      content: (
        <span className="toast" role="status">{t.text}
          {act && <Button type="link" size="small" onClick={() => { act.onClick?.(); if (act.to) nav(act.to); api.destroy(key); }}>{act.label}</Button>}
        </span>
      ),
    });
  }, [api, nav]);
  const value = useMemo(() => show, [show]);
  return <Ctx.Provider value={value}>{children}{holder}</Ctx.Provider>;
}
export const useToast = () => useContext(Ctx);

/** A toggle chip: a stock outlined antd Button with aria-pressed (blue outline when on). */
export function Chip({ on, onClick, icon, children, disabled }: { on: boolean; onClick: () => void; icon?: ReactNode; children: ReactNode; disabled?: boolean }) {
  const { token } = theme.useToken();
  return <Button size="small" shape="round" style={on ? { color: token.colorLink } : undefined} aria-pressed={on} onClick={onClick} icon={icon} disabled={disabled} color={on ? 'primary' : 'default'} variant={on ? 'filled' : 'outlined'}>{children}</Button>;
}

