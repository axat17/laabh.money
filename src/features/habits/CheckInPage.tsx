import { useEffect, useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import LinearProgress from '@mui/material/LinearProgress';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import Box from '@mui/material/Box';
import { CardArt } from '../../components/CardArt';
import { LinkButton, Page, PageHeader, Section } from '../../components/common';
import { NoCardsYet } from '../../components/walletUi';
import { buildInstances } from '../../lib/benefits';
import { useData } from '../../lib/data';
import { diffDays, prettyDate } from '../../lib/dates';
import { usd } from '../../lib/format';
import { addCheckIn, checkInQueue, checkInWords, crossed, moneyStepText, totalUsed } from '../../lib/habits/habits';
import { readHabits, writeHabits } from '../../lib/habits/store';
import { endsIn, issuerShort, moneyTitle, plainify, shortName } from '../../lib/plain';
import { useToday } from '../../lib/useToday';
import { useWallet } from '../../lib/useWallet';
import { yearUsage } from '../../lib/v5/usage';
import { tickValue, useTick } from './useTick';
import { WeeklyReminderButton } from './WeeklyReminderButton';

const TAP_GAP_MS = 350; // a double tap must not answer the next question too

export default function CheckInPage() {
  const { cards } = useData();
  const { wallet } = useWallet();
  const today = useToday();
  const tick = useTick();
  // The questions are fixed when the check-in starts, so ticking one doesn't shuffle the rest.
  const [queue] = useState(() => checkInQueue(buildInstances(cards, wallet, today), today));
  const [start] = useState(() => totalUsed(cards, wallet));
  const [answers, setAnswers] = useState<boolean[]>([]);
  const [habits, setHabits] = useState(() => readHabits());
  const last = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const step = answers.length, over = step >= queue.length, hasCards = wallet.cardIds.length > 0;

  useEffect(() => { if (step) heading.current?.focus(); }, [step]);
  useEffect(() => {
    if (!over || !hasCards) return;
    const next = addCheckIn(readHabits(), today);
    writeHabits(next); setHabits(next);
  }, [over, hasCards, today]);

  const answer = (yes: boolean) => {
    if (Date.now() - last.current < TAP_GAP_MS) return;
    last.current = Date.now();
    if (yes) tick(queue[step], true);
    setAnswers(a => [...a, yes]);
  };
  const back = () => {
    if (answers[step - 1]) tick({ ...queue[step - 1], used: true }, true); // takes the tick away again
    setAnswers(a => a.slice(0, -1));
  };

  const header = <PageHeader title="Weekly check-in" what="A few quick questions, so free money doesn’t slip by." />;
  if (!hasCards) return <Page narrow>{header}<NoCardsYet why="Add a card to see this. Then a check-in takes about a minute." /></Page>;

  if (over) {
    const gained = queue.filter((_, n) => answers[n]).reduce((s, i) => s + tickValue(i), 0);
    const left = queue.filter((_, n) => !answers[n]);
    const mile = crossed(start, start + gained);
    return (
      <Page narrow>{header}
        <Card><CardContent>
          <Typography variant="h2" component="h2" ref={heading} tabIndex={-1} data-testid="check-in-done" sx={{ outline: 'none' }}>{queue.length === 0 ? 'Nothing runs out soon' : 'All done for this week'}</Typography>
          <Typography sx={{ mt: 0.5 }}>{gained > 0 ? <>You ticked off <strong>{usd(gained)}</strong>. </> : null}That makes <strong>{usd(yearUsage(cards, wallet, today).used)}</strong> of free money used this year.</Typography>
          <Typography color="text.secondary">{checkInWords(habits, today)}</Typography>
          {mile && <Alert severity="success" sx={{ mt: 2 }}>New milestone: {moneyStepText(mile)}.</Alert>}
          <Stack direction="row" spacing={1} useFlexGap sx={{ mt: 2, flexWrap: 'wrap' }}>
            <LinkButton to="/">Go to Home</LinkButton>
            <LinkButton to="/progress" variant="text">See my progress</LinkButton>
            {queue.length > 0 && <Button onClick={back}>Back</Button>}
          </Stack>
        </CardContent></Card>
        {left.length > 0 && (
          <Section title="Still to use" description="Only use these for things you’d buy anyway.">
            <List disablePadding>{left.map(i => (
              <ListItem key={i.usedKey!} disableGutters divider><ListItemText primary={`${moneyTitle(i.benefit)}, before ${prettyDate(i.endDate!, false)}`} secondary={`${shortName(i.card)}. ${plainify(i.benefit.howToUse ?? i.benefit.description)}`} slotProps={{ primary: { sx: { fontWeight: 600 } } }} /></ListItem>
            ))}</List>
          </Section>
        )}
        <WeeklyReminderButton />
      </Page>
    );
  }

  const i = queue[step], b = i.benefit;
  return (
    <Page narrow>{header}
      <Box>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>Question {step + 1} of {queue.length}</Typography>
        <LinearProgress variant="determinate" value={(step / queue.length) * 100} aria-label="Check-in progress" />
      </Box>
      <Card data-testid="check-in-question"><CardContent>
        <Stack spacing={2}>
          <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
            <Box sx={{ flexShrink: 0 }}><CardArt card={i.card} size="sm" /></Box>
            <Typography color="text.secondary">{shortName(i.card)}, {endsIn(diffDays(today, i.endDate!))}</Typography>
          </Stack>
          <Typography variant="h2" component="h2" ref={heading} tabIndex={-1} sx={{ outline: 'none' }}>Did you use your {moneyTitle(b)}?</Typography>
          <Typography>{plainify(b.howToUse ?? b.description)}</Typography>
          {b.enrollmentRequired && <Typography variant="body2" color="warning.main">Needs a quick sign-up first: turn it on once in your {issuerShort(i.card.issuer)} app.</Typography>}
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
            <Button variant="contained" size="large" onClick={() => answer(true)} sx={{ minHeight: 56, flex: 1 }}>Yes, I used it</Button>
            <Button variant="outlined" size="large" onClick={() => answer(false)} sx={{ minHeight: 56, flex: 1 }}>Not yet</Button>
          </Stack>
          {step > 0 && <Box><Button onClick={back}>Back</Button></Box>}
        </Stack>
      </CardContent></Card>
    </Page>
  );
}
