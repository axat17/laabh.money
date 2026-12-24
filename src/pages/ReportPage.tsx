import { useMemo, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Box, Button, Card, CardContent, Grid, List, ListIcon, ListItem, ListText, Segment, SegmentButton, Stack, Text, TextField, SelectOption } from '../ui';
import { PrintIcon } from '../ui/icons';
import { Page, PageHeader, Section } from '../components/common';
import { CardLogo } from '../components/CardLogo';
import { NoCardsYet, useOwnedCards, useValuationCtx } from '../components/walletUi';
import { ScorePanel, UsageBar, useSpend } from '../features/v5/shared';
import { usd } from '../lib/format';
import { monthName, parseYMD } from '../lib/dates';
import { shortName } from '../lib/plain';
import { useToday } from '../lib/useToday';
import { useWallet } from '../lib/useWallet';
import { buildReport, periodLabel, type ReportPeriod } from '../lib/v5/report';

const d = (n: number) => usd(Math.round(n));

export default function ReportPage() {
  const owned = useOwnedCards();
  const ctx = useValuationCtx();
  const today = useToday();
  const { wallet } = useWallet();
  const { spend, isDefault } = useSpend();
  const [year, month] = parseYMD(today);
  const [view, setView] = useState<'month' | 'year'>('month');
  const [m, setM] = useState(month);
  const period: ReportPeriod = view === 'year' ? { kind: 'year', year } : { kind: 'month', year, month: m };
  const r = useMemo(() => buildReport({ owned, wallet, spend, spendIsDefault: isDefault, today, ctx, creditPct: wallet.settings.creditUsagePct, period }), [owned, wallet, spend, isDefault, today, ctx, view, m]); // eslint-disable-line react-hooks/exhaustive-deps
  const header = <PageHeader title="Month & year report" what="A one-page look at what your cards gave you. You can print it or save it as a PDF." />;
  if (!owned.length) return <Page>{header}<NoCardsYet why="Add a card to see this. We’ll make a report for you." /></Page>;
  const label = periodLabel(period);
  const when = view === 'year' ? 'this year' : 'this month';
  const stats: [string, string, string][] = [
    ['Free money you used', d(r.creditsUsed), 'report-used'], ['Free money still to use', d(r.creditsLeft), 'report-left'],
    ['About what you earn back', d(r.rewards), 'report-rewards'], [`Yearly fees${view === 'month' ? ' (one twelfth)' : ''}`, d(r.fees), 'report-fees'],
  ];
  return (
    <Page narrow>
      {header}
      <Stack direction="row" spacing={1.5} className="no-print" style={{ flexWrap: 'wrap', alignItems: 'center' }}>
        <Segment aria-label="Report length" value={view} onChange={(_, v: 'month' | 'year' | null) => v && setView(v)}>
          <SegmentButton value="month">By month</SegmentButton><SegmentButton value="year">By year</SegmentButton>
        </Segment>
        {view === 'month' && <TextField select label="Month" value={m} onChange={e => setM(Number(e.target.value))} style={{ width: 'auto', minWidth: 170 }}>
          {Array.from({ length: month }, (_, i) => <SelectOption key={i} value={i + 1}>{monthName(i + 1)} {year}</SelectOption>)}
        </TextField>}
        <Button variant="contained" startIcon={<PrintIcon />} onClick={() => window.print()}>Print or save as PDF</Button>
      </Stack>
      <Card role="region" aria-label={`Report for ${label}`}><CardContent>
        <Text style={{ fontWeight: 600 }} color="primary">{label}</Text>
        <Text variant="h2" component="h2" data-testid="report-net" style={{ marginBlock: 4 }}>
          {r.net >= 0 ? <>Your cards gave you about <Box component="span" style={{ color: 'var(--app-green)' }}>{d(r.net)}</Box> {when}</> : <>Your cards cost about {d(-r.net)} more than they gave back {when}</>}
        </Text>
        <Text color="secondary">Free money you used plus what you earn, minus yearly fees. It’s an estimate.</Text>
      </CardContent></Card>
      <Card><CardContent>
        <Grid container spacing={2} aria-label="The numbers">
          {stats.map(([t, v, id]) => <Grid key={id} size={{ xs: 6, md: 3 }}><Text variant="body2" color="secondary">{t}</Text><Text variant="h2" component="p" data-testid={id}>{v}</Text></Grid>)}
        </Grid>
      </CardContent></Card>
      {isDefault && <Text color="secondary">What you earn back uses a typical family’s spending. Tell us yours in <RouterLink to="/planner">Find my best card combo</RouterLink> to make it fit you.</Text>}
      {view === 'year' && <Section title="Free money this year"><UsageBar /></Section>}
      <Section title="Your top cards" description={`The cards that gave you the most ${when}.`}>
        <List>
          {r.topCards.map((t, i) => (
            <ListItem key={t.card.id} divider secondaryAction={<Text style={{ fontWeight: 700 }}>{t.value >= 0 ? d(t.value) : `-${d(-t.value)}`}</Text>}>
              <ListIcon><CardLogo card={t.card} /></ListIcon>
              <ListText primary={<>{i + 1}. <RouterLink to={`/card/${t.card.id}`}>{shortName(t.card)}</RouterLink></>} secondary={`${d(t.rewards)} earned back, ${d(t.credits)} free money used${t.fee ? `, ${d(t.fee)} yearly fee` : ''}`} style={{ paddingRight: 64 }} />
            </ListItem>
          ))}
        </List>
      </Section>
      <ScorePanel />
      <Text variant="body2" color="secondary">Made on {today} with PerkPilot. Estimates only. Check with your bank.</Text>
    </Page>
  );
}
