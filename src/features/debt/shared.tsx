// Small building blocks for the Debt & loans pages: plain antd + tokens, no colours of our own.
import { useMemo, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Button, Flex, Grid, InputNumber, Popover, Slider, Typography, theme } from 'antd';
import { CircleHelp } from 'lucide-react';
import learn from '../../data/learn.json';
import type { UtilBand } from '../../lib/debt/utilization';
import './debt.css';

export const topicBySlug = (slug: string) => learn.find(t => t.slug === slug);

/** A tiny "What's this?" next to a new word: one sentence, then a link to Learn. */
export function WhatsThis({ slug, label = 'What’s this?' }: { slug: string; label?: string }) {
  const t = topicBySlug(slug);
  if (!t) return null;
  return (
    <Popover trigger={['click', 'hover']} placement="bottom" title={t.title}
      content={<Flex vertical gap={8} style={{ maxWidth: 288 }}><Typography.Text>{t.gist}</Typography.Text><Link to={`/learn/${t.slug}`}>Read more</Link></Flex>}>
      <Button type="link" size="small" icon={<CircleHelp size={16} aria-hidden="true" />} aria-label={`${label} ${t.title}`} style={{ paddingInline: 4 }}>{label}</Button>
    </Popover>
  );
}

/** A big number with a small label above it. */
export function Big({ label, value, size = 'big', tone, extra }: { label: ReactNode; value: ReactNode; size?: 'hero' | 'big' | 'mid'; tone?: 'success'; extra?: ReactNode }) {
  const { token } = theme.useToken();
  return (
    <Flex vertical gap={4}>
      <Typography.Text type="secondary" className="debt-label">{label}</Typography.Text>
      <p className={`debt-${size}`} style={{ color: tone === 'success' ? token.colorSuccess : undefined }}>{value}</p>
      {extra}
    </Flex>
  );
}

/** Colour for a utilization band (token colours, so the palette applies on its own). */
export function useBandColor() {
  const { token } = theme.useToken();
  return (b: UtilBand) => ({ great: token.colorSuccess, good: token.colorPrimary, fair: token.colorWarning, high: token.colorError }[b]);
}
export function Gauge({ pct, band, label }: { pct: number; band: UtilBand; label: string }) {
  const { token } = theme.useToken();
  const color = useBandColor()(band);
  const w = Math.max(2, Math.min(100, pct));
  return (
    <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.min(pct, 100))} aria-valuetext={`${Math.round(pct)} percent`} className="debt-gauge" style={{ background: token.colorFillSecondary }}>
      <span style={{ width: `${w}%`, background: color }} />
    </div>
  );
}

export const useIsPhone = () => !Grid.useBreakpoint().md;

/** Labelled number field: big touch target (40 px), decimal keyboard, $ or % sign. */
export function NumField({ id, label, value, onChange, prefix, suffix, min = 0, max, step = 1, hint, help }: {
  id: string; label: ReactNode; value: number | null; onChange: (v: number | null) => void; prefix?: string; suffix?: string; min?: number; max?: number; step?: number; hint?: ReactNode; help?: ReactNode;
}) {
  return (
    <Flex vertical gap={8}>
      <Flex align="center" justify="space-between" gap={8}><label htmlFor={id} className="debt-label"><Typography.Text strong>{label}</Typography.Text></label>{help}</Flex>
      <InputNumber id={id} size="large" inputMode="decimal" value={value} onChange={onChange} min={min} max={max} step={step} controls={false}
        prefix={prefix} suffix={suffix} style={{ width: '100%' }} changeOnWheel={false} />
      {hint && <Typography.Text type="secondary" className="debt-small">{hint}</Typography.Text>}
    </Flex>
  );
}

/** Slider + stepper for "how much extra". */
export function ExtraSlider({ id, value, onChange, max = 1000, step = 10, label }: { id: string; value: number; onChange: (v: number) => void; max?: number; step?: number; label: ReactNode }) {
  return (
    <Flex vertical gap={8}>
      <label htmlFor={id} className="debt-label"><Typography.Text strong>{label}</Typography.Text></label>
      <Flex gap={16} align="center">
        <Slider style={{ flex: 1, margin: '0 8px' }} min={0} max={max} step={step} value={Math.min(value, max)} onChange={onChange} aria-label="Extra each month" tooltip={{ formatter: v => `$${v}` }} />
        <InputNumber id={id} size="large" inputMode="numeric" value={value} min={0} max={100000} step={step} prefix="$" controls={false} style={{ width: 120 }} onChange={v => onChange(v ?? 0)} />
      </Flex>
    </Flex>
  );
}

/** Principal / interest / extras split as a donut (SVG) with a legend. */
export function Donut({ parts, label }: { parts: { label: string; value: number; color: string; text: string }[]; label: string }) {
  const total = parts.reduce((s, p) => s + p.value, 0);
  const R = 56, C = 2 * Math.PI * R;
  let acc = 0;
  return (
    <Flex gap={24} align="center" wrap>
      <svg className="debt-donut" viewBox="0 0 160 160" role="img" aria-label={label}>
        <g transform="rotate(-90 80 80)">
          {total > 0 && parts.filter(p => p.value > 0).map(p => {
            const len = (p.value / total) * C;
            const el = <circle key={p.label} cx="80" cy="80" r={R} fill="none" stroke={p.color} strokeWidth="24" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-acc} />;
            acc += len; return el;
          })}
        </g>
      </svg>
      <Flex vertical gap={8} style={{ minWidth: 160 }}>
        {parts.map(p => <Flex key={p.label} align="center"><span className="debt-dot" style={{ background: p.color }} aria-hidden="true" /><Typography.Text className="debt-num">{p.label}: <strong>{p.text}</strong></Typography.Text></Flex>)}
      </Flex>
    </Flex>
  );
}

/** Balance over time, drawn by hand (no chart library). Each series is the total balance per month, first point = today. */
export function BalanceChart({ series, label }: { series: { name: string; values: number[]; color: string; dashed?: boolean }[]; label: string }) {
  const { token } = theme.useToken();
  const W = 640, H = 160, P = 8;
  const n = Math.max(...series.map(s => s.values.length), 2);
  const max = Math.max(1, ...series.flatMap(s => s.values));
  const pts = useMemo(() => series.map(s => s.values.map((v, i) => `${(P + (i / (n - 1)) * (W - 2 * P)).toFixed(1)},${(H - P - (v / max) * (H - 2 * P)).toFixed(1)}`).join(' ')), [series, n, max]);
  return (
    <svg className="debt-chart" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={label}>
      <line x1={P} x2={W - P} y1={H - P} y2={H - P} stroke={token.colorBorderSecondary} strokeWidth="1" />
      {series.map((s, i) => <polyline key={s.name} points={pts[i]} fill="none" stroke={s.color} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" strokeDasharray={s.dashed ? '6 6' : undefined} vectorEffect="non-scaling-stroke" />)}
    </svg>
  );
}
