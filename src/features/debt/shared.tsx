// Small building blocks for the Debt & loans pages: the kit, plus two small drawings.
import { useMemo, type ReactNode } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Box, Button, Popover, Progress, Slider, Stack, Table, Text, useWide } from '../../ui';
import { HelpIcon } from '../../ui/icons';
import learn from '../../data/learn.json';
import type { UtilBand } from '../../lib/debt/utilization';
import { NumField as Num } from '../../components/common';
import { useState } from 'react';

export const topicBySlug = (slug: string) => learn.find(t => t.slug === slug);

/** A tiny "What's this?" next to a new word: one sentence, then a link to Learn. */
export function WhatsThis({ slug, label = 'What’s this?' }: { slug: string; label?: string }) {
  const t = topicBySlug(slug);
  const [anchor, setAnchor] = useState<Event>();
  if (!t) return null;
  return (
    <>
      <Button size="small" startIcon={<HelpIcon size={20} />} aria-label={`${label} ${t.title}`} aria-haspopup="dialog" aria-expanded={!!anchor} onClick={e => setAnchor(e.nativeEvent)}>{label}</Button>
      <Popover event={anchor} onClose={() => setAnchor(undefined)} aria-label={t.title}>
        <Stack spacing={1}>
          <Text style={{ fontWeight: 600 }}>{t.title}</Text>
          <Text>{t.gist}</Text>
          <RouterLink to={`/learn/${t.slug}`} onClick={() => setAnchor(undefined)}>Read more</RouterLink>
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
      <Text color="secondary">{label}</Text>
      <Text variant={variant} component="p" style={{ color: tone === 'success' ? 'var(--app-green)' : undefined }}>{value}</Text>
      {extra}
    </Stack>
  );
}

export type Tone = 'success' | 'primary' | 'warning' | 'error';
export const BAND_TONE: Record<UtilBand, Tone> = { great: 'success', good: 'primary', fair: 'warning', high: 'error' };

/** Colours for SVG drawings (CSS variables, so light and dark both work). */
const TONES = { primary: 'var(--ion-color-primary)', success: 'var(--ion-color-success)', warning: 'var(--ion-color-warning)', error: 'var(--ion-color-danger)', muted: 'var(--app-muted)', border: 'var(--app-line)' };
export const useTones = () => TONES;

export function Gauge({ pct, band, label }: { pct: number; band: UtilBand; label: string }) {
  const now = Math.round(Math.min(pct, 100));
  return (
    <Progress role="meter" color={BAND_TONE[band]} value={Math.max(2, Math.min(100, pct))} aria-label={label}
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={now} aria-valuetext={`${Math.round(pct)} percent`} style={{ height: 8 }} />
  );
}

export const useIsPhone = () => !useWide();

/** Labelled number field: decimal keyboard, $ or % sign. */
export function NumField({ id, label, value, onChange, prefix, suffix, min = 0, max, hint, help }: {
  id: string; label: ReactNode; value: number | null; onChange: (v: number | null) => void; prefix?: string; suffix?: string; min?: number; max?: number; step?: number; hint?: ReactNode; help?: ReactNode;
}) {
  return (
    <Stack spacing={0.5} style={{ alignItems: 'flex-start' }}>
      <Num id={id} label={label} value={value} onChange={onChange} prefix={prefix} suffix={suffix} min={min} max={max} helperText={hint} />
      {help}
    </Stack>
  );
}

/** Slider + number for "how much extra". */
export function ExtraSlider({ id, value, onChange, max = 1000, step = 10, label }: { id: string; value: number; onChange: (v: number) => void; max?: number; step?: number; label: ReactNode }) {
  return (
    <Stack spacing={1}>
      <Stack direction="row" spacing={2} style={{ alignItems: 'center' }}>
        <Slider style={{ flex: 1, marginInline: 8 }} min={0} max={max} step={step} value={Math.min(value, max)} onChange={(_, v) => onChange(v as number)} aria-label="Extra each month" />
        <Box style={{ width: 128 }}><Num id={id} label={label} value={value} min={0} max={100000} prefix="$" onChange={v => onChange(v ?? 0)} /></Box>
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
    <Stack direction="row" spacing={3} style={{ alignItems: 'center', flexWrap: 'wrap' }}>
      <Box component="svg" viewBox="0 0 160 160" role="img" aria-label={label} style={{ width: 128, height: 128, flex: 'none' }}>
        <g transform="rotate(-90 80 80)">
          {total > 0 && parts.filter(p => p.value > 0).map(p => {
            const len = (p.value / total) * C;
            const el = <circle key={p.label} cx="80" cy="80" r={R} fill="none" style={{ stroke: p.color }} strokeWidth="24" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-acc} />;
            acc += len; return el;
          })}
        </g>
      </Box>
      <Stack spacing={1} style={{ minWidth: 160 }}>
        {parts.map(p => <Stack key={p.label} direction="row" spacing={1} style={{ alignItems: 'center' }}><Swatch color={p.color} /><Text>{p.label}: <strong>{p.text}</strong></Text></Stack>)}
      </Stack>
    </Stack>
  );
}

export function Swatch({ color }: { color: string }) {
  return <Box aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 4, background: color, flex: 'none', display: 'inline-block', marginRight: 8 }} />;
}

/** Balance over time, drawn by hand (no chart library). Each series is the total balance per month, first point = today. */
export function BalanceChart({ series, label }: { series: { name: string; values: number[]; color: string; dashed?: boolean }[]; label: string }) {
  const W = 640, H = 160, P = 8;
  const n = Math.max(...series.map(s => s.values.length), 2);
  const max = Math.max(1, ...series.flatMap(s => s.values));
  const { border } = useTones();
  const pts = useMemo(() => series.map(s => s.values.map((v, i) => `${(P + (i / (n - 1)) * (W - 2 * P)).toFixed(1)},${(H - P - (v / max) * (H - 2 * P)).toFixed(1)}`).join(' ')), [series, n, max]);
  return (
    <Box component="svg" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={label} style={{ width: '100%', height: 160 }}>
      <line x1={P} x2={W - P} y1={H - P} y2={H - P} style={{ stroke: border }} strokeWidth="1" />
      {series.map((s, i) => <polyline key={s.name} points={pts[i]} fill="none" style={{ stroke: s.color }} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" strokeDasharray={s.dashed ? '6 6' : undefined} vectorEffect="non-scaling-stroke" />)}
    </Box>
  );
}

/** A small right-aligned table (first column is the row header). Scrolls inside its box when long. */
export function DataTable({ label, head, rows, maxHeight }: { label: string; head: string[]; rows: ReactNode[][]; maxHeight?: number }) {
  return (
    <div style={maxHeight ? { maxHeight, overflowY: 'auto' } : undefined}>
      <Table wrap={label} aria-label={label}>
        <thead><tr>{head.map((h, i) => <th key={i} scope="col" style={i ? { textAlign: 'right' } : undefined}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, ri) => <tr key={ri}>{r.map((c, i) => i ? <td key={i} style={{ textAlign: 'right' }}>{c}</td> : <th key={i} scope="row" style={{ fontWeight: 400 }}>{c}</th>)}</tr>)}</tbody>
      </Table>
    </div>
  );
}
