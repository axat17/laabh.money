import { useMemo, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Grid from '@mui/material/Grid';
import Link from '@mui/material/Link';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import PrintIcon from '@mui/icons-material/PrintOutlined';
import { Page, PageHeader, Section } from '../components/common';
import { CardArt } from '../components/CardArt';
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
      <Stack direction="row" spacing={1.5} useFlexGap className="no-print" sx={{ flexWrap: 'wrap', alignItems: 'center', '@media print': { display: 'none' } }}>
        <ToggleButtonGroup exclusive aria-label="Report length" value={view} onChange={(_, v: 'month' | 'year' | null) => v && setView(v)}>
          <ToggleButton value="month">By month</ToggleButton><ToggleButton value="year">By year</ToggleButton>
        </ToggleButtonGroup>
        {view === 'month' && <TextField select label="Month" size="small" value={m} onChange={e => setM(Number(e.target.value))} slotProps={{ select: { native: true } }} sx={{ width: 'auto', minWidth: 170 }}>
          {Array.from({ length: month }, (_, i) => <option key={i} value={i + 1}>{monthName(i + 1)} {year}</option>)}
        </TextField>}
        <Button variant="contained" startIcon={<PrintIcon />} onClick={() => window.print()}>Print or save as PDF</Button>
      </Stack>
      <Card role="region" aria-label={`Report for ${label}`}><CardContent>
        <Typography sx={{ fontWeight: 600 }} color="primary.dark">{label}</Typography>
        <Typography variant="h2" component="h2" data-testid="report-net" sx={{ my: 0.5 }}>
          {r.net >= 0 ? <>Your cards gave you about <Box component="span" sx={{ color: 'success.main' }}>{d(r.net)}</Box> {when}</> : <>Your cards cost about {d(-r.net)} more than they gave back {when}</>}
        </Typography>
        <Typography color="text.secondary">Free money you used plus what you earn, minus yearly fees. It’s an estimate.</Typography>
      </CardContent></Card>
      <Card><CardContent>
        <Grid container spacing={2} aria-label="The numbers">
          {stats.map(([t, v, id]) => <Grid key={id} size={{ xs: 6, md: 3 }}><Typography variant="body2" color="text.secondary">{t}</Typography><Typography variant="h2" component="p" data-testid={id}>{v}</Typography></Grid>)}
        </Grid>
      </CardContent></Card>
      {isDefault && <Typography color="text.secondary">What you earn back uses a typical family’s spending. Tell us yours in <Link component={RouterLink} to="/planner">Find my best card combo</Link> to make it fit you.</Typography>}
      {view === 'year' && <Section title="Free money this year"><UsageBar /></Section>}
      <Section title="Your top cards" description={`The cards that gave you the most ${when}.`}>
        <List disablePadding>
          {r.topCards.map((t, i) => (
            <ListItem key={t.card.id} disableGutters divider secondaryAction={<Typography sx={{ fontWeight: 700 }}>{t.value >= 0 ? d(t.value) : `-${d(-t.value)}`}</Typography>}>
              <ListItemIcon sx={{ minWidth: 56 }}><CardArt card={t.card} size="sm" /></ListItemIcon>
              <ListItemText primary={<>{i + 1}. <Link component={RouterLink} to={`/card/${t.card.id}`}>{shortName(t.card)}</Link></>} secondary={`${d(t.rewards)} earned back, ${d(t.credits)} free money used${t.fee ? `, ${d(t.fee)} yearly fee` : ''}`} sx={{ pr: 8 }} />
            </ListItem>
          ))}
        </List>
      </Section>
      <ScorePanel />
      <Typography variant="body2" color="text.secondary">Made on {today} with PerkPilot. Estimates only. Check with your bank.</Typography>
    </Page>
  );
}
