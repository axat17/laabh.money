import { Link } from 'react-router-dom';
import { Col, Collapse, Flex, List, Progress, Row, Tag, Typography } from '../../components/kit';
import { Plus, Power } from 'lucide-react';
import { addDays, nextQuarter, quarterOf } from '../../lib/dates';
import type { IcsEvent } from '../../lib/ics';
import { issuerShort, plainify, shortName, tileFor } from '../../lib/plain';
import type { Card, RotatingQuarter } from '../../lib/schema';
import { blockEnd, blockStart, blockWords } from '../../lib/tools/words';
import { useToday } from '../../lib/useToday';
import { LinkButton, Page } from '../../components/common';
import { Block, PageHeader } from '../../components/blocks';
import { CardArt } from '../../components/CardArt';
import { CalendarButton, dollars, Stepper, useLocal, useToolCtx } from './shared';

/** "Grocery stores, dining" — the bank's own label, cleaned of notes in brackets. */
const whereWords = (r: RotatingQuarter) => r.label ? plainify(r.label.replace(/;.*$/, '').replace(/\s*\(excl\.?\s*/i, ' (not ')) : r.categories.map(c => tileFor(c)?.label ?? c).join(', ');

export default function RotatingPage() {
  const { owned, cards, ctx } = useToolCtx();
  const today = useToday();
  const [spent, setSpent] = useLocal<Record<string, number>>('perkpilot.rotating.spent', {});
  const cq = quarterOf(today), nq = nextQuarter(cq);
  const rot = owned.filter(c => c.rotatingSchedule.length > 0);
  const find = (c: Card, q: { year: number; quarter: number }) => c.rotatingSchedule.find(r => r.year === q.year && r.quarter === q.quarter);
  const per100 = (c: Card, r: RotatingQuarter) => Math.round(r.multiplier * (ctx.currencies.find(x => x.id === c.currencyId)?.cppDefault ?? 1) * 100) / 100;
  const events: IcsEvent[] = [];
  for (const c of rot) for (const q of [cq, nq]) {
    const r = find(c, q); if (!r) continue;
    const start = blockStart(q.year, q.quarter), name = shortName(c);
    if (r.activationRequired) {
      const early = addDays(start, -14);
      events.push({ uid: `${c.id}-${q.year}-${q.quarter}-activate`, date: start > today ? (early > today ? early : today) : today, summary: `Turn on your ${name} bonus (${blockWords(q.quarter)})`, description: `Extra money back at: ${whereWords(r)}. Turn it on in your ${issuerShort(c.issuer)} app or website.` });
    }
    events.push({ uid: `${c.id}-${q.year}-${q.quarter}-end`, date: blockEnd(q.year, q.quarter), summary: `Last day of your ${name} bonus (${blockWords(q.quarter)})`, description: r.capUsd ? `The bonus counts on the first ${dollars(r.capUsd)} you spend.` : undefined });
  }
  const block = (c: Card, q: { year: number; quarter: number }, now: boolean) => {
    const r = find(c, q);
    const when = `${now ? 'Right now' : 'Next'} (${blockWords(q.quarter)})`;
    const title = <Typography.Title level={3} style={{ fontSize: 14, margin: 0 }}>{when}</Typography.Title>;
    if (!r) return <Flex vertical gap={4}>{title}<Typography.Text type="secondary">The bank hasn’t said yet. We’ll show it here when they do.</Typography.Text></Flex>;
    const key = `${c.id}|${r.year}Q${r.quarter}`; const s = spent[key] ?? 0;
    return (
      <Flex vertical gap={6} align="flex-start" style={{ width: '100%' }}>
        {title}
        <Typography.Text strong>{whereWords(r)}</Typography.Text>
        <span>About <strong>{dollars(per100(c, r))}</strong> back for every $100{r.capUsd ? `, on up to ${dollars(r.capUsd)}` : ''}.</span>
        {r.activationRequired && <Tag color="processing" icon={<Power size={12} aria-hidden="true" />}>Turn it on first in your {issuerShort(c.issuer)} app</Tag>}
        {now && r.capUsd && <Flex vertical gap={8} style={{ width: '100%' }}>
          <Stepper label="How much have you spent there so far?" value={s} onChange={v => setSpent({ ...spent, [key]: v })} step={50} />
          <Progress percent={Math.round((Math.min(s, r.capUsd) / r.capUsd) * 100)} aria-label="Bonus used" />
          <span>{s >= r.capUsd ? 'You used the whole bonus. Now use another card here.' : `${dollars(r.capUsd - s)} left at the bonus.`}</span>
        </Flex>}
      </Flex>
    );
  };
  const examples = cards.filter(c => c.rotatingSchedule.length > 0 && c.status === 'open');
  return (
    <Page>
      <PageHeader title="Bonus stores that change every 3 months" what="Some cards give extra money back at different stores every 3 months. You have to turn it on each time." />
      {!rot.length ? (
        <Block title="None of your cards do this. That’s okay!" description="Cards like these do:" role="status">
          <Flex vertical gap={12} align="flex-start">
            <List style={{ width: '100%' }} dataSource={examples} renderItem={c => { const r = find(c, cq); return <List.Item key={c.id}><List.Item.Meta avatar={<CardArt card={c} size="sm" />} title={<Link to={`/card/${c.id}`}>{shortName(c)}</Link>} description={r ? `Right now: ${whereWords(r)}` : undefined} /></List.Item>; }} />
            <LinkButton to="/" type="primary" icon={<Plus size={16} aria-hidden="true" />}>Add a card</LinkButton>
          </Flex>
        </Block>
      ) : (
        <Flex vertical gap={16}>
          {rot.map(c => (
            <Block key={c.id} aria-labelledby={`r-${c.id}`} data-testid={`rot-${c.id}`}>
              <Flex gap={12} align="center" style={{ marginBottom: 12 }}><CardArt card={c} size="sm" /><Typography.Title level={3} id={`r-${c.id}`} style={{ margin: 0, fontSize: 16 }}><Link to={`/card/${c.id}`}>{shortName(c)}</Link></Typography.Title></Flex>
              <Row gutter={[16, 16]}><Col xs={24} md={12}>{block(c, cq, true)}</Col><Col xs={24} md={12}>{block(c, nq, false)}</Col></Row>
            </Block>
          ))}
          <div><CalendarButton events={events} name="PerkPilot bonus stores" file="perkpilot-bonus-stores.ics" /></div>
          <Collapse items={[{ key: 'g', label: 'Good to know', children: <p style={{ margin: 0 }}>Banks pick the stores. Sometimes we show them before the bank has said for sure — always check your bank’s app.</p> }]} />
        </Flex>
      )}
    </Page>
  );
}
