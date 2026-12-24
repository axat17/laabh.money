import { Link as RouterLink } from 'react-router-dom';
import { Box, Chip, Grid, List, ListIcon, ListItem, ListText, Progress, Stack, Text } from '../../ui';
import { addDays, nextQuarter, quarterOf } from '../../lib/dates';
import type { IcsEvent } from '../../lib/ics';
import { issuerShort, plainify, shortName, tileFor } from '../../lib/plain';
import type { Card, RotatingQuarter } from '../../lib/schema';
import { blockEnd, blockStart, blockWords } from '../../lib/tools/words';
import { useToday } from '../../lib/useToday';
import { Details, LinkButton, Page, PageHeader, Section } from '../../components/common';
import { CardLogo } from '../../components/CardLogo';
import { CalendarButton, dollars, Stepper, useLocal, useToolCtx } from './shared';

/** "Grocery stores, dining" — the bank's own label, cleaned of notes in brackets. */
const whereWords = (r: RotatingQuarter) => r.label ? plainify(r.label.replace(/;.*$/, '').replace(/\s*\(excl\.?\s*/i, ' (not ')) : r.categories.map(c => tileFor(c)?.label ?? c).join(', ');

export default function RotatingPage() {
  const { owned, cards, ctx } = useToolCtx();
  const today = useToday();
  const [spent, setSpent] = useLocal<Record<string, number>>('perkpilot.rotating.spent', {});
  const cq = quarterOf(today), nq = nextQuarter(cq);
  const rot = owned.filter(c => c.rotatingSchedule.length > 0);
  const find = (c: Card, q: { year: number; quarter: number }) => c.rotatingSchedule.find(r => r.year === q.year && r.quarter === q.quarter);
  const per100 = (c: Card, r: RotatingQuarter) => Math.round(r.multiplier * (ctx.currencies.find(x => x.id === c.currencyId)?.cppDefault ?? 1) * 100) / 100;
  const events: IcsEvent[] = [];
  for (const c of rot) for (const q of [cq, nq]) {
    const r = find(c, q); if (!r) continue;
    const start = blockStart(q.year, q.quarter), name = shortName(c);
    if (r.activationRequired) {
      const early = addDays(start, -14);
      events.push({ uid: `${c.id}-${q.year}-${q.quarter}-activate`, date: start > today ? (early > today ? early : today) : today, summary: `Turn on your ${name} bonus (${blockWords(q.quarter)})`, description: `Extra money back at: ${whereWords(r)}. Turn it on in your ${issuerShort(c.issuer)} app or website.` });
    }
    events.push({ uid: `${c.id}-${q.year}-${q.quarter}-end`, date: blockEnd(q.year, q.quarter), summary: `Last day of your ${name} bonus (${blockWords(q.quarter)})`, description: r.capUsd ? `The bonus counts on the first ${dollars(r.capUsd)} you spend.` : undefined });
  }
  const block = (c: Card, q: { year: number; quarter: number }, now: boolean) => {
    const r = find(c, q);
    const when = `${now ? 'Right now' : 'Next'} (${blockWords(q.quarter)})`;
    const title = <Text variant="h4" component="h4">{when}</Text>;
    if (!r) return <Stack spacing={0.5}>{title}<Text color="secondary">The bank hasn’t said yet. We’ll show it here when they do.</Text></Stack>;
    const key = `${c.id}|${r.year}Q${r.quarter}`; const s = spent[key] ?? 0;
    return (
      <Stack spacing={0.75} style={{ alignItems: 'flex-start', width: '100%' }}>
        {title}
        <Text style={{ fontWeight: 600 }}>{whereWords(r)}</Text>
        <span>About <strong>{dollars(per100(c, r))}</strong> back for every $100{r.capUsd ? `, on up to ${dollars(r.capUsd)}` : ''}.</span>
        {r.activationRequired && <Chip size="small" variant="outlined" color="warning" label={`Turn it on first in your ${issuerShort(c.issuer)} app`} />}
        {now && r.capUsd && <Stack spacing={1} style={{ width: '100%' }}>
          <Stepper label="How much have you spent there so far?" value={s} onChange={v => setSpent({ ...spent, [key]: v })} step={50} />
          <Progress value={Math.round((Math.min(s, r.capUsd) / r.capUsd) * 100)} aria-label="Bonus used" />
          <span>{s >= r.capUsd ? 'You used the whole bonus. Now use another card here.' : `${dollars(r.capUsd - s)} left at the bonus.`}</span>
        </Stack>}
      </Stack>
    );
  };
  const examples = cards.filter(c => c.rotatingSchedule.length > 0 && c.status === 'open');
  return (
    <Page>
      <PageHeader title="Bonus stores that change every 3 months" what="Some cards give extra money back at different stores every 3 months. You have to turn it on each time." />
      {!rot.length ? (
        <Section title="None of your cards do this. That’s okay!" description="Cards like these do:" role="status">
          <Stack spacing={1.5} style={{ alignItems: 'flex-start' }}>
            <List style={{ width: '100%' }}>{examples.map(c => { const r = find(c, cq); return (
              <ListItem key={c.id} divider>
                <ListIcon><CardLogo card={c} /></ListIcon>
                <ListText primary={<RouterLink to={`/card/${c.id}`}>{shortName(c)}</RouterLink>} secondary={r ? `Right now: ${whereWords(r)}` : undefined} />
              </ListItem>); })}</List>
            <LinkButton to="/">Add a card</LinkButton>
          </Stack>
        </Section>
      ) : (
        <Stack spacing={2}>
          {rot.map(c => (
            <Section key={c.id} aria-labelledby={`r-${c.id}`} data-testid={`rot-${c.id}`}>
              <Stack direction="row" spacing={1.5} style={{ alignItems: 'center', marginBottom: 12 }}><CardLogo card={c} /><Text variant="h3" component="h3" id={`r-${c.id}`}><RouterLink to={`/card/${c.id}`}>{shortName(c)}</RouterLink></Text></Stack>
              <Grid container spacing={2}><Grid size={{ xs: 12, md: 6 }}>{block(c, cq, true)}</Grid><Grid size={{ xs: 12, md: 6 }}>{block(c, nq, false)}</Grid></Grid>
            </Section>
          ))}
          <Box><CalendarButton events={events} name="PerkPilot bonus stores" file="perkpilot-bonus-stores.ics" /></Box>
          <Details title="Good to know"><Text>Banks pick the stores. Sometimes we show them before the bank has said for sure — always check your bank’s app.</Text></Details>
        </Stack>
      )}
    </Page>
  );
}
