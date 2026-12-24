import { useId, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Alert, Box, Button, Progress, Stack, Text, TextField } from '../../ui';
import { addDays, addMonths, diffDays, prettyDate } from '../../lib/dates';
import type { IcsEvent } from '../../lib/ics';
import { shortName } from '../../lib/plain';
import type { Card } from '../../lib/schema';
import { bonusStatus } from '../../lib/tools/planner';
import { bonusWords, paceWords } from '../../lib/tools/words';
import { useToday } from '../../lib/useToday';
import { parseMoney } from '../../lib/v5/purchase';
import { Details, EmptyState, LinkButton, Page, PageHeader, Section } from '../../components/common';
import { CardLogo } from '../../components/CardLogo';
import { CalendarButton, dollars, Stepper, useToolCtx } from './shared';

/** "I just spent $40": add (or take away) a purchase instead of retyping the total. */
function AddPurchase({ name, onAdd }: { name: string; onAdd: (delta: number) => void }) {
  const id = useId();
  const [t, setT] = useState('');
  const n = parseMoney(t);
  return (
    <Stack spacing={0.5}>
      <Text component="label" htmlFor={id}>Add a purchase</Text>
      <Stack direction="row" spacing={1} style={{ flexWrap: 'wrap' }}>
        <TextField id={id} placeholder="Like 40" value={t} onChange={e => setT(e.target.value.replace(/[^0-9.,]/g, ''))} style={{ width: 160 }}
          inputMode={'decimal'} aria-label={`Amount to add to ${name}`} start="$" />
        <>
          <Button variant="outlined" disabled={!(n > 0)} aria-label={`Add ${dollars(n)} to ${name}`} onClick={() => { onAdd(n); setT(''); }}>Add</Button>
          <Button variant="outlined" disabled={!(n > 0)} aria-label={`Take ${dollars(n)} away from ${name}`} onClick={() => { onAdd(-n); setT(''); }}>Take away</Button>
        </>
      </Stack>
    </Stack>
  );
}

function BonusCard({ c }: { c: Card }) {
  const { wallet, actions } = useToolCtx();
  const today = useToday();
  const id = useId();
  const b = c.signupBonus!; const p = wallet.bonusProgress[c.id];
  const st = p ? bonusStatus(p.startDate, b.months, b.spendUsd, p.spentUsd, today, addMonths, diffDays) : null;
  const pace = st ? paceWords(st.remaining, st.daysLeft) : null;
  return (
    <Section aria-labelledby={`b-${c.id}`} data-testid={`bonus-${c.id}`}>
      <Stack direction="row" spacing={1.5} style={{ alignItems: 'center', marginBottom: 12 }}>
        <CardLogo card={c} />
        <Box style={{ flex: 1, minWidth: 0 }}>
          <Text variant="h3" component="h3" id={`b-${c.id}`}><RouterLink to={`/card/${c.id}`}>{shortName(c)}</RouterLink></Text>
          <Text>Spend {dollars(b.spendUsd)} in {b.months} months and get <strong>{bonusWords(b)}</strong>{b.estValueUsd != null && b.unit !== 'usd' ? <> (about <strong>{dollars(b.estValueUsd)}</strong>)</> : null}.</Text>
        </Box>
      </Stack>
      <Stack spacing={1.5}>
        <TextField id={id} type="date" label="When did you get this card?" style={{ maxWidth: 240 }} value={p?.startDate ?? ''} max={today}
          onChange={e => actions.setBonus(c.id, e.target.value ? { startDate: e.target.value, spentUsd: p?.spentUsd ?? 0 } : null)} />
        {!p || !st ? <Text color="secondary">Tell us the day you got it, and we’ll show how much to spend each week.</Text> : <>
          <Stepper label="How much have you spent on it so far?" value={p.spentUsd} onChange={v => actions.setBonus(c.id, { startDate: p.startDate, spentUsd: v })} step={100} />
          <AddPurchase name={shortName(c)} onAdd={d => actions.setBonus(c.id, { startDate: p.startDate, spentUsd: Math.max(0, p.spentUsd + d) })} />
          <Stack spacing={1}>
            <Progress color={st.done ? 'success' : 'primary'} value={Math.round((Math.min(p.spentUsd, b.spendUsd) / b.spendUsd) * 100)} aria-label="Welcome bonus progress" />
            {st.done ? <Alert severity="success">You did it! The bonus should show up in a few weeks.</Alert>
              : st.expired ? <Alert severity="warning">{`The time for this bonus ended on ${prettyDate(st.deadline)}. Your bank can tell you more.`}</Alert>
              : <>
                <Text data-testid="bonus-left">You’ve spent {dollars(p.spentUsd)} of {dollars(b.spendUsd)}. <strong>{dollars(st.remaining)} to go by {prettyDate(st.deadline)}</strong>.</Text>
                <Text data-testid="bonus-pace"><strong>{st.daysLeft} {st.daysLeft === 1 ? 'day' : 'days'} left.</strong>{pace ? ` Spend ${pace} to make it.` : ''}</Text>
              </>}
          </Stack>
        </>}
      </Stack>
    </Section>
  );
}

export default function BonusesPage() {
  const { owned, wallet } = useToolCtx();
  const today = useToday();
  const list = owned.filter(c => c.signupBonus);
  const events: IcsEvent[] = [];
  for (const c of list) {
    const p = wallet.bonusProgress[c.id]; const b = c.signupBonus!;
    if (!p) continue;
    const st = bonusStatus(p.startDate, b.months, b.spendUsd, p.spentUsd, today, addMonths, diffDays);
    if (st.deadline < today || st.done) continue;
    events.push({ uid: `${c.id}-bonus-deadline`, date: st.deadline, summary: `Last day for your ${shortName(c)} welcome bonus`, description: `Spend ${dollars(b.spendUsd)} in total by today to get ${bonusWords(b)}.` });
    const early = addDays(st.deadline, -14); if (early >= today) events.push({ uid: `${c.id}-bonus-2wk`, date: early, summary: `2 weeks left: ${shortName(c)} welcome bonus`, description: `Check how much you still need to spend.` });
  }
  return (
    <Page>
      <PageHeader title="Welcome bonus tracker" what="New cards give a big welcome bonus if you spend enough in the first few months. See how close you are." />
      {!list.length ? (
        <EmptyState title="No welcome bonus to track" role="status" action={<LinkButton to="/">Add a card</LinkButton>}>
          None of your cards have a welcome bonus we know about. Just got a new card? Add it, and it will show up here.
        </EmptyState>
      ) : <Stack spacing={2}>
        {list.map(c => <BonusCard key={c.id} c={c} />)}
        <Box><CalendarButton events={events} name="PerkPilot welcome bonuses" file="perkpilot-welcome-bonus.ics" /></Box>
        <Details title="Good to know"><Stack spacing={1}>
          {list.filter(c => c.signupBonus?.note).map(c => <Text key={c.id}>{shortName(c)}: {c.signupBonus!.note}</Text>)}
          <Text>We guess the last day by adding the months to the day you got the card. Your bank’s offer letter has the exact date.</Text>
        </Stack></Details>
      </Stack>}
    </Page>
  );
}
