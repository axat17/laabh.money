import { useDeferredValue, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, BadgeCheck, CalendarClock, CreditCard, Ellipsis, Gift, Info, Lightbulb, Lock, Plus, Search, Sparkles, Trash2, UserRoundX } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Alert, Button, Card, Col, Dropdown, Flex, Grid, List, Progress, Row, Statistic, Steps, StickyBar, Tag, Timeline, Typography } from '../components/kit';
import { Combobox } from '../components/Combobox';
import { LinkButton, spark, useToast } from '../components/common';
import { AnswerPanel, Block, EmptyBlock, TileIcon } from '../components/blocks';
import { CardArt, PictureNote } from '../components/CardArt';
import { CardSearch, PopularCards } from '../components/CardChooser';
import { TellUs } from '../components/Feedback';
import { benefitIcon, categoryIcon } from '../components/icons';
import { useOwnedCards, useValuationCtx } from '../components/walletUi';
import { buildInstances, moneyLeft, walletSummary } from '../lib/benefits';
import { useData } from '../lib/data';
import { diffDays, parseYMD, prettyDate } from '../lib/dates';
import { compareRates, rateFor } from '../lib/earn';
import { usd } from '../lib/format';
import {
  CATEGORY_TILES, deadlineSentence, endsIn, endsThisMonth, money100, moneyTitle, nextDeadline, per100, shortName, tileFor, tipOfDay, upcomingDeadlines,
} from '../lib/plain';
import type { CategoryId } from '../lib/schema';
import { searchMerchants } from '../lib/search';
import { usePageTitle } from '../lib/usePageTitle';
import { useToday } from '../lib/useToday';
import { useWallet } from '../lib/useWallet';
import { moreToGet } from '../lib/v5/moreToGet';
import { TodayPanel } from '../features/v5/TodayPanel';
import DebtHomeCard from '../features/debt/HomeCard';
import { ScorePanel, UsageBar, useSpend } from '../features/v5/shared';

const ICON = { size: 16, 'aria-hidden': true } as const;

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
            <Typography.Text strong style={spark}>Make every swipe count.</Typography.Text>
            <Typography.Title level={1} id="pitch" className="h-display" style={{ fontSize: phone ? 20 : 24, margin: '4px 0 8px' }}>Tell us which credit cards you have. We’ll tell you which card to use, and remind you about free money your cards give you.</Typography.Title>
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
        <StickyBar offset={phone ? 72 : 16}>
          <LinkButton to="/which-card" type="primary" size={phone ? 'large' : 'middle'} block={phone} icon={<ArrowRight {...ICON} />} iconPlacement="end">Done — show me my results</LinkButton>
        </StickyBar>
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
  else { headline = <>You have <span className="text-success">{money100(m.left)}</span> of free money that ends this month</>; sub = m.used > 0 ? `You’ve used ${money100(m.used)} of ${money100(m.total)} so far.` : `Use it before ${prettyDate(m.end, false)} — tick it off when you do.`; }
  const pct = m.total > 0 ? Math.round((m.used / m.total) * 100) : 0;
  return (
    <Block title="This month">
      <Flex vertical gap={12}>
        <div data-testid="month-money">
          <Typography.Title level={3} className="h-display text-xl leading-7 md:text-2xl md:leading-8">{headline}</Typography.Title>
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
          <Typography.Text><CalendarClock size={16} aria-hidden="true" style={{ verticalAlign: -3, marginRight: 6 }} /><strong>{deadlineSentence(next)}</strong> · {prettyDate(next.date, false)} <Tag className="ms-1.5">{Math.max(0, next.days)} {next.days === 1 ? 'day' : 'days'}</Tag></Typography.Text>
        )}
        <div><LinkButton to="/free-money" icon={<ArrowRight {...ICON} />} iconPlacement="end">See my free money</LinkButton></div>
      </Flex>
    </Block>
  );
}

