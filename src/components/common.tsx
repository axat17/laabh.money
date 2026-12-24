// The few app-level pieces pages share, all composed from stock MUI: Page, PageHeader, Section, EmptyState, LinkButton, toasts, NumField, BarList.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import Accordion from '@mui/material/Accordion';
import AccordionDetails from '@mui/material/AccordionDetails';
import AccordionSummary from '@mui/material/AccordionSummary';
import Alert from '@mui/material/Alert';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import Box from '@mui/material/Box';
import Button, { type ButtonProps } from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardActions from '@mui/material/CardActions';
import CardContent from '@mui/material/CardContent';
import CardHeader from '@mui/material/CardHeader';
import Chip from '@mui/material/Chip';
import LinearProgress from '@mui/material/LinearProgress';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Stack from '@mui/material/Stack';
import TextField, { type TextFieldProps } from '@mui/material/TextField';
import InputAdornment from '@mui/material/InputAdornment';
import Typography from '@mui/material/Typography';
import { usePageTitle } from '../lib/usePageTitle';

/** A page: a vertical stack. `narrow` keeps forms and lists readable on wide screens. */
export function Page({ children, narrow }: { children: ReactNode; narrow?: boolean }) {
  return <Stack spacing={{ xs: 2, md: 3 }} sx={{ maxWidth: narrow ? 720 : undefined }}>{children}</Stack>;
}

/** Every page starts with a short title and one plain line "What is this?". Also sets the tab title. */
export function PageHeader({ title, what, extra, docTitle }: { title: ReactNode; what?: ReactNode; extra?: ReactNode; docTitle?: string | false }) {
  usePageTitle(docTitle === false ? undefined : docTitle ?? (typeof title === 'string' ? title : undefined), docTitle === false);
  return (
    <Stack direction="row" spacing={2} sx={{ justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap' }}>
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography variant="h1" component="h1">{title}</Typography>
        {what && <Typography color="text.secondary" data-testid="page-what" sx={{ mt: 0.5, maxWidth: '70ch' }}>{what}</Typography>}
      </Box>
      {extra}
    </Stack>
  );
}

/** A card with a title, an optional one-line description and an optional action in the corner. */
export function Section({ title, description, action, children, ...rest }: {
  title?: ReactNode; description?: ReactNode; action?: ReactNode; children?: ReactNode; id?: string; role?: string; 'aria-label'?: string; 'aria-labelledby'?: string; 'data-testid'?: string;
}) {
  return (
    <Card {...rest}>
      {title && <CardHeader title={title} subheader={description} action={action} slotProps={{ title: { variant: 'h3', component: 'h2' } as never, subheader: { variant: 'body2' } }} />}
      {children !== undefined && children !== null && <CardContent sx={title ? { pt: 0 } : undefined}>{children}</CardContent>}
    </Card>
  );
}

/** "Nothing here yet": says what is missing and offers the next step. */
export function EmptyState({ title, children, action, role }: { title: ReactNode; children?: ReactNode; action?: ReactNode; role?: 'status' | 'alert' }) {
  return (
    <Card role={role}>
      <CardContent>
        <Typography variant="h3" component="p" data-testid="empty-title">{title}</Typography>
        {children && <Typography color="text.secondary" data-empty-description="" sx={{ mt: 0.5 }}>{children}</Typography>}
      </CardContent>
      {action && <CardActions sx={{ px: 2, pb: 2 }}>{action}</CardActions>}
    </Card>
  );
}

/** A closed-by-default section ("How we figured this out"). */
export function Details({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <Accordion variant="outlined" disableGutters>
      <AccordionSummary expandIcon={<ExpandMoreIcon />}><Typography sx={{ fontWeight: 600 }}>{title}</Typography></AccordionSummary>
      <AccordionDetails>{children}</AccordionDetails>
    </Accordion>
  );
}

/** A Button that is a real link to an app route. */
export function LinkButton({ to, ...rest }: Omit<ButtonProps<typeof RouterLink>, 'component' | 'href'> & { to: string }) {
  return <Button variant="contained" {...rest} component={RouterLink} to={to.startsWith('/') ? to : '/' + to} />;
}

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
      <Stack spacing={1} sx={{ position: 'fixed', top: 72, left: 0, right: 0, zIndex: 'snackbar', alignItems: 'center', px: 2, pointerEvents: 'none' }}>
        {list.map(t => (
          <Alert key={t.key} className="toast" role="status" variant="outlined" severity={t.tone === 'success' ? 'success' : t.tone === 'error' ? 'error' : 'info'}
            onClose={() => drop(t.key)} sx={{ pointerEvents: 'auto', width: '100%', maxWidth: 480, bgcolor: 'background.paper' }}
            action={<>
              {t.action && <Button size="small" color="inherit" onClick={() => { t.action!.onClick?.(); if (t.action!.to) nav(t.action!.to); drop(t.key); }}>{t.action.label}</Button>}
              <Button size="small" color="inherit" aria-label="Dismiss" onClick={() => drop(t.key)}>Dismiss</Button>
            </>}>{t.text}</Alert>
        ))}
      </Stack>
    </Ctx.Provider>
  );
}
export const useToast = () => useContext(Ctx);

