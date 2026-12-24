// One screen for every small calculator in src/lib/calc/defs.ts.
import { useMemo } from 'react';
import { useParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { Details, EmptyState, LinkButton, NumField, Page, PageHeader, Section } from '../../components/common';
import { calcById, CALCS } from '../../lib/calc/defs';
import type { CalcDef, Field, Vals } from '../../lib/calc/types';
import { useLocal } from '../tools/shared';
import { AnswerCard, CalcLayout, LinesBlock, SplitBlock } from './parts';

export const CALC_KEY = 'perkpilot.calc';
function Ask({ f, v, set }: { f: Field; v: number | string | null; set: (v: number | string | null) => void }) {
  if (f.kind === 'choice') return (
    <TextField select fullWidth id={`c-${f.id}`} label={f.label} value={v ?? f.def} helperText={f.hint} onChange={e => set(e.target.value)}>
      {f.options!.map(([k, l]) => <MenuItem key={k} value={k}>{l}</MenuItem>)}
    </TextField>
  );
  return <NumField fullWidth id={`c-${f.id}`} label={f.label} helperText={f.hint} value={v as number | null} min={0} max={f.max ?? 1e9} onChange={set}
    prefix={f.kind === 'money' ? '$' : undefined} suffix={f.kind === 'pct' ? '%' : f.kind === 'years' ? 'years' : f.kind === 'months' ? 'months' : undefined} />;
}

function Calc({ def }: { def: CalcDef }) {
  const [all, setAll] = useLocal<Record<string, Vals>>(CALC_KEY, {});
  const start = useMemo(() => Object.fromEntries(def.fields.map(f => [f.id, f.def])) as Vals, [def]);
  const mine = all[def.id], vals: Vals = { ...start, ...mine };
  // Clamp while typing too, so a half-typed or silly number never reaches the math.
  const out = def.run(id => { const f = def.fields.find(x => x.id === id)!; return Math.min(f.max ?? 1e9, Math.max(0, Number(vals[id]) || 0)); }, id => String(vals[id] ?? ''));
  const set = (id: string) => (v: number | string | null) => setAll({ ...all, [def.id]: { ...mine, [id]: v } });
  const shown = def.fields.filter(f => !f.when || f.when(vals)), more = shown.filter(f => f.more);
  const reset = () => setAll(Object.fromEntries(Object.entries(all).filter(([k]) => k !== def.id)));
  const near = CALCS.filter(c => c.group === def.group && c.id !== def.id).slice(0, 4);
  return (
    <Page>
      <PageHeader title={def.title} what={def.what} />
      <CalcLayout
        answer={out.warn ? <Alert severity="info">{out.warn}</Alert> : <AnswerCard label={out.label} value={out.value} sub={out.sub} />}
        inputs={
          <Section title="Your numbers">
            <Stack spacing={2.5}>
              {shown.filter(f => !f.more).map(f => <Ask key={f.id} f={f} v={vals[f.id]} set={set(f.id)} />)}
              {more.length > 0 && <Details title="More choices"><Stack spacing={2.5}>{more.map(f => <Ask key={f.id} f={f} v={vals[f.id]} set={set(f.id)} />)}</Stack></Details>}
              {mine && <Button onClick={reset} sx={{ alignSelf: 'flex-start' }}>Start over</Button>}
            </Stack>
          </Section>}>
        {!out.warn && <>
          <Section title="The details">
            <Stack spacing={3}>
              <List disablePadding>{out.facts.map(([l, v], i) => (
                <ListItem key={l} disableGutters divider={i < out.facts.length - 1} secondaryAction={undefined}>
                  <ListItemText primary={l} /><Typography sx={{ fontWeight: 600, textAlign: 'right', pl: 2, fontVariantNumeric: 'tabular-nums' }}>{v}</Typography>
                </ListItem>))}</List>
              {out.split && <SplitBlock parts={out.split} label="Where the money goes" />}
              {out.lines && <LinesBlock lines={out.lines} label="Over time" />}
            </Stack>
          </Section>
          {!!out.notes?.length && <Section title="Good to know"><Stack spacing={1}>{out.notes.map(t => <Typography key={t}>{t}</Typography>)}</Stack></Section>}
        </>}
      </CalcLayout>
      {near.length > 0 && <Section title="You might also like"><Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
        {near.map(c => <LinkButton key={c.id} variant="outlined" to={`/calculators/${c.id}`}>{c.title}</LinkButton>)}
      </Stack></Section>}
      <Typography variant="body2" color="text.secondary">Estimates only, not money advice. What you type stays on this device.</Typography>
    </Page>
  );
}

export default function CalcPage() {
  const def = calcById(useParams().id);
  if (!def) return <Page narrow><PageHeader title="Calculator not found" what="The link may be old or have a typo." /><EmptyState title="We don’t have that calculator" action={<LinkButton to="/calculators">See all calculators</LinkButton>} /></Page>;
  return <Calc key={def.id} def={def} />;
}
