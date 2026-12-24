import { useMemo } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Alert, Box, Chip, Grid, List, ListIcon, ListItem, ListText, Stack, Text } from '../../ui';
import { shortName, tileFor } from '../../lib/plain';
import { PRESETS, rankAddNext } from '../../lib/tools/planner';
import { bonusWords, matchingPreset, spendOrDefault } from '../../lib/tools/words';
import { useToday } from '../../lib/useToday';
import { Details, LinkButton, Page, PageHeader, Section, ToggleChip } from '../../components/common';
import { CardLogo } from '../../components/CardLogo';
import { dollars, ToolResult, useLocal, useToolCtx } from './shared';

export default function AddNextPage() {
  const { cards, wallet, ctx, owned, pct, cpp } = useToolCtx();
  const today = useToday();
  const [noFee, setNoFee] = useLocal('perkpilot.addnext.nofee', false);
  const [withBonus, setWithBonus] = useLocal('perkpilot.addnext.bonus', false);
  const { spend } = spendOrDefault(wallet.spendProfile);
  const presetName = PRESETS.find(p => p.id === matchingPreset(spend))?.label;
  const ranked = useMemo(() => rankAddNext(cards, owned, spend, today, ctx, pct, cpp)
    .filter(r => !noFee || r.card.annualFeeUsd === 0)
    .sort((a, b) => (withBonus ? b.yearOne - a.yearOne : b.marginal - a.marginal)), [cards, owned, spend, today, ctx, pct, noFee, withBonus]); // eslint-disable-line react-hooks/exhaustive-deps
  const top = ranked.slice(0, 6);
  const best = top[0];
  const amount = (r: typeof best) => (withBonus ? r.yearOne : r.marginal);
  return (
    <Page>
      <PageHeader title="Which card should I get next?" what="We look at the cards you have and what you spend. Then we show which new card would add the most money for you each year." />
      <Stack spacing={2}>
        <Stack spacing={1}>
          <Text color="secondary">
            Using {presetName ? <><strong>{presetName}</strong> spending</> : 'your spending'}. <RouterLink to="/planner">Change what you spend</RouterLink>.
            {!owned.length && ' You haven’t added any cards yet, so each card is shown on its own.'}
          </Text>
          <Stack direction="row" spacing={1} role="group" aria-label="Show" style={{ flexWrap: 'wrap' }}>
            <ToggleChip on={noFee} onClick={() => setNoFee(!noFee)}>Only cards with no yearly fee</ToggleChip>
            <ToggleChip on={withBonus} onClick={() => setWithBonus(!withBonus)}>Count the welcome bonus (first year)</ToggleChip>
          </Stack>
        </Stack>
        {!best ? <Alert severity="warning" role="status">No cards match. Try turning off “Only cards with no yearly fee”.</Alert> : <>
          <ToolResult aria-labelledby="an-best">
            <Grid container spacing={2} wrap="nowrap" style={{ alignItems: 'flex-start' }}>
              <Grid size="auto"><CardLogo card={best.card} size="lg" /></Grid>
              <Grid size="grow">
                <Stack spacing={0.5} style={{ alignItems: 'flex-start' }}>
                  <Text style={{ fontWeight: 600 }} color="primary">Best next card for you:</Text>
                  <Text variant="h2" component="h2" id="an-best">{shortName(best.card)}</Text>
                  <Text>{amount(best) > 0
                    ? <>About <Box component="strong" style={{ color: 'var(--app-green)' }} data-testid="marginal">{dollars(amount(best))}</Box> more for you each year{withBonus ? ' (first year)' : ''}.</>
                    : <>None of these would add much for you. Your cards already do a great job!</>}</Text>
                  {best.categoriesWon.length > 0 && <Text>Best for: {best.categoriesWon.map(c => tileFor(c)?.words ?? c).join(', ')}.</Text>}
                  <LinkButton to={`/card/${best.card.id}`} variant="outlined" style={{ marginTop: 8 }}>See the {shortName(best.card)}</LinkButton>
                </Stack>
              </Grid>
            </Grid>
          </ToolResult>
          <Section title="Other good choices">
            <List aria-label="Other cards">
              {top.slice(1).map(r => (
                <ListItem key={r.card.id} divider secondaryAction={<Stack style={{ alignItems: 'flex-end' }}><Chip size="small" variant="outlined" color={amount(r) > 0 ? 'success' : 'default'} label={amount(r) > 0 ? `+${dollars(amount(r))}` : '$0'} /><Text variant="caption" color="secondary">a year</Text></Stack>}>
                  <ListIcon><CardLogo card={r.card} /></ListIcon>
                  <ListText style={{ paddingRight: 64 }} primary={<RouterLink to={`/card/${r.card.id}`}>{shortName(r.card)}</RouterLink>}
                    secondary={`${r.card.annualFeeUsd ? `Yearly fee ${dollars(r.card.annualFeeUsd)}` : 'No yearly fee'}${r.card.signupBonus ? `, welcome bonus ${bonusWords(r.card.signupBonus)}` : ''}`} />
                </ListItem>
              ))}
            </List>
          </Section>
          <Details title="How we figured this out"><Stack spacing={1}>
            <Text>{best.reason}</Text>
            {best.card.signupBonus && <Text>Welcome bonus: {bonusWords(best.card.signupBonus)} after you spend {dollars(best.card.signupBonus.spendUsd)} in {best.card.signupBonus.months} months (worth about {dollars(best.bonusValue)}). Offers change — check the bank’s website.</Text>}
            {best.card.applicationRules.length > 0 && <Text>Bank rules: {best.card.applicationRules.join('; ')}.</Text>}
            <Text>This is just information. We don’t get paid by any bank, and this isn’t advice to apply.</Text>
          </Stack></Details>
        </>}
      </Stack>
    </Page>
  );
}