/** "Where are you shopping today?": the way into Which card. Picking a store goes straight to its answer; the button sends what was typed. */
function HomeSearch() {
  const { merchants, categoryById } = useData();
  const nav = useNavigate();
  const [text, setText] = useState('');
  const q = useDeferredValue(text);
  const found = useMemo(() => (q.trim() ? searchMerchants(merchants, q).slice(0, 8) : []), [merchants, q]);
  const count = `${(Math.floor(merchants.length / 100) * 100).toLocaleString('en-US')}+`;
  const options = useMemo(() => found.map(m => ({
    id: m.name,
    label: <Flex align="center" gap={12}><TileIcon icon={categoryIcon(m.category)} /><Flex vertical style={{ minWidth: 0 }}><Typography.Text strong ellipsis>{m.name}</Typography.Text><Typography.Text type="secondary" ellipsis className="text-sm">{tileFor(m.category)?.label ?? categoryById(m.category)?.label}</Typography.Text></Flex></Flex>,
  })), [found, categoryById]);
  const go = () => nav(text.trim() ? `/which-card?q=${encodeURIComponent(text.trim())}` : '/which-card');
  return (
    <section aria-label="Find the best card for a store" className="flex flex-col gap-2">
      <form role="search" onSubmit={e => { e.preventDefault(); go(); }} className="flex flex-col gap-2 rounded-xl border bg-card p-2 shadow-[var(--shadow-card)] focus-within:ring-2 focus-within:ring-ring sm:flex-row sm:items-center">
        <label htmlFor="home-search" className="sr-only">Where are you shopping today? Search {count} stores</label>
        <Combobox id="home-search" value={text} onValueChange={setText} options={options} onPick={name => nav(`/which-card/store/${encodeURIComponent(name)}`)} aria-describedby="home-search-help"
          prefix={<Search size={18} aria-hidden="true" />} placeholder="Where are you shopping today?" inputClassName="h-12 border-0 bg-transparent shadow-none focus-visible:ring-0" enterKeyHint="search"
          notFound="We don’t know that store yet. Tap “Find my best card” to look by kind of shopping." />
        <Button type="primary" htmlType="submit" size="large" className="sm:shrink-0" data-primary="">Find my best card</Button>
      </form>
      <Typography.Text type="secondary" id="home-search-help" className="px-2 text-sm">Search {count} stores, like Costco, Uber or Amazon.</Typography.Text>
    </section>
  );
}