/** A toggle chip (aria-pressed): filled when on. */
export function ToggleChip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return <Chip label={children} clickable color={on ? 'primary' : 'default'} variant={on ? 'filled' : 'outlined'} aria-pressed={on} onClick={onClick} />;
}

// ---------------------------------------------------------------- numbers
const fmtNum = (v: number | null | undefined, precision?: number) => (v === null || v === undefined || Number.isNaN(v) ? '' : precision !== undefined ? v.toFixed(precision) : String(v));
/** A text field for a number: typing works freely, the value is cleaned up when you leave the field. */
export function NumField({ value, onChange, min, max, precision, prefix, suffix, inputProps, ...rest }: {
  value?: number | null; onChange?: (v: number | null) => void; min?: number; max?: number; precision?: number; prefix?: ReactNode; suffix?: ReactNode; inputProps?: object;
} & Omit<TextFieldProps, 'value' | 'onChange' | 'type'>) {
  const [text, setText] = useState(() => fmtNum(value));
  const editing = useRef(false);
  useEffect(() => { if (!editing.current) setText(fmtNum(value, precision)); }, [value, precision]);
  const parse = (t: string) => { const n = Number(t.replace(/[,\s$%]/g, '')); return t.trim() === '' || !Number.isFinite(n) ? null : n; };
  const clamp = (n: number) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n));
  return (
    <TextField {...rest} value={text} autoComplete="off"
      slotProps={{
        htmlInput: { inputMode: 'decimal', ...inputProps },
        input: { startAdornment: prefix ? <InputAdornment position="start">{prefix}</InputAdornment> : undefined, endAdornment: suffix ? <InputAdornment position="end">{suffix}</InputAdornment> : undefined },
      }}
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
    <List aria-label={label} disablePadding>
      {rows.map(r => (
        <ListItem key={r.id} disableGutters divider sx={{ display: 'block', py: 1.5 }}>
          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', minWidth: 0 }}>
              {r.lead}
              <Typography sx={{ fontWeight: r.highlight ? 700 : 400, overflowWrap: 'anywhere' }}>{r.label}</Typography>
              {r.highlight && <Chip size="small" color="success" variant="outlined" label="Best" />}
            </Stack>
            <Typography data-testid="bar-value" sx={{ fontWeight: 700, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{format(r.value)}</Typography>
          </Stack>
          <LinearProgress aria-hidden="true" variant="determinate" color={r.highlight ? 'success' : 'primary'} value={Math.max(2, (r.value / top) * 100)} sx={{ mt: 1 }} />
          {r.note && <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{r.note}</Typography>}
        </ListItem>
      ))}
    </List>
  );
}
