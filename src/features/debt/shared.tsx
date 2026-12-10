// Small building blocks for the Debt & loans pages: stock MUI components, colours only from the theme.
import { useMemo, type ReactNode } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import LinearProgress from '@mui/material/LinearProgress';
import Link from '@mui/material/Link';
import Popover from '@mui/material/Popover';
import Slider from '@mui/material/Slider';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import HelpIcon from '@mui/icons-material/HelpOutlineOutlined';
import learn from '../../data/learn.json';
import type { UtilBand } from '../../lib/debt/utilization';
import { NumField as Num } from '../../components/common';
import { useState } from 'react';

export const topicBySlug = (slug: string) => learn.find(t => t.slug === slug);

/** A tiny "What's this?" next to a new word: one sentence, then a link to Learn. */
export function WhatsThis({ slug, label = 'What’s this?' }: { slug: string; label?: string }) {
  const t = topicBySlug(slug);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  if (!t) return null;
  return (
    <>
      <Button size="small" startIcon={<HelpIcon fontSize="small" aria-hidden="true" />} aria-label={`${label} ${t.title}`} aria-haspopup="dialog" aria-expanded={!!anchor} onClick={e => setAnchor(e.currentTarget)}>{label}</Button>
      <Popover open={!!anchor} anchorEl={anchor} onClose={() => setAnchor(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}>
        <Stack spacing={1} sx={{ p: 2, maxWidth: 288 }}>
          <Typography sx={{ fontWeight: 600 }}>{t.title}</Typography>
          <Typography>{t.gist}</Typography>
          <Link component={RouterLink} to={`/learn/${t.slug}`}>Read more</Link>
        </Stack>
      </Popover>
    </>
  );
}

/** A big number with a small label above it. */
export function Big({ label, value, size = 'big', tone, extra }: { label: ReactNode; value: ReactNode; size?: 'hero' | 'big' | 'mid'; tone?: 'success'; extra?: ReactNode }) {
  const variant = size === 'hero' ? 'h1' : size === 'big' ? 'h2' : 'h3';
  return (
    <Stack spacing={0.5}>
      <Typography color="text.secondary">{label}</Typography>
      <Typography variant={variant} component="p" sx={{ fontVariantNumeric: 'tabular-nums', ...(size === 'hero' ? { fontSize: { xs: '2.5rem', sm: '3rem' } } : {}), color: tone === 'success' ? 'success.main' : undefined }}>{value}</Typography>
      {extra}
    </Stack>
  );
}

export type Tone = 'success' | 'primary' | 'warning' | 'error';
export const BAND_TONE: Record<UtilBand, Tone> = { great: 'success', good: 'primary', fair: 'warning', high: 'error' };

/** Resolve theme colours for SVG drawings (CSS variables, so light and dark both work). */
export function useTones() {
  const t = useTheme();
  const p = t.vars?.palette ?? t.palette;
  return { primary: p.primary.main, success: p.success.main, warning: p.warning.main, error: p.error.main, muted: p.text.secondary, border: p.divider };
}

export function Gauge({ pct, band, label }: { pct: number; band: UtilBand; label: string }) {
  const now = Math.round(Math.min(pct, 100));
  return (
    <LinearProgress role="meter" variant="determinate" color={BAND_TONE[band]} value={Math.max(2, Math.min(100, pct))} aria-label={label}
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={now} aria-valuetext={`${Math.round(pct)} percent`} sx={{ height: 8, borderRadius: 1 }} />
  );
}

export const useIsPhone = () => !useMediaQuery(useTheme().breakpoints.up('md'));

/** Labelled number field: decimal keyboard, $ or % sign. */
export function NumField({ id, label, value, onChange, prefix, suffix, min = 0, max, hint, help }: {
  id: string; label: ReactNode; value: number | null; onChange: (v: number | null) => void; prefix?: string; suffix?: string; min?: number; max?: number; step?: number; hint?: ReactNode; help?: ReactNode;
}) {
  return (
    <Stack spacing={0.5} sx={{ alignItems: 'flex-start' }}>
      <Num id={id} label={label} value={value} onChange={onChange} prefix={prefix} suffix={suffix} min={min} max={max} helperText={hint} />
      {help}
    </Stack>
  );
}

/** Slider + number for "how much extra". */
export function ExtraSlider({ id, value, onChange, max = 1000, step = 10, label }: { id: string; value: number; onChange: (v: number) => void; max?: number; step?: number; label: ReactNode }) {
  return (
    <Stack spacing={1}>
      <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
        <Slider sx={{ flex: 1, mx: 1 }} min={0} max={max} step={step} value={Math.min(value, max)} onChange={(_, v) => onChange(v as number)} aria-label="Extra each month" />
        <Box sx={{ width: 128 }}><Num id={id} label={label} value={value} min={0} max={100000} prefix="$" onChange={v => onChange(v ?? 0)} /></Box>
      </Stack>
    </Stack>
  );
}

/** Principal / interest / extras split as a donut (SVG) with a legend. */
export function Donut({ parts, label }: { parts: { label: string; value: number; color: string; text: string }[]; label: string }) {
  const total = parts.reduce((s, p) => s + p.value, 0);
  const R = 56, C = 2 * Math.PI * R;
  let acc = 0;
  return (
    <Stack direction="row" spacing={3} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
      <Box component="svg" viewBox="0 0 160 160" role="img" aria-label={label} sx={{ width: { xs: 128, sm: 160 }, height: { xs: 128, sm: 160 }, flex: 'none' }}>
        <g transform="rotate(-90 80 80)">
          {total > 0 && parts.filter(p => p.value > 0).map(p => {
            const len = (p.value / total) * C;
            const el = <circle key={p.label} cx="80" cy="80" r={R} fill="none" style={{ stroke: p.color }} strokeWidth="24" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-acc} />;
            acc += len; return el;
          })}
        </g>
      </Box>
      <Stack spacing={1} sx={{ minWidth: 160 }}>
        {parts.map(p => <Stack key={p.label} direction="row" spacing={1} sx={{ alignItems: 'center' }}><Swatch color={p.color} /><Typography sx={{ fontVariantNumeric: 'tabular-nums' }}>{p.label}: <strong>{p.text}</strong></Typography></Stack>)}
      </Stack>
    </Stack>
  );
}

