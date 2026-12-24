// The few app-level pieces pages share, built from the Ionic pieces in src/ui: Page, PageHeader, Section, EmptyState, LinkButton, toasts, NumField, BarList.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Accordion, AccordionDetails, AccordionSummary, Alert, Button, Card, CardContent, Chip, IconButton, List, ListItem, Progress, Stack, Text, TextField, ToggleChip, type FieldProps } from '../ui';
import { CloseIcon } from '../ui/icons';
import { usePageTitle } from '../lib/usePageTitle';

/** A page: a vertical stack. `narrow` keeps forms and lists readable on wide screens. */
export function Page({ children, narrow }: { children: ReactNode; narrow?: boolean }) {
  return <Stack spacing={3} style={narrow ? { maxWidth: 680, marginInline: 'auto' } : undefined}>{children}</Stack>;
}

/** Every page starts with a big title and one plain line "What is this?". Also sets the tab title. */
export function PageHeader({ title, what, extra, docTitle }: { title: ReactNode; what?: ReactNode; extra?: ReactNode; docTitle?: string | false }) {
  usePageTitle(docTitle === false ? undefined : docTitle ?? (typeof title === 'string' ? title : undefined), docTitle === false);
  return (
    <Stack direction="row" spacing={2} style={{ justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap' }}>
      <div style={{ minWidth: 0, flex: 1 }}>
        <Text variant="h1">{title}</Text>
        {what && <Text color="secondary" data-testid="page-what" style={{ marginTop: 6, maxWidth: '70ch' }}>{what}</Text>}
      </div>
      {extra}
    </Stack>
  );
}

/** A titled group, as in iPhone Settings: the title sits above, the content in one white block. */
export function Section({ title, description, action, children, role, ...rest }: {
  title?: ReactNode; description?: ReactNode; action?: ReactNode; children?: ReactNode; id?: string; role?: string; 'aria-label'?: string; 'aria-labelledby'?: string; 'data-testid'?: string;
}) {
  const named = rest['aria-label'] || rest['aria-labelledby'];
  return (
    <div {...rest} role={role ?? (named ? 'region' : undefined)}>
      {title && (
        <Stack direction="row" spacing={2} style={{ justifyContent: 'space-between', alignItems: 'flex-end', padding: '0 16px 8px' }}>
          <div style={{ minWidth: 0 }}><Text variant="h2">{title}</Text>{description && <Text variant="body2" color="secondary">{description}</Text>}</div>
          {action}
        </Stack>
      )}
      {children !== undefined && children !== null && <Card><CardContent>{children}</CardContent></Card>}
    </div>
  );
}

/** "Nothing here yet": says what is missing and offers the next step. */
export function EmptyState({ title, children, action, role }: { title: ReactNode; children?: ReactNode; action?: ReactNode; role?: 'status' | 'alert' }) {
  return (
    <Card role={role}>
      <CardContent className="ion-text-center">
        <Text variant="h3" component="p" data-testid="empty-title">{title}</Text>
        {children && <Text color="secondary" data-empty-description="" style={{ marginTop: 4 }}>{children}</Text>}
        {action && <div className="ion-margin-top">{action}</div>}
      </CardContent>
    </Card>
  );
}

/** A closed-by-default section ("How we figured this out"). */
export function Details({ title, children }: { title: ReactNode; children: ReactNode }) {
  return <Accordion><AccordionSummary><strong>{title}</strong></AccordionSummary><AccordionDetails>{children}</AccordionDetails></Accordion>;
}

/** A button that is a real link to an app route. */
export const LinkButton = (p: React.ComponentProps<typeof Button> & { to: string }) => <Button variant="contained" {...p} />;

// ---------------------------------------------------------------- toasts (with an optional action like Undo)
export interface ToastAction { label: string; onClick?: () => void; to?: string }
export interface ToastInput { text: ReactNode; action?: ToastAction; ms?: number; tone?: 'default' | 'success' | 'error' | 'info' }
type Show = (t: ToastInput) => void;
const Ctx = createContext<Show>(() => {});
export const MAX_TOASTS = 2;
interface Live extends ToastInput { key: number; at: number }

export function ToastProvider({ children }: { children: ReactNode }) {
  const [list, setList] = useState<Live[]>([]);
  const nav = useNavigate();
  const seq = useRef(0);
  const timers = useRef(new Map<number, number>());
  const drop = useCallback((key: number) => { window.clearTimeout(timers.current.get(key)); timers.current.delete(key); setList(l => l.filter(t => t.key !== key)); }, []);
  const show = useCallback<Show>(t => {
    const key = ++seq.current;
    setList(l => [...l, { ...t, key, at: Date.now() }].slice(-MAX_TOASTS));
    timers.current.set(key, window.setTimeout(() => drop(key), t.ms ?? 6000));
  }, [drop]);
  useEffect(() => { const m = timers.current; return () => m.forEach(h => window.clearTimeout(h)); }, []);
  // Opening another page clears older messages, so they never cover what you came for.
  const { pathname } = useLocation();
  useEffect(() => { const now = Date.now(); setList(l => l.filter(t => now - t.at < 100)); }, [pathname]);
  const value = useMemo(() => show, [show]);
  return (
    <Ctx.Provider value={value}>
      {children}
      <div className="toasts">
        {list.map(t => (
          <Alert key={t.key} className="toast" role="status" severity={t.tone === 'success' ? 'success' : t.tone === 'error' ? 'error' : 'info'}
            action={<>
              {t.action && <Button size="small" onClick={() => { t.action!.onClick?.(); if (t.action!.to) nav(t.action!.to); drop(t.key); }}>{t.action.label}</Button>}
              <IconButton size="small" color="secondary" aria-label="Dismiss" onClick={() => drop(t.key)}><CloseIcon /></IconButton>
            </>}>{t.text}</Alert>
        ))}
      </div>
    </Ctx.Provider>
  );
}
export const useToast = () => useContext(Ctx);

export { ToggleChip };

// ---------------------------------------------------------------- numbers
const fmtNum = (v: number | null | undefined, precision?: number) => (v === null || v === undefined || Number.isNaN(v) ? '' : precision !== undefined ? v.toFixed(precision) : String(v));
/** A text field for a number: typing works freely, the value is cleaned up when you leave the field. */
export function NumField({ value, onChange, min, max, precision, prefix, suffix, ...rest }: {
  value?: number | null; onChange?: (v: number | null) => void; min?: number; max?: number; precision?: number; prefix?: ReactNode; suffix?: ReactNode;
} & Omit<FieldProps, 'value' | 'onChange' | 'type' | 'start' | 'end' | 'min' | 'max'>) {
  const [text, setText] = useState(() => fmtNum(value));
  const editing = useRef(false);
  useEffect(() => { if (!editing.current) setText(fmtNum(value, precision)); }, [value, precision]);
  const parse = (t: string) => { const n = Number(t.replace(/[,\s$%]/g, '')); return t.trim() === '' || !Number.isFinite(n) ? null : n; };
  const clamp = (n: number) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n));
  return (
    <TextField {...rest} value={text} autoComplete="off" inputMode="decimal" start={prefix} end={suffix}
      onFocus={() => { editing.current = true; }}
      onChange={e => { const t = e.target.value.replace(/[^0-9.,-]/g, ''); setText(t); onChange?.(parse(t)); }}
      onBlur={() => { editing.current = false; const n = parse(text); if (n === null) { setText(''); return; } const c = clamp(n); setText(fmtNum(c, precision)); if (c !== n) onChange?.(c); }} />
  );
}

