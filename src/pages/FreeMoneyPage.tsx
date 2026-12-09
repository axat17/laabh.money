import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Col, Collapse, Flex, List, Progress, Row, Select, Statistic, Tag, Typography } from 'antd';
import { BellRing, CalendarPlus, Check, PenLine } from 'lucide-react';
import { LinkButton, Page, useToast } from '../components/common';
import { AnswerPanel, Block, EmptyBlock, PageHeader } from '../components/blocks';
import { CardArt } from '../components/CardArt';
import { NoCardsYet } from '../components/ui';
import { buildInstances, moneyLeft, type BenefitInstance } from '../lib/benefits';
import { useData } from '../lib/data';
import { monthName, prettyDate } from '../lib/dates';
import { downloadText, usd } from '../lib/format';
import { benefitEvents, buildIcs } from '../lib/ics';
import { debtEvents } from '../lib/debt/reminders';
import { useNotifications } from '../lib/native/useNotifications';
import { deadlineGroups, endsThisMonth, howOften, issuerShort, money100, moneyTitle, plainify, shortName } from '../lib/plain';
import type { Card } from '../lib/schema';
import { useToday } from '../lib/useToday';
import { useWallet } from '../lib/useWallet';
import { palette } from '../theme/palette';
import { UsageBar } from '../features/v5/shared';

function MonthPicker({ card }: { card: Card }) {
  const { actions } = useWallet();
  const today = useToday();
  const ty = Number(today.slice(0, 4));
  const [m, setM] = useState<string>();
  const [y, setY] = useState<string>();
  const save = (mm?: string, yy?: string) => { if (mm && yy) actions.setOpenDate(card.id, `${yy}-${mm.padStart(2, '0')}-01`); };
  return (
    <Flex vertical gap={6} role="group" aria-label={`When did you get your ${shortName(card)}?`}>
      <Typography.Text>When did you get this card?</Typography.Text>
      <Flex gap={8}>
        <Select aria-label="Month" placeholder="Month" value={m} onChange={v => { setM(v); save(v, y); }} popupMatchSelectWidth={false} style={{ minWidth: 110 }}
          options={Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: monthName(i + 1) }))} />
        <Select aria-label="Year" placeholder="Year" value={y} onChange={v => { setY(v); save(m, v); }} style={{ minWidth: 90 }}
          options={Array.from({ length: 30 }, (_, i) => String(ty - i)).map(v => ({ value: v, label: v }))} />
      </Flex>
    </Flex>
  );
}

type Lane = 'monthly' | 'quarterly' | 'semiannual' | 'annual';
const LANES: { value: Lane; label: string }[] = [
  { value: 'monthly', label: 'Every month' }, { value: 'quarterly', label: 'Every 3 months' }, { value: 'semiannual', label: 'Twice a year' }, { value: 'annual', label: 'Once a year' },
];
const keyOf = (i: BenefitInstance) => `${i.card.id}-${i.benefit.id}`;

function Item({ i, groupDate, onToggle }: { i: BenefitInstance; groupDate?: string | null; onToggle: () => void }) {
  const { benefit: b, card } = i;
  const title = moneyTitle(b);
  const ends = i.endDate && i.endDate < '9999' && i.endDate !== groupDate ? `Ends ${prettyDate(i.endDate, false)}` : null;
  return (
    <List.Item actions={[i.usedKey
      ? <Button key="t" aria-pressed={i.used} onClick={onToggle} icon={i.used ? <Check size={16} aria-hidden="true" /> : undefined} aria-label={`${i.used ? 'Used' : 'I used it'}: ${title} from ${shortName(card)}`}>{i.used ? 'Used — undo' : 'I used it'}</Button>
      : <MonthPicker key="m" card={card} />]}>
      <List.Item.Meta avatar={<CardArt card={card} size="sm" />}
        title={<span data-testid="fm-item-title" style={i.used ? { textDecoration: 'line-through' } : undefined}>{title}</span>}
        description={<Flex vertical gap={2}>
          <span>from your {shortName(card)} · {howOften(b.period, b.resetBasis).replace(/ \(.*\)$/, '')}{ends ? ` · ${ends}` : ''}</span>
          {!i.used && <span>How: {plainify(b.howToUse ?? b.description)}</span>}
          {!i.used && b.enrollmentRequired && <Tag icon={<PenLine size={12} aria-hidden="true" />} style={{ whiteSpace: 'normal', alignSelf: 'flex-start' }}>Needs a quick sign-up first: turn it on once in your {issuerShort(card.issuer)} app</Tag>}
        </Flex>} />
    </List.Item>
  );
}

