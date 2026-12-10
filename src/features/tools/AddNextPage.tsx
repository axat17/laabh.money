import { useMemo } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Grid from '@mui/material/Grid';
import Link from '@mui/material/Link';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { shortName, tileFor } from '../../lib/plain';
import { PRESETS, rankAddNext } from '../../lib/tools/planner';
import { bonusWords, matchingPreset, spendOrDefault } from '../../lib/tools/words';
import { useToday } from '../../lib/useToday';
import { Details, LinkButton, Page, PageHeader, Section, ToggleChip } from '../../components/common';
import { CardArt } from '../../components/CardArt';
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
          <Typography color="text.secondary">
            Using {presetName ? <><strong>{presetName}</strong> spending</> : 'your spending'}. <Link component={RouterLink} to="/planner">Change what you spend</Link>.
            {!owned.length && ' You haven’t added any cards yet, so each card is shown on its own.'}
          </Typography>
          <Stack direction="row" spacing={1} useFlexGap role="group" aria-label="Show" sx={{ flexWrap: 'wrap' }}>
            <ToggleChip on={noFee} onClick={() => setNoFee(!noFee)}>Only cards with no yearly fee</ToggleChip>
            <ToggleChip on={withBonus} onClick={() => setWithBonus(!withBonus)}>Count the welcome bonus (first year)</ToggleChip>
          </Stack>
        </Stack>
        {!best ? <Alert severity="warning" role="status">No cards match. Try turning off “Only cards with no yearly fee”.</Alert> : <>
          <ToolResult aria-labelledby="an-best">
            <Grid container spacing={2} sx={{ alignItems: 'center' }}>
              <Grid size={{ xs: 12, sm: 4 }}><CardArt card={best.card} size="fluid" /></Grid>
              <Grid size={{ xs: 12, sm: 8 }}>
                <Stack spacing={0.5} sx={{ alignItems: 'flex-start' }}>
                  <Typography sx={{ fontWeight: 600 }} color="primary.dark">Best next card for you:</Typography>
                  <Typography variant="h2" component="h2" id="an-best">{shortName(best.card)}</Typography>
                  <Typography>{amount(best) > 0
                    ? <>About <Box component="strong" sx={{ color: 'success.main', fontSize: '1.125rem' }} data-testid="marginal">{dollars(amount(best))}</Box> more for you each year{withBonus ? ' (first year)' : ''}.</>
                    : <>None of these would add much for you. Your cards already do a great job!</>}</Typography>
                  {best.categoriesWon.length > 0 && <Typography>Best for: {best.categoriesWon.map(c => tileFor(c)?.words ?? c).join(', ')}.</Typography>}
                  <LinkButton to={`/card/${best.card.id}`} variant="outlined" sx={{ mt: 1 }}>See the {shortName(best.card)}</LinkButton>
                </Stack>
              </Grid>
            </Grid>
          </ToolResult>
          <Section title="Other good choices">
            <List aria-label="Other cards" disablePadding>
              {top.slice(1).map(r => (
                <ListItem key={r.card.id} disableGutters divider secondaryAction={<Stack sx={{ alignItems: 'flex-end' }}><Chip size="small" variant="outlined" color={amount(r) > 0 ? 'success' : 'default'} label={amount(r) > 0 ? `+${dollars(amount(r))}` : '$0'} /><Typography variant="caption" color="text.secondary">a year</Typography></Stack>}>
                  <ListItemIcon sx={{ minWidth: 56 }}><CardArt card={r.card} size="sm" /></ListItemIcon>
                  <ListItemText sx={{ pr: 8 }} primary={<Link component={RouterLink} to={`/card/${r.card.id}`}>{shortName(r.card)}</Link>}
                    secondary={`${r.card.annualFeeUsd ? `Yearly fee ${dollars(r.card.annualFeeUsd)}` : 'No yearly fee'}${r.card.signupBonus ? `, welcome bonus ${bonusWords(r.card.signupBonus)}` : ''}`} />
                </ListItem>
              ))}
            </List>
          </Section>
          <Details title="How we figured this out"><Stack spacing={1}>
            <Typography>{best.reason}</Typography>
            {best.card.signupBonus && <Typography>Welcome bonus: {bonusWords(best.card.signupBonus)} after you spend {dollars(best.card.signupBonus.spendUsd)} in {best.card.signupBonus.months} months (worth about {dollars(best.bonusValue)}). Offers change — check the bank’s website.</Typography>}
            {best.card.applicationRules.length > 0 && <Typography>Bank rules: {best.card.applicationRules.join('; ')}.</Typography>}
            <Typography>This is just information. We don’t get paid by any bank, and this isn’t advice to apply.</Typography>
          </Stack></Details>
        </>}
      </Stack>
    </Page>
  );
}