export interface BarRow { id: string; label: ReactNode; value: number; lead?: ReactNode; highlight?: boolean; note?: ReactNode }
/** "$ back per $100" comparisons. Bars scale to the biggest value; the number is always shown as text. */
export function BarList({ rows, format, label }: { rows: BarRow[]; format: (v: number) => string; label: string }) {
  const top = Math.max(...rows.map(r => r.value), 0.0001);
  return (
    <List aria-label={label}>
      {rows.map((r, i) => (
        <ListItem key={r.id} divider={i < rows.length - 1}>
          {r.lead && <span slot="start">{r.lead}</span>}
          <div>
            <Stack direction="row" spacing={1.5} style={{ alignItems: 'center', justifyContent: 'space-between' }}>
              <Stack direction="row" spacing={1} style={{ alignItems: 'center', minWidth: 0, flexWrap: 'wrap' }}>
                <span style={{ fontWeight: r.highlight ? 700 : 400 }}>{r.label}</span>
                {r.highlight && <Chip color="success" label="Best" />}
              </Stack>
              <strong data-testid="bar-value" style={{ whiteSpace: 'nowrap' }}>{format(r.value)}</strong>
            </Stack>
            <Progress aria-hidden="true" color={r.highlight ? 'success' : 'primary'} value={Math.max(2, (r.value / top) * 100)} style={{ marginTop: 8 }} />
            {r.note && <Text variant="body2" color="secondary" style={{ marginTop: 4 }}>{r.note}</Text>}
          </div>
        </ListItem>
      ))}
    </List>
  );
}
