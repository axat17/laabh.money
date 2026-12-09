import { useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Affix, Alert, Button, Card, Col, Dropdown, Flex, Grid, List, Progress, Row, Statistic, Steps, Tag, Timeline, Typography } from 'antd';
import { ArrowRight, BadgeCheck, CalendarClock, CreditCard, Ellipsis, Gift, Info, Lightbulb, Lock, Plus, Sparkles, Trash2, UserRoundX } from 'lucide-react';
import { LinkButton, useToast } from '../components/common';
import { AnswerPanel, Block, EmptyBlock, PageHeader, TileIcon } from '../components/blocks';
import { CardArt, PictureNote } from '../components/CardArt';
import { CardSearch, PopularCards } from '../components/CardChooser';
import { TellUs } from '../components/Feedback';
import { benefitIcon, categoryIcon } from '../components/icons';
import { useOwnedCards, useValuationCtx } from '../components/ui';
import { buildInstances, moneyLeft, walletSummary } from '../lib/benefits';
import { useData } from '../lib/data';
import { diffDays, parseYMD, prettyDate } from '../lib/dates';
import { compareRates, rateFor } from '../lib/earn';
import { plural, usd } from '../lib/format';
import {
  CATEGORY_TILES, deadlineSentence, endsIn, endsThisMonth, greeting, money100, moneyTitle, nextDeadline, per100, shortName, tipOfDay, upcomingDeadlines,
} from '../lib/plain';
import type { CategoryId } from '../lib/schema';
import { usePageTitle } from '../lib/usePageTitle';
import { useToday } from '../lib/useToday';
import { useWallet } from '../lib/useWallet';
import { palette } from '../theme/palette';
import { TodayPanel } from '../features/v5/TodayPanel';
import DebtHomeCard from '../features/debt/HomeCard';
import { ScorePanel, UsageBar } from '../features/v5/shared';

const longDate = (ymd: string) => { const [y, m, d] = parseYMD(ymd); return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }); };
const ICON = { size: 16, 'aria-hidden': true } as const;
const spark = { color: palette.dark.yellow } as const;

// ---------------------------------------------------------------- first visit
function FirstVisit() {
  const { wallet } = useWallet();
  const has = wallet.cardIds.length > 0;
  const phone = !Grid.useBreakpoint().md;
  return (
    <Flex vertical gap={16}>
      <AnswerPanel aria-labelledby="pitch">
        <Flex vertical gap={16}>
          <div>
            <Typography.Text strong style={spark}>Right card. Every time.</Typography.Text>
            <Typography.Title level={1} id="pitch" className="serif" style={{ fontSize: phone ? 21 : 26, margin: '4px 0 8px' }}>Tell us which credit cards you have. We’ll tell you which card to use, and remind you about free money your cards give you.</Typography.Title>
            <Typography.Text type="secondary" data-testid="page-what">Free. No sign-up. Your info stays on your phone.</Typography.Text>
          </div>
          <CardSearch />
          {!phone && <Steps size="small" current={has ? 1 : 0} aria-label="How it works" responsive={false}
            items={[{ title: 'Pick your cards', icon: <CreditCard {...ICON} /> }, { title: 'See which card to use', icon: <Sparkles {...ICON} /> }, { title: 'Get free-money reminders', icon: <Gift {...ICON} /> }]} />}
        </Flex>
      </AnswerPanel>
      <Card><PopularCards /></Card>
      <Row gutter={[12, 12]} role="list" aria-label="Good to know" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
        {[[BadgeCheck, 'Free', 'No ads. Not part of any bank.'], [UserRoundX, 'No sign-up', 'No account, no email needed.'], [Lock, 'Stays on your device', 'We never see your cards.']].map(([I, t, d]) => {
          const Icon = I as typeof Lock;
          return <Col role="listitem" key={t as string} xs={24} md={8}><Card size="small"><Flex gap={12} align="center"><TileIcon icon={Icon} /><Flex vertical><Typography.Text strong>{t as string}</Typography.Text><Typography.Text type="secondary">{d as string}</Typography.Text></Flex></Flex></Card></Col>;
        })}
      </Row>
      <TellUs kind="missing-card" context="first visit">Can’t find your card? Tell us</TellUs>
      {has && (
        <Affix offsetBottom={phone ? 72 : 16}>
          <LinkButton to="/which-card" type="primary" size={phone ? 'large' : 'middle'} block={phone} icon={<ArrowRight {...ICON} />} iconPlacement="end">Done — show me my results</LinkButton>
        </Affix>
      )}
    </Flex>
  );
}

// ---------------------------------------------------------------- dashboard
const QUICK: CategoryId[] = ['groceries', 'dining', 'gas', 'online-shopping', 'flights', 'transit'];
type Inst = ReturnType<typeof buildInstances>;

