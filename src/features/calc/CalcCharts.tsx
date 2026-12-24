// Charts for the calculators (@mui/x-charts). Always loaded lazily, and always next to the same numbers as text.
import { createTheme, ThemeProvider } from '@mui/material/styles';
import type { ReactNode } from 'react';
import { LineChart } from '@mui/x-charts/LineChart';
import { PieChart } from '@mui/x-charts/PieChart';
import { money } from '../../lib/debt/money';
import type { Out } from '../../lib/calc/types';
import { useTheme } from '../../theme/mode';

/** The chart library's own light and dark looks. */
const LOOK = { light: createTheme({ palette: { mode: 'light' } }), dark: createTheme({ palette: { mode: 'dark' } }) };
function Frame({ label, children, ...size }: { label: string; width: number | string; height: number; children: ReactNode }) {
  return <ThemeProvider theme={LOOK[useTheme()[0]]}><div role="img" aria-label={label} style={{ ...size, flex: 'none' }}>{children}</div></ThemeProvider>;
}

const short = (n: number) => (Math.abs(n) >= 1e6 ? `$${+(n / 1e6).toFixed(1)}M` : Math.abs(n) >= 1000 ? `$${Math.round(n / 1000)}K` : `$${Math.round(n)}`);

export function SplitChart({ parts, colors, label }: { parts: { label: string; value: number }[]; colors: string[]; label: string }) {
  return (
    <Frame label={label} width={176} height={176}>
      <PieChart width={176} height={176} margin={8} hideLegend disableKeyboardNavigation skipAnimation colors={colors}
        series={[{ data: parts.map((p, id) => ({ id, ...p })), innerRadius: 48, paddingAngle: 1, valueFormatter: v => money(Math.round(v.value)) }]} />
    </Frame>
  );
}

export function GrowthChart({ lines, colors, label }: { lines: NonNullable<Out['lines']>; colors: string[]; label: string }) {
  const n = Math.max(...lines.series.map(s => s.values.length));
  return (
    <Frame label={label} width="100%" height={260}>
      <LineChart height={260} disableKeyboardNavigation skipAnimation colors={colors} grid={{ horizontal: true }} margin={{ left: 0, right: 16, top: 16, bottom: 0 }} hideLegend={lines.series.length < 2}
        xAxis={[{ data: Array.from({ length: n }, (_, i) => i), label: lines.every === 'year' ? 'Years' : 'Months', valueFormatter: (v: number) => String(v), tickMinStep: 1 }]}
        yAxis={[{ width: 56, valueFormatter: short }]}
        series={lines.series.map(s => ({ data: s.values, label: s.name, showMark: false, curve: 'linear' as const, valueFormatter: (v: number | null) => (v === null ? '' : money(Math.round(v))) }))} />
    </Frame>
  );
}