function PhoneReminders() {
  const n = useNotifications();
  const toast = useToast();
  if (!n.supported) return null;
  if (n.permission === 'granted') return <Typography.Text type="secondary"><BellRing size={14} aria-hidden="true" style={{ verticalAlign: -2 }} /> Phone reminders are on. We’ll remind you a week and a day before money runs out.</Typography.Text>;
  return (
    <Button ghost icon={<BellRing size={16} aria-hidden="true" />} disabled={n.permission === 'denied'}
      onClick={async () => { const p = await n.enable(); toast({ text: p === 'granted' ? 'Phone reminders are on.' : 'Reminders are off. You can turn them on in your phone settings.', tone: p === 'granted' ? 'success' : 'default' }); }}>
      Turn on phone reminders
    </Button>
  );
}

export default function FreeMoneyPage() {
  const { cards } = useData();
  const { wallet, actions } = useWallet();
  const today = useToday();
  const toast = useToast();
  const [only, setOnly] = useState<string | null>(null);
  const [lane, setLane] = useState<Lane | null>(null);
  // Rows ticked a moment ago stay in place briefly so the tick animation can play, then move to "Done".
  const [recent, setRecent] = useState<Set<string>>(new Set());
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const all = useMemo(() => buildInstances(cards, wallet, today).filter(i => i.benefit.valueUsd > 0 && !i.expired), [cards, wallet, today]);
  const left = moneyLeft(cards, wallet, today);
  const month = endsThisMonth(all, today);
  const withMoney = [...new Set(all.map(i => i.card.id))].map(id => all.find(i => i.card.id === id)!.card);
  const inst = all.filter(i => (!only || i.card.id === only) && (!lane || i.benefit.period === lane));
  const open = inst.filter(i => !i.used || recent.has(keyOf(i)));
  const done = inst.filter(i => i.used && !recent.has(keyOf(i)));
  const seen = new Set<string>(); // one month picker per card
  const openShown = open.filter(i => i.usedKey || (!seen.has(i.card.id) && seen.add(i.card.id)));
  const groups = deadlineGroups(openShown, today);
  // Same yearly total as the card pages ("Free money — up to $X a year"), incl. card-year money still waiting for a month.
  const total = left.used + left.remaining + left.missed + left.pendingOpenDate;
  const pct = total > 0 ? Math.round((left.used / total) * 100) : 0;
  const download = () => downloadText('perkpilot-reminders.ics', buildIcs([...benefitEvents(cards, wallet, today), ...debtEvents(wallet.debts ?? [], new Date())], { leadDays: wallet.settings.leadDays, now: new Date(), calName: 'PerkPilot free money reminders' }), 'text/calendar');
  const toggle = (i: BenefitInstance) => {
    if (!i.usedKey) return;
    const k = keyOf(i), key = i.usedKey, was = i.used;
    const entry = { date: today, valueUsd: i.benefit.period === 'multiyear' ? i.benefit.valueUsd / 4 : i.benefit.valueUsd };
    actions.toggleUsedWith(key, entry); // remembers the day and the dollar value (undo removes both)
    if (!was) {
      setRecent(s => new Set(s).add(k));
      timers.current.push(window.setTimeout(() => setRecent(s => { const n = new Set(s); n.delete(k); return n; }), 900));
      toast({ text: `Nice! ${moneyTitle(i.benefit)} ticked off`, tone: 'success', action: { label: 'Undo', onClick: () => actions.toggleUsedWith(key, entry) } });
    }
  };
  const header = <PageHeader title="Free money" what="Your cards give you free money for certain things. If you don’t use it in time, it disappears. Tick it off when you use it." />;
  if (!wallet.cardIds.length) return <Page>{header}<NoCardsYet why="Add your cards first. Then we’ll show the free money they give you." /></Page>;
  if (!all.length) return (
    <Page>{header}
      <EmptyBlock title="Your cards don’t give free money like this" action={<Link to="/which-card">See which card to use</Link>}>Your cards don’t give free money like this. That’s OK — they still pay you back when you shop.</EmptyBlock>
    </Page>
  );
  const copper = palette.dark.copper;
  return (
    <Page>
      {header}
      <AnswerPanel label="Your progress">
        <Row gutter={[24, 16]}>
          <Col xs={24} md={8}>
            <Typography.Text strong style={{ color: copper }}>Ends this month</Typography.Text>
            <Typography.Title level={2} className="serif" style={{ fontSize: 30, margin: 0 }}><span data-testid="ends-this-month">{money100(month.left)}</span></Typography.Title>
            <Typography.Text type="secondary">{month.left > 0 ? `Use it before ${prettyDate(month.end, false)}.` : month.total > 0 ? 'You used all of it. Nice!' : 'Nothing runs out this month.'}</Typography.Text>
          </Col>
          <Col xs={24} md={9}>
            <Typography.Paragraph style={{ margin: 0 }}>{left.used > 0 ? <>You’ve used <strong>{usd(left.used)}</strong> of <strong data-testid="year-total">{usd(total)}</strong> this year</> : <>Your cards give you up to <strong data-testid="year-total">{usd(total)}</strong> of free money this year</>}</Typography.Paragraph>
            <Progress percent={pct} aria-label="Free money used this year" aria-valuetext={`${usd(left.used)} of ${usd(total)}`} />
          </Col>
          <Col xs={24} md={7}>
            <Flex vertical gap={8} align="flex-start">
              <Button type="primary" icon={<CalendarPlus size={16} aria-hidden="true" />} onClick={download}>Add reminders to my calendar</Button>
              <PhoneReminders />
              <Typography.Text type="secondary">Your phone will remind you a week before money runs out.</Typography.Text>
            </Flex>
          </Col>
        </Row>
      </AnswerPanel>

      <Flex gap={12} wrap>
        {withMoney.length > 1 && (
          <Flex vertical gap={4}><label htmlFor="fm-card"><Typography.Text type="secondary">Show free money from</Typography.Text></label>
            <Select id="fm-card" value={only ?? 'all'} onChange={v => setOnly(v === 'all' ? null : v)} style={{ minWidth: 200 }} options={[{ value: 'all', label: 'All cards' }, ...withMoney.map(c => ({ value: c.id, label: shortName(c) }))]} /></Flex>
        )}
        <Flex vertical gap={4}><label htmlFor="fm-lane"><Typography.Text type="secondary">Show free money that comes</Typography.Text></label>
          <Select id="fm-lane" value={lane ?? 'all'} onChange={v => setLane(v === 'all' ? null : (v as Lane))} style={{ minWidth: 200 }} options={[{ value: 'all', label: 'All kinds' }, ...LANES.filter(l => all.some(i => i.benefit.period === l.value))]} /></Flex>
      </Flex>
      {only && <UsageBar cardId={only} />}

      {groups.map(g => {
        const sum = g.items.filter(i => !i.used).reduce((s, i) => s + i.benefit.valueUsd, 0);
        const soon = g.date === month.end;
        return (
          <Block key={g.key} data-testid="fm-group" title={g.label} extra={sum > 0 ? <Tag color={soon ? 'warning' : undefined}>{money100(sum)} to use</Tag> : undefined}>
            <List aria-label={g.label} dataSource={g.items} renderItem={i => <Item key={keyOf(i)} i={i} groupDate={g.date} onToggle={() => toggle(i)} />} />
          </Block>
        );
      })}
      {open.length === 0 && inst.length === 0 && <EmptyBlock title="Nothing like this right now" role="status">Try another kind, or pick “All kinds”.</EmptyBlock>}
      {open.length === 0 && inst.length > 0 && <EmptyBlock title="You used everything for now. Great job!" role="status">New free money shows up here when it comes back.</EmptyBlock>}
      {done.length > 0 && (
        <Collapse items={[{
          key: 'done',
          label: <>Done <Typography.Text type="secondary">· {done.length} used, {money100(done.reduce((s, i) => s + i.benefit.valueUsd, 0))}</Typography.Text></>,
          children: <List aria-label="Done" dataSource={done} renderItem={i => <Item key={keyOf(i)} i={i} onToggle={() => toggle(i)} />} />,
        }]} />
      )}
      <Typography.Text type="secondary">Ticks start fresh when new free money arrives (for example, every month). <Link to="/calendar">See the reminders calendar</Link></Typography.Text>
    </Page>
  );
}