/** The one thing most worth doing next: soonest-ending free money (amber when it ends within 30 days), else the biggest "More you can get" tip. */
function NextOpportunity({ inst, today }: { inst: Inst; today: string }) {
  const owned = useOwnedCards();
  const ctx = useValuationCtx();
  const { wallet } = useWallet();
  const { spend } = useSpend();
  const next = nextDeadline(inst, today);
  const tips = useMemo(() => moreToGet({ owned, wallet, spend, today, ctx, creditPct: wallet.settings.creditUsagePct }), [owned, wallet, spend, today, ctx]);
  const best = [...tips.all].sort((a, b) => b.valueUsd - a.valueUsd)[0];
  let label: string, title: string, body: string, to: string, cta: string;
  if (next) { label = 'Expiring free money'; title = deadlineSentence(next); body = `Use it before ${prettyDate(next.date, false)} (${Math.max(0, next.days)} ${next.days === 1 ? 'day' : 'days'} left). Tick it off when you do.`; to = '/free-money'; cta = 'See my free money'; }
  else if (best) { label = 'Your next opportunity'; title = best.title; body = best.body; to = best.to; cta = 'See how'; }
  else { label = 'Your next opportunity'; title = 'You’re all set for now'; body = 'Nothing runs out soon. Check which card is best at your next store.'; to = '/which-card'; cta = 'Which card should I use?'; }
  const urgent = !!next && next.days <= 30;
  return (
    <div role="region" aria-label="Your next opportunity" data-testid="next-opportunity" className={cn('flex flex-col justify-between gap-4 rounded-xl border border-l-4 bg-card p-5 shadow-[var(--shadow-card)]', urgent ? 'border-l-warning' : 'border-l-brand')}>
      <div className="flex flex-col gap-1.5">
        <span className={cn('text-xs font-semibold tracking-wide uppercase', urgent ? 'text-warning' : 'text-brand-text')}>{label}</span>
        <Typography.Title level={2} className="h-display text-lg leading-7">{title}</Typography.Title>
        <Typography.Paragraph type="secondary">{body}</Typography.Paragraph>
      </div>
      <div><LinkButton to={to} type={next ? 'primary' : 'default'} icon={<ArrowRight {...ICON} />} iconPlacement="end">{cta}</LinkButton></div>
    </div>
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
    <section aria-labelledby="my-cards-h" className="flex flex-col gap-3">
      <Flex justify="space-between" align="flex-end" gap={12}>
        <div>
          <Typography.Title level={2} id="my-cards-h" className="h-display text-lg leading-7">My cards</Typography.Title>
          <Typography.Text type="secondary">You have {owned.length} {owned.length === 1 ? 'card' : 'cards'}. Tap a card to see what it gives you.</Typography.Text>
        </div>
        <Link to="/add" className="inline-flex min-h-11 shrink-0 items-center gap-1 font-medium text-brand-text">View all cards{owned.length > 4 ? ` (${owned.length})` : ''}<ArrowRight {...ICON} /></Link>
      </Flex>
      <ul role="list" aria-label="My cards" className="m-0 flex list-none snap-x gap-3 overflow-x-auto p-0 pb-2 md:grid md:grid-cols-2 md:overflow-visible">
        {owned.slice(0, 4).map(c => (
          <li key={c.id} className="relative w-[min(56vw,200px)] shrink-0 snap-start md:w-auto">
            <Link to={`/card/${c.id}`} className="block rounded-xl"><CardArt card={c} /><span className="sr-only">{shortName(c)}</span></Link>
            <Flex justify="space-between" align="center" gap={4} className="mt-2">
              <Flex vertical style={{ minWidth: 0 }}>
                <Link to={`/card/${c.id}`}><Typography.Text strong ellipsis>{shortName(c)}</Typography.Text></Link>
                <Typography.Text type="secondary" className="text-xs">{c.annualFeeUsd ? `${usd(c.annualFeeUsd)} a year` : 'No yearly fee'}</Typography.Text>
              </Flex>
              <Dropdown items={[
                { key: 'see', label: <Link to={`/card/${c.id}`}>See details</Link>, icon: <Info {...ICON} /> },
                { key: 'remove', label: 'Remove', danger: true, icon: <Trash2 {...ICON} />, onClick: () => remove(c.id, shortName(c)) },
              ]}>
                <Button type="text" className="size-11 shrink-0 px-0" aria-label={`More options for ${shortName(c)}`} icon={<Ellipsis size={18} aria-hidden="true" />} />
              </Dropdown>
            </Flex>
          </li>
        ))}
        {owned.length <= 3 && <li className="w-[min(56vw,200px)] shrink-0 snap-start md:w-auto">
          <Link to="/add" className="flex aspect-[1.586] items-center justify-center gap-2 rounded-xl border-2 border-dashed border-input text-sm font-medium hover:bg-accent"><Plus {...ICON} />Add another card</Link>
        </li>}
      </ul>
      <PictureNote />
    </section>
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
    <Block title="Which card should I use?" description="Best card from the cards you have, in dollars back per $100 spent (usual rate, before caps)." extra={<Link to="/which-card">All categories</Link>}>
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
  const left = useMemo(() => moneyLeft(cards, wallet, today), [cards, wallet, today]);
  const tip = tipOfDay(inst, today);
  const year = today.slice(0, 4);
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="h-display text-2xl leading-8">Make every swipe count.</h1>
        <p data-testid="page-what" className="text-muted-foreground">Find the right card for every purchase and never leave free money behind.</p>
      </header>
      <HomeSearch />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className="flex flex-col gap-6"><NextOpportunity inst={inst} today={today} /><WalletRow /></div>
        <QuickAnswers today={today} />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <Card className="p-0" data-testid="stat-cards">
          <div className="flex h-full flex-col gap-0.5 px-4 py-3">
            <span className="h-display text-2xl leading-none">{owned.length}</span>
            <span className="text-sm text-muted-foreground">{owned.length === 1 ? 'Card you have' : 'Cards you have'}</span>
          </div>
        </Card>
        <Card className="p-0" data-testid="stat-free-money">
          <div className="flex h-full flex-col gap-0.5 px-4 py-3">
            <span className="h-display text-2xl leading-none text-success">{usd(left.remaining)}</span>
            <span className="text-sm text-muted-foreground">Free money still to use in {year}</span>
          </div>
        </Card>
      </div>
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={15}>
          <Flex vertical gap={16}>
            <MonthHero inst={inst} today={today} />
            <TodayPanel />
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
              : <Tag color="success" icon={<BadgeCheck size={14} aria-hidden="true" />} className="self-start">Nothing to tick off right now</Tag>}
          </Flex>
        </Col>
      </Row>
    </div>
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
