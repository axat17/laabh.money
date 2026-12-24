// Shared by the calculators and the home-buying page: the answer card, the chart blocks and the page layout.
import { lazy, Suspense, type ReactNode } from 'react';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Grid from '@mui/material/Grid';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import { money } from '../../lib/debt/money';
import type { Out } from '../../lib/calc/types';
import { Swatch } from '../debt/shared';

const SplitChart = lazy(() => import('./CalcCharts').then(m => ({ default: m.SplitChart })));
const GrowthChart = lazy(() => import('./CalcCharts').then(m => ({ default: m.GrowthChart })));

function useChartColors() {
  const t = useTheme(), p = t.vars?.palette ?? t.palette;
  return [p.primary.main, p.warning.main, p.success.main, p.error.main, p.text.secondary, p.text.primary, p.divider];
}

/** Answer first. On phones: the answer (stays in view while you type), the questions, then the rest. On wide screens: questions left, answer right. */
export function CalcLayout({ answer, inputs, children }: { answer: ReactNode; inputs: ReactNode; children: ReactNode }) {
  const wide = useMediaQuery(useTheme().breakpoints.up('md'));
  if (wide) return (
    <Grid container spacing={3}>
      <Grid size={5}>{inputs}</Grid>
      <Grid size={7}><Stack spacing={3}>{answer}{children}</Stack></Grid>
    </Grid>
  );
  return <><Box sx={{ position: 'sticky', top: { xs: 56, sm: 64 }, zIndex: 2 }}>{answer}</Box>{inputs}{children}</>;
}

export function AnswerCard({ label, value, sub, second }: { label: string; value: string; sub?: string; second?: ReactNode }) {
  return (
    <Card component="section" aria-label="Answer"><CardContent aria-live="polite">
      <Stack direction="row" spacing={3} useFlexGap sx={{ flexWrap: 'wrap', justifyContent: 'space-between' }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography color="text.secondary">{label}</Typography>
          <Typography component="p" data-testid="calc-answer" variant="h2" sx={{ fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere' }}>{value}</Typography>
        </Box>
        {second}
      </Stack>
      {sub && <Typography sx={{ mt: 0.5 }}>{sub}</Typography>}
    </CardContent></Card>
  );
}

export function SplitBlock({ parts: all, label }: { parts: NonNullable<Out['split']>; label: string }) {
  const colors = useChartColors(), parts = all.filter(p => p.value > 0);
  if (parts.length < 2) return null;
  const total = parts.reduce((s, p) => s + p.value, 0);
  return (
    <Stack direction="row" spacing={3} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
      <Suspense fallback={<Skeleton variant="circular" width={176} height={176} />}>
        <SplitChart parts={parts} colors={colors} label={`${label}: ${parts.map(p => `${p.label} ${Math.round(p.value / total * 100)}%`).join(', ')}`} />
      </Suspense>
      <Stack spacing={1} sx={{ minWidth: 0 }}>
        {parts.map((p, i) => <Typography key={p.label} sx={{ fontVariantNumeric: 'tabular-nums' }}><Swatch color={colors[i % colors.length]} />{p.label}: <strong>{money(Math.round(p.value))}</strong></Typography>)}
      </Stack>
    </Stack>
  );
}

export function LinesBlock({ lines, label }: { lines: NonNullable<Out['lines']>; label: string }) {
  const colors = useChartColors();
  if (!lines.series.some(s => s.values.length > 1)) return null;
  return (
    <Suspense fallback={<Skeleton variant="rounded" height={260} />}>
      <GrowthChart lines={lines} colors={colors} label={`${label}. ${lines.series.map(s => `${s.name}: from ${money(Math.round(s.values[0]))} to ${money(Math.round(s.values.at(-1)!))}`).join('. ')}`} />
    </Suspense>
  );
}
