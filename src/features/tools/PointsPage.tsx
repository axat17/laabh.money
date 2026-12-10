import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Details, LinkButton, Page, PageHeader, Section } from '../../components/common';
import { NoCardsYet } from '../../components/walletUi';
import { useData } from '../../lib/data';
import { shortName } from '../../lib/plain';
import { portfolioRows } from '../../lib/tools/planner';
import { pointsName, pointsToDollars } from '../../lib/tools/words';
import { dollars, Stepper, ToolResult, useToolCtx } from './shared';

export default function PointsPage() {
  const { currencies } = useData();
  const { owned, wallet, actions } = useToolCtx();
  const ids = new Set([...owned.map(c => c.currencyId), ...Object.keys(wallet.balances)]);
  const shown = currencies.filter(c => ids.has(c.id) && c.type !== 'cashback');
  const rows = portfolioRows(shown, wallet.balances, wallet.settings.cppOverrides);
  const tot = rows.reduce((a, r) => ({ low: a.low + r.low, mid: a.mid + r.mid, high: a.high + r.high }), { low: 0, mid: 0, high: 0 });
  const value = (id: string) => wallet.settings.cppOverrides[id] ?? currencies.find(c => c.id === id)!.cppDefault;
  return (
    <Page>
      <PageHeader title="What are my points worth?" what="Type how many points or miles you have. We’ll show about how much money that is." />
      {!owned.length && !shown.length ? <NoCardsYet why="Add your cards first. Then type your points here." />
        : !shown.length ? (
          <Alert severity="success" role="status" action={<LinkButton to="/which-card" size="small" variant="outlined" color="inherit">Which card should I use?</LinkButton>}>Your cards give cash back, so your rewards are already in dollars. Nothing to work out here.</Alert>
        ) : <>
          <ToolResult aria-live="polite">
            <Typography variant="h2" component="h2">Your points are worth about <Box component="span" sx={{ color: 'success.main' }} data-testid="pts-mid">{dollars(tot.mid)}</Box>.</Typography>
            <Typography color="text.secondary">{tot.mid > 0 ? `It could be ${dollars(tot.low)} to ${dollars(tot.high)}, depending on how you use them.` : 'Type how many you have below — you can find it in your bank’s app.'}</Typography>
          </ToolResult>
          <Grid container spacing={2}>
            {shown.map(c => {
              const from = owned.filter(o => o.currencyId === c.id);
              const bal = wallet.balances[c.id] ?? 0;
              return (
                <Grid key={c.id} size={{ xs: 12, md: 6 }}>
                  <Section aria-labelledby={`p-${c.id}`} title={<span id={`p-${c.id}`}>{pointsName(c)}</span>} description={from.length > 0 ? `From your ${from.map(shortName).join(', ')}` : undefined}>
                    <Stack spacing={1}>
                      <Stepper label={`How many ${pointsName(c)} do you have?`} value={bal} prefix="" step={1000} onChange={v => actions.setBalance(c.id, v || null)} />
                      <Typography>That’s about <strong>{dollars(pointsToDollars(bal, value(c.id)))}</strong>.</Typography>
                    </Stack>
                  </Section>
                </Grid>
              );
            })}
          </Grid>
          {shown.some(c => c.partners.length) && <Box><LinkButton to="/transfers" variant="outlined">Turn points into flights & hotels</LinkButton></Box>}
          <Details title="How we count"><Stack spacing={1}>
            {shown.map(c => <Typography key={c.id}>{pointsName(c)} (the bank calls them “{c.name}”): we count 1,000 as about {dollars(pointsToDollars(1000, value(c.id)))}. Used well for travel, 1,000 can be worth up to {dollars(pointsToDollars(1000, c.cppHigh))}.</Typography>)}
            <Typography>Points can disappear if you close the card, so use them first. Airline and hotel points can run out if you don’t use them for a long time.</Typography></Stack></Details>
        </>}
    </Page>
  );
}
