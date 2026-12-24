// Shared by the calculators and the home-buying page: the answer card, the chart blocks and the page layout.
import { lazy, Suspense, type ReactNode } from 'react';
import { Box, Card, CardContent, Grid, Skeleton, Stack, Text, useWide } from '../../ui';
import { money } from '../../lib/debt/money';
import type { Out } from '../../lib/calc/types';
import { Swatch } from '../debt/shared';

const SplitChart = lazy(() => import('./CalcCharts').then(m => ({ default: m.SplitChart })));
const GrowthChart = lazy(() => import('./CalcCharts').then(m => ({ default: m.GrowthChart })));

const COLORS = ['primary', 'warning', 'success', 'danger', 'tertiary', 'medium', 'dark'].map(c => `var(--ion-color-${c})`);

/** Answer first. On phones: the answer (stays in view while you type), the questions, then the rest. On wide screens: questions left, answer right. */
export function CalcLayout({ answer, inputs, children }: { answer: ReactNode; inputs: ReactNode; children: ReactNode }) {
  const wide = useWide();
  if (wide) return (
    <Grid container spacing={3}>
      <Grid size={5}>{inputs}</Grid>
      <Grid size={7}><Stack spacing={3}>{answer}{children}</Stack></Grid>
    </Grid>
  );
  return <><Box style={{ position: 'sticky', top: 8, zIndex: 5 }}>{answer}</Box>{inputs}{children}</>;
}

export function AnswerCard({ label, value, sub, second }: { label: string; value: string; sub?: string; second?: ReactNode }) {
  return (
    <Card component="section" aria-label="Answer"><CardContent aria-live="polite">
      <Stack direction="row" spacing={3} style={{ flexWrap: 'wrap', justifyContent: 'space-between' }}>
        <Box style={{ minWidth: 0 }}>
          <Text color="secondary">{label}</Text>
          <Text component="p" data-testid="calc-answer" variant="h2">{value}</Text>
        </Box>
        {second}
      </Stack>
      {sub && <Text style={{ marginTop: 4 }}>{sub}</Text>}
    </CardContent></Card>
  );
}

export function SplitBlock({ parts: all, label }: { parts: NonNullable<Out['split']>; label: string }) {
  const colors = COLORS, parts = all.filter(p => p.value > 0);
  if (parts.length < 2) return null;
  const total = parts.reduce((s, p) => s + p.value, 0);
  return (
    <Stack direction="row" spacing={3} style={{ alignItems: 'center', flexWrap: 'wrap' }}>
      <Suspense fallback={<Skeleton width={176} height={176} />}>
        <SplitChart parts={parts} colors={colors} label={`${label}: ${parts.map(p => `${p.label} ${Math.round(p.value / total * 100)}%`).join(', ')}`} />
      </Suspense>
      <Stack spacing={1} style={{ minWidth: 0 }}>
        {parts.map((p, i) => <Text key={p.label}><Swatch color={colors[i % colors.length]} />{p.label}: <strong>{money(Math.round(p.value))}</strong></Text>)}
      </Stack>
    </Stack>
  );
}

export function LinesBlock({ lines, label }: { lines: NonNullable<Out['lines']>; label: string }) {
  const colors = COLORS;
  if (!lines.series.some(s => s.values.length > 1)) return null;
  return (
    <Suspense fallback={<Skeleton height={260} />}>
      <GrowthChart lines={lines} colors={colors} label={`${label}. ${lines.series.map(s => `${s.name}: from ${money(Math.round(s.values[0]))} to ${money(Math.round(s.values.at(-1)!))}`).join('. ')}`} />
    </Suspense>
  );
}