function MonthHero({ inst, today }: { inst: Inst; today: string }) {
  // Same definition and number as the first group on Free money ("Use before Dec 31 · ends this month").
  const m = endsThisMonth(inst, today);
  const next = nextDeadline(inst, today);
  const hasFree = inst.some(i => i.benefit.valueUsd > 0);
  let headline: React.ReactNode, sub: React.ReactNode;
  if (!hasFree) { headline = 'Your cards don’t give any free money — that’s OK'; sub = 'Use “Which card?” to get the most back when you shop.'; }
  else if (m.total === 0) { headline = 'No free money ends this month'; sub = next ? 'Your next free money runs out later — see below.' : 'All your free money is used for now. Nice!'; }
  else if (m.left === 0) { headline = `You used all ${money100(m.total)} that ends this month. Nice!`; sub = 'More free money comes back soon.'; }
  else { headline = <>You have <span style={spark}>{money100(m.left)}</span> of free money that ends this month</>; sub = m.used > 0 ? `You’ve used ${money100(m.used)} of ${money100(m.total)} so far.` : `Use it before ${prettyDate(m.end, false)} — tick it off when you do.`; }
  const pct = m.total > 0 ? Math.round((m.used / m.total) * 100) : 0;
  return (
    <AnswerPanel label="This month">
      <Flex vertical gap={12}>
        <Typography.Text strong style={spark}>This month</Typography.Text>
        <div data-testid="month-money">
          <Typography.Title level={2} className="serif" style={{ fontSize: 24, margin: 0 }}>{headline}</Typography.Title>
          <Typography.Text type="secondary">{sub}</Typography.Text>
        </div>
        {m.total > 0 && <>
          <Progress percent={pct} showInfo={false} aria-label="Free money that ends this month, used" aria-valuetext={`${money100(m.used)} of ${money100(m.total)} used`} />
          <Flex gap={32} wrap>
            <Statistic title="Used" value={money100(m.used)} />
            <Statistic title="Ends this month" value={money100(m.left)} data-testid="home-ends-this-month" />
            <Statistic title="Last day" value={prettyDate(m.end, false)} />
          </Flex>
        </>}
        {next && (
          <Typography.Text><CalendarClock size={16} aria-hidden="true" style={{ verticalAlign: -3, marginRight: 6 }} /><strong>{deadlineSentence(next)}</strong> · {prettyDate(next.date, false)} <Tag style={{ marginInlineStart: 6 }}>{Math.max(0, next.days)} {next.days === 1 ? 'day' : 'days'}</Tag></Typography.Text>
        )}
        <div><LinkButton to="/free-money" type="primary" icon={<ArrowRight {...ICON} />} iconPlacement="end">See my free money</LinkButton></div>
      </Flex>
    </AnswerPanel>
  );
}

function WalletRow() {
  const owned = useOwnedCards();
  const { wallet, actions } = useWallet();
  const toast = useToast();
  const remove = (id: string, name: string) => {
    const before = wallet;
    actions.removeCard(id);
    toast({ text: `Removed ${name}`, action: { label: 'Undo', onClick: () => actions.replace(before) } });
  };
  return (
    <Block title="My cards" description="Tap a card to see what it gives you." extra={<Link to="/add">Add a card</Link>}>
      <Row gutter={[12, 12]} role="list" aria-label="My cards" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
        {owned.map(c => (
          <Col role="listitem" key={c.id} xs={12} md={8}>
            <Link to={`/card/${c.id}`} style={{ display: 'block' }}><CardArt card={c} /><span className="sr-only">{shortName(c)}</span></Link>
            <Flex justify="space-between" align="center" gap={4} style={{ marginTop: 6 }}>
              <Flex vertical style={{ minWidth: 0 }}>
                <Link to={`/card/${c.id}`}><Typography.Text strong ellipsis>{shortName(c)}</Typography.Text></Link>
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>{c.annualFeeUsd ? `${usd(c.annualFeeUsd)} a year` : 'No yearly fee'}</Typography.Text>
              </Flex>
              <Dropdown trigger={['click']} placement="bottomRight" menu={{ items: [
                { key: 'see', label: <Link to={`/card/${c.id}`}>See details</Link>, icon: <Info {...ICON} /> },
                { key: 'remove', label: 'Remove', danger: true, icon: <Trash2 {...ICON} />, onClick: () => remove(c.id, shortName(c)) },
              ] }}>
                <Button type="text" style={{ flex: "none" }} aria-label={`More options for ${shortName(c)}`} icon={<Ellipsis size={18} aria-hidden="true" />} />
              </Dropdown>
            </Flex>
          </Col>
        ))}
        <Col role="listitem" xs={12} md={8}>
          <Link to="/add" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, aspectRatio: '1.586', border: '1px dashed currentColor', borderRadius: 8 }}><Plus {...ICON} />Add another card</Link>
        </Col>
      </Row>
      <PictureNote style={{ marginTop: 8 }} />
    </Block>
  );
}

