import { Link as RouterLink } from 'react-router-dom';
import { Accordion, AccordionDetails, AccordionSummary, Box, Grid, List, ListIcon, ListItem, ListText, Stack, Text } from '../../ui';

import { NoCardsYet } from '../../components/walletUi';
import { LinkButton, Page, PageHeader, Section, ToggleChip } from '../../components/common';
import { CardLogo } from '../../components/CardLogo';
import { categoryIcon } from '../../components/icons';
import { CATEGORY_TILES, shortName, tileFor } from '../../lib/plain';
import { PRESETS, planSpend } from '../../lib/tools/planner';
import { matchingPreset, spendOrDefault } from '../../lib/tools/words';
import { useToday } from '../../lib/useToday';
import { dollars, OptionButton, PRESET_ICON, Stepper, ToolResult, useToolCtx } from './shared';

const ROWS = [...CATEGORY_TILES.filter(t => t.id !== 'other'), tileFor('entertainment')!, CATEGORY_TILES.find(t => t.id === 'other')!];
export const USE_CHOICES = [[100, 'All of it'], [70, 'Most of it'], [50, 'About half'], [0, 'None']] as const;

export default function PlannerPage() {
  const { wallet, actions, ctx, owned, pct } = useToolCtx();
  const today = useToday();
  const { spend, isDefault } = spendOrDefault(wallet.spendProfile);
  const preset = matchingPreset(spend);
  const plan = planSpend(owned, spend, today, ctx, pct);
  const set = (id: string, v: number) => actions.setSpend({ ...spend, [id]: v });
  const total = Object.values(spend).reduce((s, v) => s + (v > 0 ? v : 0), 0);
  const presetName = PRESETS.find(p => p.id === preset)?.label;
  const breakdown = [
    { k: 'g', label: 'Money back from shopping', value: dollars(plan.gross) },
    { k: 'c', label: 'Free money you’d use', value: `+ ${dollars(plan.credits)}` },
    { k: 'f', label: 'Yearly fees', value: `− ${dollars(plan.fees)}` },
    { k: 't', label: 'All together, each year', value: plan.net >= 0 ? `about ${dollars(plan.net)} for you` : `fees cost about ${dollars(-plan.net)} more` },
  ];
  const header = <PageHeader title="Find my best card combo" what="Tell us roughly what you spend each month. We’ll show which of your cards to use for each thing, and how much you get back." />;
  if (!owned.length) return <Page>{header}<NoCardsYet why="Add your cards first. Then we’ll show what they can earn you." /></Page>;
  return (
    <Page>
      {header}
      <ToolResult aria-live="polite" aria-labelledby="plan-big">
        <Text style={{ fontWeight: 600 }} color="primary">{presetName ? <>Based on {presetName} spending</> : <>Based on your spending</>}, about {dollars(total)} a month</Text>
        <Text variant="h2" component="h2" id="plan-big" style={{ marginTop: 4 }}>With your cards you’d get about <Box component="span" style={{ color: 'var(--app-green)' }} data-testid="plan-gross">{dollars(plan.gross)}</Box> back a year.</Text>
        {isDefault && <Text>Change the numbers below to match yours.</Text>}
      </ToolResult>

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, lg: 6 }}>
          <Section title="Which card to use for each thing" description="Tap a card to see all it gives you.">
            <List>
              {plan.rows.map(r => {
                const t = tileFor(r.category);
                const Icon = categoryIcon(r.category);
                return (
                  <ListItem key={r.category} divider secondaryAction={<CardLogo card={r.card} />}>
                    <ListIcon><Icon /></ListIcon>
                    <ListText style={{ paddingRight: 56 }} primary={<>{t?.label ?? r.category}: use your <RouterLink to={`/card/${r.card.id}`}>{shortName(r.card)}</RouterLink></>} secondary={<>{dollars(r.monthly)} a month, about <strong>{dollars(r.annual)}</strong> back a year</>} />
                  </ListItem>
                );
              })}
            </List>
          </Section>
        </Grid>
        <Grid size={{ xs: 12, lg: 6 }}>
          <Section title="What about yearly fees and free money?" description="Some cards cost money each year, but also give you free money. How much of that free money do you really use?">
            <Stack spacing={1}>
              <Stack direction="row" spacing={1} role="group" aria-label="How much free money you use" style={{ flexWrap: 'wrap' }}>
                {USE_CHOICES.map(([v, l]) => <ToggleChip key={v} on={pct === v} onClick={() => actions.setSettings({ creditUsagePct: v })}>{l}</ToggleChip>)}
              </Stack>
              <List>
                {breakdown.map(r => (
                  <ListItem key={r.k} divider secondaryAction={<strong data-testid={r.k === 't' ? 'plan-net' : undefined}>{r.value}</strong>}>
                    <ListText primary={r.label} bold={r.k === 't'} />
                  </ListItem>
                ))}
              </List>
            </Stack>
          </Section>
        </Grid>
      </Grid>

      <Section title="What do you spend?" description="Pick the one most like you, then change any number. We save it on this device.">
        <Stack spacing={1.5}>
          <Grid container spacing={1} role="group" aria-label="Pick a starting point">
            {PRESETS.map(p => <Grid key={p.id} size={{ xs: 6, md: 3 }}><OptionButton pressed={preset === p.id} onClick={() => actions.setSpend(p.spend)} icon={PRESET_ICON[p.id]}>{p.label}</OptionButton></Grid>)}
          </Grid>
          <Stack spacing={1.5}>
            {ROWS.map(t => <Stepper key={t.id} name={t.label} label={t.label} value={spend[t.id] ?? 0} onChange={v => set(t.id, v)} suffix="per month" />)}
          </Stack>
        </Stack>
      </Section>

      <Accordion>
        <AccordionSummary>How we figured this out</AccordionSummary>
        <AccordionDetails><Stack spacing={1}>
          <Text>For each kind of shopping we pick the card that gives you the most back, and count it for a whole year.</Text>
          <Text>Some bonuses stop after you spend a certain amount, and some change every 3 months. We count those too.</Text>
          <Text>Points are counted at a careful dollar value. These are guesses — your bank decides the real numbers.</Text>
        </Stack></AccordionDetails>
      </Accordion>

      <Box><LinkButton to="/add-next" variant="outlined">Which card should I get next?</LinkButton></Box>
    </Page>
  );
}
