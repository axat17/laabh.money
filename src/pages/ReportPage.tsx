import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Col, Flex, List, Row, Segmented, Select, Statistic, Typography } from 'antd';
import { Printer } from 'lucide-react';
import { Page } from '../components/common';
import { AnswerPanel, Block, PageHeader } from '../components/blocks';
import { CardArt } from '../components/CardArt';
import { NoCardsYet, useOwnedCards, useValuationCtx } from '../components/ui';
import { ScorePanel, UsageBar, useSpend } from '../features/v5/shared';
import { usd } from '../lib/format';
import { monthName, parseYMD } from '../lib/dates';
import { shortName } from '../lib/plain';
import { useToday } from '../lib/useToday';
import { useWallet } from '../lib/useWallet';
import { buildReport, periodLabel, type ReportPeriod } from '../lib/v5/report';
import { palette } from '../theme/palette';

const d = (n: number) => usd(Math.round(n));

export default function ReportPage() {
  const owned = useOwnedCards();
  const ctx = useValuationCtx();
  const today = useToday();
  const { wallet } = useWallet();
  const { spend, isDefault } = useSpend();
  const [year, month] = parseYMD(today);
  const [view, setView] = useState<'month' | 'year'>('month');
  const [m, setM] = useState(month);
  const period: ReportPeriod = view === 'year' ? { kind: 'year', year } : { kind: 'month', year, month: m };
  const r = useMemo(() => buildReport({ owned, wallet, spend, spendIsDefault: isDefault, today, ctx, creditPct: wallet.settings.creditUsagePct, period }), [owned, wallet, spend, isDefault, today, ctx, view, m]); // eslint-disable-line react-hooks/exhaustive-deps
  const header = <PageHeader title="Month & year report" what="A one-page look at what your cards gave you. You can print it or save it as a PDF." />;
  if (!owned.length) return <Page>{header}<NoCardsYet why="Add a card to see this. We’ll make a report for you." /></Page>;
  const label = periodLabel(period);
  const when = view === 'year' ? 'this year' : 'this month';
  return (
    <Page narrow>
      {header}
      <Flex gap={12} wrap align="center" className="no-print">
        <Segmented aria-label="Report length" value={view} onChange={v => setView(v as 'month' | 'year')} options={[{ value: 'month', label: 'By month' }, { value: 'year', label: 'By year' }]} />
        {view === 'month' && <Select aria-label="Month" value={m} onChange={setM} popupMatchSelectWidth={false} options={Array.from({ length: month }, (_, i) => ({ value: i + 1, label: `${monthName(i + 1)} ${year}` }))} />}
        <Button type="primary" icon={<Printer size={16} aria-hidden="true" />} onClick={() => window.print()}>Print or save as PDF</Button>
      </Flex>
      <AnswerPanel label={`Report for ${label}`}>
        <Typography.Text strong style={{ color: palette.dark.copper }}>{label}</Typography.Text>
        <Typography.Title level={2} className="serif" data-testid="report-net" style={{ fontSize: 24, margin: '4px 0' }}>
          {r.net >= 0 ? <>Your cards gave you about <span style={{ color: palette.dark.copper }}>{d(r.net)}</span> {when}</> : <>Your cards cost about <span style={{ color: palette.dark.copper }}>{d(-r.net)}</span> more than they gave back {when}</>}
        </Typography.Title>
        <Typography.Text type="secondary">Free money you used plus what you earn, minus yearly fees. It’s an estimate.</Typography.Text>
      </AnswerPanel>
      <Block>
        <Row gutter={[16, 16]} aria-label="The numbers">
          <Col xs={12} md={6}><Statistic title="Free money you used" value={d(r.creditsUsed)} data-testid="report-used" /></Col>
          <Col xs={12} md={6}><Statistic title="Free money still to use" value={d(r.creditsLeft)} data-testid="report-left" /></Col>
          <Col xs={12} md={6}><Statistic title="About what you earn back" value={d(r.rewards)} data-testid="report-rewards" /></Col>
          <Col xs={12} md={6}><Statistic title={`Yearly fees${view === 'month' ? ' (one twelfth)' : ''}`} value={d(r.fees)} data-testid="report-fees" /></Col>
        </Row>
      </Block>
      {isDefault && <Typography.Text type="secondary">What you earn back uses a typical family’s spending. Tell us yours in <Link to="/planner">Find my best card combo</Link> to make it fit you.</Typography.Text>}
      {view === 'year' && <Block title="Free money this year"><UsageBar /></Block>}
      <Block title="Your top cards" description={`The cards that gave you the most ${when}.`}>
        <List dataSource={r.topCards} renderItem={(t, i) => (
          <List.Item extra={<Typography.Text strong>{t.value >= 0 ? d(t.value) : `-${d(-t.value)}`}</Typography.Text>}>
            <List.Item.Meta avatar={<CardArt card={t.card} size="sm" />} title={<>{i + 1}. <Link to={`/card/${t.card.id}`}>{shortName(t.card)}</Link></>}
              description={`${d(t.rewards)} earned back · ${d(t.credits)} free money used${t.fee ? ` · ${d(t.fee)} yearly fee` : ''}`} />
          </List.Item>
        )} />
      </Block>
      <ScorePanel />
      <Typography.Text type="secondary">Made on {today} with PerkPilot. Estimates only. Check with your bank.</Typography.Text>
    </Page>
  );
}
