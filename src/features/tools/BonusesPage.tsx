import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Button, Collapse, Flex, Input, Progress, Space, Typography } from '../../components/kit';
import { Plus } from 'lucide-react';
import { addDays, addMonths, diffDays, prettyDate } from '../../lib/dates';
import type { IcsEvent } from '../../lib/ics';
import { shortName } from '../../lib/plain';
import type { Card } from '../../lib/schema';
import { bonusStatus } from '../../lib/tools/planner';
import { bonusWords, paceWords } from '../../lib/tools/words';
import { useToday } from '../../lib/useToday';
import { parseMoney } from '../../lib/v5/purchase';
import { LinkButton, Page } from '../../components/common';
import { Block, EmptyBlock, PageHeader } from '../../components/blocks';
import { CardArt } from '../../components/CardArt';
import { CalendarButton, dollars, Stepper, useToolCtx } from './shared';

/** "I just spent $40": add (or take away) a purchase instead of retyping the total. */
function AddPurchase({ name, onAdd }: { name: string; onAdd: (delta: number) => void }) {
  const id = useId();
  const [t, setT] = useState('');
  const n = parseMoney(t);
  return (
    <Flex vertical gap={4}>
      <label htmlFor={id}>Add a purchase</label>
      <Space.Compact block>
        <Input id={id} prefix="$" inputMode="decimal" placeholder="Like 40" value={t} onChange={e => setT(e.target.value.replace(/[^0-9.,]/g, ''))} aria-label={`Amount to add to ${name}`} />
        <Button disabled={!(n > 0)} aria-label={`Add ${dollars(n)} to ${name}`} onClick={() => { onAdd(n); setT(''); }}>Add</Button>
        <Button disabled={!(n > 0)} aria-label={`Take ${dollars(n)} away from ${name}`} onClick={() => { onAdd(-n); setT(''); }}>Take away</Button>
      </Space.Compact>
    </Flex>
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
    <Block aria-labelledby={`b-${c.id}`} data-testid={`bonus-${c.id}`}>
      <Flex gap={12} align="center" style={{ marginBottom: 12 }}>
        <CardArt card={c} size="sm" />
        <div style={{ flex: 1, minWidth: 0 }}>
          <Typography.Title level={3} id={`b-${c.id}`} style={{ margin: 0, fontSize: 16 }}><Link to={`/card/${c.id}`}>{shortName(c)}</Link></Typography.Title>
          <p style={{ margin: 0 }}>Spend {dollars(b.spendUsd)} in {b.months} months → get <strong>{bonusWords(b)}</strong>{b.estValueUsd != null && b.unit !== 'usd' ? <> (about <strong>{dollars(b.estValueUsd)}</strong>)</> : null}.</p>
        </div>
      </Flex>
      <Flex vertical gap={12}>
        <Flex vertical gap={4}>
          <label htmlFor={id}>When did you get this card?</label>
          <Input id={id} type="date" style={{ maxWidth: 220 }} value={p?.startDate ?? ''} max={today} onChange={e => actions.setBonus(c.id, e.target.value ? { startDate: e.target.value, spentUsd: p?.spentUsd ?? 0 } : null)} />
        </Flex>
        {!p || !st ? <Typography.Text type="secondary">Tell us the day you got it, and we’ll show how much to spend each week.</Typography.Text> : <>
          <Stepper label="How much have you spent on it so far?" value={p.spentUsd} onChange={v => actions.setBonus(c.id, { startDate: p.startDate, spentUsd: v })} step={100} />
          <AddPurchase name={shortName(c)} onAdd={d => actions.setBonus(c.id, { startDate: p.startDate, spentUsd: Math.max(0, p.spentUsd + d) })} />
          <Flex vertical gap={8}>
            <Progress percent={Math.round((Math.min(p.spentUsd, b.spendUsd) / b.spendUsd) * 100)} status={st.done ? 'success' : 'normal'} aria-label="Welcome bonus progress" />
            {st.done ? <Alert type="success" showIcon title="You did it! The bonus should show up in a few weeks." />
              : st.expired ? <Alert type="warning" showIcon title={`The time for this bonus ended on ${prettyDate(st.deadline)}. Your bank can tell you more.`} />
              : <>
                <p style={{ margin: 0 }} data-testid="bonus-left">You’ve spent {dollars(p.spentUsd)} of {dollars(b.spendUsd)}. <strong>{dollars(st.remaining)} to go by {prettyDate(st.deadline)}</strong>.</p>
                <p style={{ margin: 0 }} data-testid="bonus-pace"><strong>{st.daysLeft} {st.daysLeft === 1 ? 'day' : 'days'} left.</strong>{pace ? ` Spend ${pace} to make it.` : ''}</p>
              </>}
          </Flex>
        </>}
      </Flex>
    </Block>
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
        <EmptyBlock title="No welcome bonus to track" role="status" action={<LinkButton to="/" type="primary" icon={<Plus size={16} aria-hidden="true" />}>Add a card</LinkButton>}>
          None of your cards have a welcome bonus we know about. Just got a new card? Add it, and it will show up here.
        </EmptyBlock>
      ) : <>
        <Flex vertical gap={16}>
          {list.map(c => <BonusCard key={c.id} c={c} />)}
          <div><CalendarButton events={events} name="PerkPilot welcome bonuses" file="perkpilot-welcome-bonus.ics" /></div>
          <Collapse items={[{ key: 'g', label: 'Good to know', children: <Flex vertical gap={8}>
            {list.filter(c => c.signupBonus?.note).map(c => <p key={c.id} style={{ margin: 0 }}>{shortName(c)}: {c.signupBonus!.note}</p>)}
            <p style={{ margin: 0 }}>We guess the last day by adding the months to the day you got the card. Your bank’s offer letter has the exact date.</p>
          </Flex> }]} />
        </Flex>
      </>}
    </Page>
  );
}
