import { prettyDate } from '../../lib/dates';
import { Link as RouterLink } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { LinkButton, Page, PageHeader, BarList, Section } from '../../components/common';
import { CardArt } from '../../components/CardArt';
import { NoCardsYet } from '../../components/walletUi';
import { money100, per100, plainify, shortName } from '../../lib/plain';
import { TRIP_MODES, rankForTrip } from '../../lib/tools/planner';
import { useToday } from '../../lib/useToday';
import { dollars, OptionButton, Stepper, ToolResult, TRIP_ICON, useLocal, useToolCtx } from './shared';

export default function TripPage() {
  const { owned, ctx, cards } = useToolCtx();
  const today = useToday();
  const [id, setId] = useLocal('perkpilot.trip.mode', TRIP_MODES[0].id);
  const mode = TRIP_MODES.find(m => m.id === id) ?? TRIP_MODES[0];
  const [amounts, setAmounts] = useLocal<Record<string, number>>('perkpilot.trip.amount', {});
  const amount = amounts[mode.id] ?? mode.amount;
  const picks = rankForTrip(owned, mode, today, ctx);
  const best = picks[0];
  const better = rankForTrip(cards.filter(c => c.status === 'open' && !owned.some(o => o.id === c.id)), mode, today, ctx)[0];
  const header = <PageHeader title="Planning a trip or big purchase?" what="Tap what it’s for. We’ll pick the best card you have, and tell you what to watch out for." />;
  if (!owned.length) return <Page>{header}<NoCardsYet why="Add your cards first so we can pick the best one." /></Page>;
  return (
    <Page>
      {header}
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, lg: 5 }}>
          <Stack spacing={2}>
            <Grid container spacing={1} component="ul" role="list" aria-label="What is it for?" sx={{ listStyle: 'none', m: 0, p: 0 }}>
              {TRIP_MODES.map(m => (
                <Grid component="li" key={m.id} size={6}><OptionButton pressed={m.id === mode.id} onClick={() => setId(m.id)} icon={TRIP_ICON[m.id]}>{m.label}</OptionButton></Grid>
              ))}
            </Grid>
            <Section>
              <Stack spacing={1.5}>
                <Typography color="text.secondary">{mode.blurb}</Typography>
                <Stepper label="About how much will it cost?" value={amount} onChange={v => setAmounts({ ...amounts, [mode.id]: v })} step={100} />
              </Stack>
            </Section>
          </Stack>
        </Grid>
        <Grid size={{ xs: 12, lg: 7 }}>
          {!best ? (
            <Alert severity="warning" role="status" action={<LinkButton to="/add-next" size="small" variant="outlined" color="inherit">Which card should I get next?</LinkButton>}>All your cards add an extra fee (often about $3 for every $100) when you pay in another country. Paying in cash or with a card that has no extra fee saves that money.</Alert>
          ) : (
            <Stack spacing={2}>
              <ToolResult aria-labelledby="trip-ans">
                <Typography sx={{ fontWeight: 600 }} color="primary.dark">For {mode.label.toLowerCase()}</Typography>
                <Grid container spacing={2} sx={{ mt: 0.5, alignItems: 'center' }}>
                  <Grid size={{ xs: 5, md: 4 }}><CardArt card={best.card} /></Grid>
                  <Grid size={{ xs: 7, md: 8 }}>
                    <Typography variant="h2" component="h2" id="trip-ans">Use your {shortName(best.card)}</Typography>
                    <Typography sx={{ mt: 0.5 }}><Box component="span" sx={{ fontSize: '1.25rem', fontWeight: 700 }}>{money100(per100(best.rate))}</Box> estimated back for every $100</Typography>
                    <Typography>On {dollars(amount)}, that’s about <strong data-testid="trip-back">{dollars((amount * best.centsPerDollar) / 100)}</strong> back.</Typography>
                  </Grid>
                </Grid>
                <Typography variant="body2" color="text.secondary" data-testid="trip-basis" sx={{ mt: 1.5 }}>Estimated return = the card’s usual rate for this kind of spending, with points at a careful dollar value, before any spending limit. Card data last verified {prettyDate(best.card.lastVerified, false)}.</Typography>
              </ToolResult>
              <Alert severity="info">
                <Typography sx={{ fontWeight: 600 }}>Watch out for (caps, fees, protections)</Typography>
                <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
                  {best.caveats.map(c => <li key={c}>{c}</li>)}
                  <li>{best.card.foreignTxFeePct ? `This card adds about ${best.card.foreignTxFeePct}% when you pay in another country.` : 'Our data shows no extra fee for paying in another country on this card.'}</li>
                  <li>{best.protections.length ? `Our data lists these protections: ${best.protections.map(plainify).join(', ')}. Coverage rules and limits apply, so read your card’s guide to benefits.` : 'Our data does not list any travel or purchase protection for this card. Don’t count on it: check with your bank.'}</li>
                </Box>
              </Alert>
              {picks.length > 1 && <Section title="Compare your other cards" description="Estimated dollars back for every $100 on this.">
                <BarList label="Your cards for this" format={money100} rows={picks.slice(0, 5).map((p, i) => ({ id: p.card.id, value: per100(p.rate), highlight: i === 0, lead: <CardArt card={p.card} size="sm" />, label: <Link component={RouterLink} to={`/card/${p.card.id}`}>{shortName(p.card)}</Link> }))} />
              </Section>}
              {better && better.centsPerDollar > best.centsPerDollar && <Typography color="text.secondary">A card you don’t have, the {shortName(better.card)}, would give about {dollars((amount * better.centsPerDollar) / 100)} back on this. See <Link component={RouterLink} to="/add-next">which card to get next</Link>.</Typography>}
            </Stack>
          )}
        </Grid>
      </Grid>
    </Page>
  );
}
