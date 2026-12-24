import { useMemo, useState } from 'react';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import FormControlLabel from '@mui/material/FormControlLabel';
import LinearProgress from '@mui/material/LinearProgress';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import Typography from '@mui/material/Typography';
import Box from '@mui/material/Box';
import DoneIcon from '@mui/icons-material/CheckCircle';
import OpenIcon from '@mui/icons-material/RadioButtonUnchecked';
import ShareIcon from '@mui/icons-material/IosShare';
import { BarList, LinkButton, Page, PageHeader, Section, useToast } from '../../components/common';
import { NoCardsYet, useOwnedCards } from '../../components/walletUi';
import { useData } from '../../lib/data';
import { usd } from '../../lib/format';
import { checkedIn, checkInWords, milestones, moneyStepText, nextStep, shareText, totalUsed, yearLook } from '../../lib/habits/habits';
import { readHabits, writeHabits } from '../../lib/habits/store';
import { moneyTitle, shortName } from '../../lib/plain';
import { useToday } from '../../lib/useToday';
import { useWallet } from '../../lib/useWallet';
import { yearUsage } from '../../lib/v5/usage';
import { WeeklyReminderButton } from './WeeklyReminderButton';

export default function ProgressPage() {
  const { cards } = useData();
  const { wallet } = useWallet();
  const owned = useOwnedCards();
  const today = useToday();
  const toast = useToast();
  const [habits, setHabits] = useState(() => readHabits());
  const year = Number(today.slice(0, 4));
  const look = useMemo(() => yearLook(cards, wallet, year), [cards, wallet, year]);
  const marks = useMemo(() => milestones(cards, wallet, habits, today), [cards, wallet, habits, today]);
  const used = yearUsage(cards, wallet, today).used;
  const next = nextStep(totalUsed(cards, wallet));
  const fees = owned.reduce((s, c) => s + c.annualFeeUsd, 0);

  const header = <PageHeader title="My progress" what="The free money you’ve used, and what comes next. Only you can see this." />;
  if (!owned.length) return <Page narrow>{header}<NoCardsYet why="Add a card to see this. We’ll count the free money you use." /></Page>;

  const setOn = (on: boolean) => { const n = { ...readHabits(), off: !on }; writeHabits(n); setHabits(n); };
  const share = async () => {
    const text = shareText(look);
    try {
      if (navigator.share) { await navigator.share({ text }); return; }
      await navigator.clipboard.writeText(text); toast({ text: 'Copied. Paste it anywhere.', tone: 'success' });
    } catch (e) { if ((e as Error)?.name !== 'AbortError') toast({ text: 'This browser would not share it.', tone: 'error' }); }
  };
  const feeWords = fees <= 0 ? 'None of your cards has a yearly fee, so it’s all extra.'
    : used >= fees ? `That covers all ${usd(fees)} of your yearly fees, plus ${usd(used - fees)} more.`
    : used > 0 ? `That covers ${Math.floor((used / fees) * 100)}% of your ${usd(fees)} in yearly fees.` : 'Tick off free money when you use it, and it adds up here.';
  const best = look.best, bestCard = best && cards.find(c => c.id === best.cardId), bestMoney = bestCard?.benefits.find(b => b.id === best!.benefitId);
  const topCard = cards.find(c => c.id === look.topCardId);

  return (
    <Page narrow>
      {header}
      <Card><CardContent>
        <Typography color="text.secondary">Free money used in {year}</Typography>
        <Typography variant="h1" component="p" data-testid="progress-used" sx={{ color: used > 0 ? 'success.main' : undefined }}>{usd(used)}</Typography>
        <Typography>{feeWords}</Typography>
        {next && <Box sx={{ mt: 2 }}>
          <Typography variant="body2">Next milestone: {moneyStepText(next.to)}. {usd(next.left)} to go.</Typography>
          <LinearProgress variant="determinate" value={next.pct} color="success" aria-label="Next milestone" sx={{ mt: 1 }} />
        </Box>}
      </CardContent></Card>
      <Section title="Milestones" data-testid="milestones">
        <List disablePadding>
          {marks.map(m => (
            <ListItem key={m.id} disableGutters divider>
              <ListItemIcon sx={{ minWidth: 40 }}>{m.done ? <DoneIcon color="success" titleAccess="Done" /> : <OpenIcon color="disabled" titleAccess="Not yet" />}</ListItemIcon>
              <ListItemText primary={m.label} slotProps={{ primary: { color: m.done ? undefined : 'text.secondary' } }} />
            </ListItem>
          ))}
        </List>
      </Section>
      {look.count > 0 && (
        <Section title={`Your ${year}`} data-testid="year-look">
          <Stack spacing={2}>
            <Typography>
              You used free money {look.count === 1 ? 'once' : `${look.count} times`}.
              {bestCard && bestMoney && <> Your biggest was {moneyTitle(bestMoney)} from your {shortName(bestCard)}.</>}
              {topCard && look.count > 1 && <> Your {shortName(topCard)} gave you the most: {usd(look.topCardValue)}.</>}
            </Typography>
            <BarList label="Free money used, by month" format={v => usd(v)} rows={look.months.map(m => ({ id: String(m.month), label: m.label, value: m.value }))} />
            <Box><Button variant="outlined" startIcon={<ShareIcon />} onClick={share}>Share my {year}</Button><Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 0.5 }}>Shares one total. Never your cards.</Typography></Box>
          </Stack>
        </Section>
      )}
      <Section title="Weekly check-in" description={checkInWords(habits, today)}>
        <Stack spacing={1.5} sx={{ alignItems: 'flex-start' }}>
          {!checkedIn(habits, today) && <LinkButton to="/check-in">Check in now</LinkButton>}
          <FormControlLabel control={<Switch checked={!habits.off} onChange={(_, v) => setOn(v)} />} label="Show the check-in on Home" />
        </Stack>
      </Section>
      <WeeklyReminderButton />
    </Page>
  );
}
