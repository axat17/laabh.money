import { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Card, CardContent, List, ListItem, ListText, Progress, Stack, Text } from '../../ui';
import { CardLogo } from '../../components/CardLogo';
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
          <Text variant="h2" component="h2" ref={heading} tabIndex={-1} data-testid="check-in-done">{queue.length === 0 ? 'Nothing runs out soon' : 'All done for this week'}</Text>
          <Text style={{ marginTop: 4 }}>{gained > 0 ? <>You ticked off <strong>{usd(gained)}</strong>. </> : null}That makes <strong>{usd(yearUsage(cards, wallet, today).used)}</strong> of free money used this year.</Text>
          <Text color="secondary">{checkInWords(habits, today)}</Text>
          {mile && <Alert severity="success" style={{ marginTop: 16 }}>New milestone: {moneyStepText(mile)}.</Alert>}
          <Stack direction="row" spacing={1} style={{ marginTop: 16, flexWrap: 'wrap' }}>
            <LinkButton to="/">Go to Home</LinkButton>
            <LinkButton to="/progress" variant="text">See my progress</LinkButton>
            {queue.length > 0 && <Button onClick={back}>Back</Button>}
          </Stack>
        </CardContent></Card>
        {left.length > 0 && (
          <Section title="Still to use" description="Only use these for things you’d buy anyway.">
            <List>{left.map(i => (
              <ListItem key={i.usedKey!} divider><ListText primary={`${moneyTitle(i.benefit)}, before ${prettyDate(i.endDate!, false)}`} secondary={`${shortName(i.card)}. ${plainify(i.benefit.howToUse ?? i.benefit.description)}`} bold /></ListItem>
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
        <Text variant="body2" color="secondary" style={{ marginBottom: 4 }}>Question {step + 1} of {queue.length}</Text>
        <Progress value={(step / queue.length) * 100} aria-label="Check-in progress" />
      </Box>
      <Card data-testid="check-in-question"><CardContent>
        <Stack spacing={2}>
          <Stack direction="row" spacing={2} style={{ alignItems: 'center' }}>
            <Box style={{ flexShrink: 0 }}><CardLogo card={i.card} /></Box>
            <Text color="secondary">{shortName(i.card)}, {endsIn(diffDays(today, i.endDate!))}</Text>
          </Stack>
          <Text variant="h2" component="h2" ref={heading} tabIndex={-1}>Did you use your {moneyTitle(b)}?</Text>
          <Text>{plainify(b.howToUse ?? b.description)}</Text>
          {b.enrollmentRequired && <Text variant="body2" color="warning">Needs a quick sign-up first: turn it on once in your {issuerShort(i.card.issuer)} app.</Text>}
          <Stack direction="column" spacing={1}>
            <Button variant="contained" size="large" onClick={() => answer(true)} style={{ flex: 1 }}>Yes, I used it</Button>
            <Button variant="outlined" size="large" onClick={() => answer(false)} style={{ flex: 1 }}>Not yet</Button>
          </Stack>
          {step > 0 && <Box><Button onClick={back}>Back</Button></Box>}
        </Stack>
      </CardContent></Card>
    </Page>
  );
}
