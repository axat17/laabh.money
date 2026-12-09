import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Button, Checkbox, Col, Flex, List, Row, Segmented, Tag, Typography } from '../components/kit';
import { CalendarPlus, Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { Page } from '../components/common';
import { AnswerPanel, Block, PageHeader, TileIcon } from '../components/blocks';
import { benefitIcon } from '../components/icons';
import { NoCardsYet } from '../components/walletUi';
import { eventsInRange, type CalEvent } from '../lib/calendar';
import { useData } from '../lib/data';
import { addDays, addMonths, fmt, monthName, parseYMD } from '../lib/dates';
import { downloadText } from '../lib/format';
import { benefitEvents, buildIcs } from '../lib/ics';
import { debtEvents } from '../lib/debt/reminders';
import { money100, moneyTitle, shortName } from '../lib/plain';
import { useToday } from '../lib/useToday';
import { useWallet } from '../lib/useWallet';

const LEADS = [[30, '1 month before'], [14, '2 weeks before'], [7, '1 week before'], [3, '3 days before'], [1, '1 day before'], [0, 'On the last day']] as const;

function MonthBlock({ year, month, events, isNow }: { year: number; month: number; events: CalEvent[]; isNow: boolean }) {
  const open = events.filter(e => !e.used).reduce((s, e) => s + e.benefit.valueUsd, 0);
  const ym = `${year}-${String(month).padStart(2, '0')}`;
  return (
    <Block title={`${monthName(month)} ${year}`} extra={open > 0 ? <Tag color={isNow ? 'warning' : undefined}><span data-testid={`month-open-${ym}`}>{money100(open)}</span> to use</Tag> : undefined}>
      {events.length === 0 ? <Typography.Text type="secondary">Nothing runs out this month.</Typography.Text> : (
        <List dataSource={events} renderItem={e => (
          <List.Item extra={e.used ? <Tag color="success" icon={<Check size={12} aria-hidden="true" />}>Used</Tag> : <TileIcon icon={benefitIcon(e.benefit.name)} />}>
            <List.Item.Meta avatar={<Typography.Text strong style={{ display: 'inline-block', width: 40, textAlign: 'center' }}>{Number(e.date.slice(8))}<br /><Typography.Text type="secondary" style={{ fontSize: 11, fontWeight: 400 }}>{monthName(month).slice(0, 3)}</Typography.Text></Typography.Text>}
              title={<span style={e.used ? { textDecoration: 'line-through' } : undefined}>{moneyTitle(e.benefit)}</span>} description={shortName(e.card)} />
          </List.Item>
        )} />
      )}
    </Block>
  );
}

export default function CalendarPage() {
  const { cards } = useData();
  const { wallet, actions } = useWallet();
  const today = useToday();
  const [view, setView] = useState<'quarter' | 'year'>('quarter');
  const [offset, setOffset] = useState(0);
  const [y0, m0] = parseYMD(today);
  const start = view === 'quarter' ? addMonths(fmt(y0, m0, 1), offset * 3) : addMonths(fmt(y0, 1, 1), offset * 12);
  const span = view === 'quarter' ? 3 : 12;
  const end = addMonths(start, span);
  const events = useMemo(() => eventsInRange(cards, wallet, start, addDays(end, -1)).filter(e => e.benefit.valueUsd > 0), [cards, wallet, start, end]);
  const months = Array.from({ length: span }, (_, k) => parseYMD(addMonths(start, k)));
  const needDate = wallet.cardIds.some(id => cards.find(c => c.id === id)?.benefits.some(b => b.resetBasis === 'anniversary' && !wallet.openDates[id]));
  const leads = wallet.settings.leadDays;
  const toggleLead = (n: number) => actions.setSettings({ leadDays: leads.includes(n) ? leads.filter(x => x !== n) : [...leads, n] });
  const download = () => downloadText('perkpilot-reminders.ics', buildIcs([...benefitEvents(cards, wallet, today), ...debtEvents(wallet.debts ?? [], new Date())], { leadDays: leads, now: new Date(), calName: 'PerkPilot free money reminders' }), 'text/calendar');
  const header = <PageHeader title="Reminders calendar" what="See when your free money runs out, month by month. Then add reminders to your own calendar." />;
  if (!wallet.cardIds.length) return <Page>{header}<NoCardsYet /></Page>;
  const [sy, sm] = parseYMD(start);
  const [ey, em] = parseYMD(addMonths(start, span - 1));
  const title = view === 'quarter' ? `${monthName(sm)} ${sy} – ${monthName(em)} ${ey}` : String(sy);
  return (
    <Page>
      {header}
      <AnswerPanel>
        <Typography.Title level={2} style={{ fontSize: 18, margin: 0 }}>Add reminders to my calendar</Typography.Title>
        <Typography.Paragraph type="secondary">Works with iPhone, Google and Outlook calendars. Your phone will remind you before free money runs out.</Typography.Paragraph>
        <Flex gap={16} wrap align="flex-end" justify="space-between">
          <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
            <legend style={{ padding: 0, marginBottom: 6 }}>Remind me:</legend>
            <Checkbox.Group value={leads} onChange={v => actions.setSettings({ leadDays: v as number[] })} options={LEADS.map(([n, l]) => ({ value: n, label: l }))} />
          </fieldset>
          <Button type="primary" icon={<CalendarPlus size={16} aria-hidden="true" />} onClick={download}>Add reminders to my calendar</Button>
        </Flex>
      </AnswerPanel>
      <Flex gap={12} wrap align="center" justify="space-between">
        <Segmented aria-label="How much to show" value={view} onChange={v => { setView(v as 'quarter' | 'year'); setOffset(0); }} options={[{ value: 'quarter', label: 'Next 3 months' }, { value: 'year', label: 'Whole year' }]} />
        <Flex align="center" gap={8}>
          <Button aria-label="Earlier" icon={<ChevronLeft size={16} aria-hidden="true" />} onClick={() => setOffset(o => o - 1)} />
          <Typography.Text strong aria-live="polite">{title}</Typography.Text>
          <Button aria-label="Later" icon={<ChevronRight size={16} aria-hidden="true" />} onClick={() => setOffset(o => o + 1)} />
          {offset !== 0 && <Button type="text" onClick={() => setOffset(0)}>Back to today</Button>}
        </Flex>
      </Flex>
      {needDate && <Alert type="info" showIcon title={<>Some free money comes once per card year. Tell us the month you got the card on the <Link to="/free-money">Free money</Link> page to see it here.</>} />}
      <Row gutter={[16, 16]}>{months.map(([y, m]) => <Col key={`${y}-${m}`} xs={24} md={12} xl={8}><MonthBlock year={y} month={m} isNow={y === y0 && m === m0}
        events={events.filter(e => e.date.startsWith(`${y}-${String(m).padStart(2, '0')}`))} /></Col>)}</Row>
      <Typography.Text type="secondary">Dates show the last day you can use the money.</Typography.Text>
    </Page>
  );
}