export function Swatch({ color }: { color: string }) {
  return <Box aria-hidden="true" sx={{ width: 8, height: 8, borderRadius: 1, flex: 'none', bgcolor: color, display: 'inline-block', mr: 1 }} />;
}

/** Balance over time, drawn by hand (no chart library). Each series is the total balance per month, first point = today. */
export function BalanceChart({ series, label }: { series: { name: string; values: number[]; color: string; dashed?: boolean }[]; label: string }) {
  const W = 640, H = 160, P = 8;
  const n = Math.max(...series.map(s => s.values.length), 2);
  const max = Math.max(1, ...series.flatMap(s => s.values));
  const { border } = useTones();
  const pts = useMemo(() => series.map(s => s.values.map((v, i) => `${(P + (i / (n - 1)) * (W - 2 * P)).toFixed(1)},${(H - P - (v / max) * (H - 2 * P)).toFixed(1)}`).join(' ')), [series, n, max]);
  return (
    <Box component="svg" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={label} sx={{ width: '100%', height: 160, display: 'block' }}>
      <line x1={P} x2={W - P} y1={H - P} y2={H - P} style={{ stroke: border }} strokeWidth="1" />
      {series.map((s, i) => <polyline key={s.name} points={pts[i]} fill="none" style={{ stroke: s.color }} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" strokeDasharray={s.dashed ? '6 6' : undefined} vectorEffect="non-scaling-stroke" />)}
    </Box>
  );
}

/** A small right-aligned table (first column is the row header). Scrolls inside its box when long. */
export function DataTable({ label, head, rows, maxHeight }: { label: string; head: string[]; rows: ReactNode[][]; maxHeight?: number }) {
  return (
    <TableContainer tabIndex={0} role="region" aria-label={label} sx={{ maxHeight }}>
      <Table size="small" stickyHeader={!!maxHeight} aria-label={label}>
        <TableHead><TableRow>{head.map((h, i) => <TableCell key={i} align={i ? 'right' : 'left'}>{h}</TableCell>)}</TableRow></TableHead>
        <TableBody>{rows.map((r, ri) => <TableRow key={ri}>{r.map((c, i) => <TableCell key={i} component={i ? 'td' : 'th'} scope={i ? undefined : 'row'} align={i ? 'right' : 'left'} sx={{ fontVariantNumeric: 'tabular-nums', fontWeight: 400 }}>{c}</TableCell>)}</TableRow>)}</TableBody>
      </Table>
    </TableContainer>
  );
}