function QuickAnswers({ today }: { today: string }) {
  const owned = useOwnedCards();
  const ctx = useValuationCtx();
  const rows = useMemo(() => QUICK.map(id => {
    const best = owned.map(c => rateFor(c, id, today, ctx)).sort((a, b) => compareRates(a, b, 'value'))[0];
    return { id, tile: CATEGORY_TILES.find(t => t.id === id)!, best };
  }), [owned, today, ctx]);
  return (
    <Block title="Which card should I use?" description="Dollars back for every $100 you spend." extra={<Link to="/which-card">All</Link>}>
      <List dataSource={rows} renderItem={({ id, tile, best }) => (
        <List.Item extra={best && <Typography.Text strong>{money100(per100(best))}</Typography.Text>}>
          <List.Item.Meta avatar={<TileIcon icon={categoryIcon(id)} />} title={<Link to={`/which-card/${id}`}>{tile.label}</Link>} description={best ? shortName(best.card) : undefined} />
        </List.Item>
      )} />
    </Block>
  );
}

function ComingUp({ inst, today }: { inst: Inst; today: string }) {
  const items = upcomingDeadlines(inst, today, 5);
  return (
    <Block title="Coming up" description="Free money that runs out soon." extra={<Link to="/calendar">Calendar</Link>}>
      {items.length ? (
        <Timeline items={items.map(i => {
          const days = diffDays(today, i.endDate!);
          const Icon = benefitIcon(i.benefit.name);
          return {
            key: i.usedKey!, color: days <= 14 ? 'orange' : undefined, icon: undefined,
            content: <div><Typography.Text type="secondary"><Icon {...ICON} style={{ verticalAlign: -3, marginRight: 4 }} />{prettyDate(i.endDate!, false)} · {endsIn(days).replace(/^ends /, '')}</Typography.Text><br /><Typography.Text strong>{moneyTitle(i.benefit)}</Typography.Text><br /><Typography.Text type="secondary">from your {shortName(i.card)}</Typography.Text></div>,
          };
        })} />
      ) : <EmptyBlock title="Nothing runs out soon">You’re all set for now.</EmptyBlock>}
    </Block>
  );
}

function YearStats({ today }: { today: string }) {
  const { cards } = useData();
  const { wallet } = useWallet();
  const ml = useMemo(() => moneyLeft(cards, wallet, today), [cards, wallet, today]);
  const fees = useMemo(() => walletSummary(cards, wallet.cardIds).totalFees, [cards, wallet.cardIds]);
  return (
    <Block title={`${today.slice(0, 4)} so far`}>
      <Flex vertical gap={12}>
        <Flex gap={24} wrap>
          <Statistic title="Used this year" value={usd(ml.used)} />
          <Statistic title="Still to use this year" value={usd(ml.remaining)} />
          <Statistic title="Yearly fees" value={usd(fees)} />
        </Flex>
        {ml.used + ml.remaining > 0 && <UsageBar />}
      </Flex>
    </Block>
  );
}

function Dashboard() {
  const { cards } = useData();
  const { wallet } = useWallet();
  const owned = useOwnedCards();
  const today = useToday();
  const inst = useMemo(() => buildInstances(cards, wallet, today), [cards, wallet, today]);
  const tip = tipOfDay(inst, today);
  return (
    <Flex vertical gap={16}>
      <PageHeader docTitle={false} eyebrow={<>{greeting(new Date().getHours())} · {longDate(today)}</>} title={`You have ${plural(owned.length, 'card')}.`} what="Here’s your free money, and the best card for what you buy." />
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={15}>
          <Flex vertical gap={16}>
            <MonthHero inst={inst} today={today} />
            <QuickAnswers today={today} />
            <TodayPanel />
            <WalletRow />
          </Flex>
        </Col>
        <Col xs={24} lg={9}>
          <Flex vertical gap={16}>
            <ComingUp inst={inst} today={today} />
            <YearStats today={today} />
            <ScorePanel compact />
            <DebtHomeCard />
            {tip
              ? <Alert type="info" showIcon icon={<Lightbulb size={16} aria-hidden="true" />} title="Tip of the day" description={tip} />
              : <Tag color="success" icon={<BadgeCheck size={14} aria-hidden="true" />} style={{ alignSelf: 'flex-start' }}>Nothing to tick off right now</Tag>}
          </Flex>
        </Col>
      </Row>
    </Flex>
  );
}

export default function HomePage() {
  usePageTitle();
  const { wallet } = useWallet();
  // Someone who arrives with no cards stays on the picker until they tap "Done".
  const [onboarding] = useState(() => wallet.cardIds.length === 0);
  const loaded = !!(useLocation().state as { loaded?: number } | null)?.loaded; // cards just came from a secret link
  return wallet.cardIds.length && (!onboarding || loaded) ? <Dashboard /> : <FirstVisit />;
}
