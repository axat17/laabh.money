import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Segmented, Select } from 'antd';
import { Printer } from 'lucide-react';
import { NoCardsYet, useOwnedCards, useValuationCtx } from '../components/ui';
import { ScorePanel, UsageBar, useSpend } from '../features/v5/shared';
import { usd } from '../lib/format';
import { monthName, parseYMD } from '../lib/dates';
import { shortName } from '../lib/plain';
import { useToday } from '../lib/useToday';
import { useWallet } from '../lib/useWallet';
import { buildReport, periodLabel, type ReportPeriod } from '../lib/v5/report';
import { CardArt } from '../ui/CardArt';
import { PageHeader } from '../kit/PageHeader';
import { Panel } from '../kit/Panel';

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
  if (!owned.length) return <div className="page">{header}<NoCardsYet why="Add a card to see this. We’ll make a report for you." /></div>;
  const label = periodLabel(period);
  return (
    <div className="page v5-page v5-report">
      {header}
      <div className="v5-report-ctl no-print">
        <Segmented aria-label="Report length" value={view} onChange={v => setView(v as 'month' | 'year')} options={[{ value: 'month', label: 'By month' }, { value: 'year', label: 'By year' }]} />
        {view === 'month' && <Select aria-label="Month" value={m} onChange={setM} popupMatchSelectWidth={false} options={Array.from({ length: month }, (_, i) => ({ value: i + 1, label: `${monthName(i + 1)} ${year}` }))} />}
        <Button type="primary" size="large" icon={<Printer size={18} aria-hidden="true" />} onClick={() => window.print()}>Print or save as PDF</Button>
      </div>
      <Panel tone="velvet" padding="lg" className="v5-report-hero" aria-label={`Report for ${label}`}>
        <p className="pp-eyebrow is-gold">{label}</p>
        <p className="v5-big" data-testid="report-net">{r.net >= 0 ? <>Your cards gave you about <span className="hero-amt num">{d(r.net)}</span> {view === 'year' ? 'this year' : 'this month'}</> : <>Your cards cost about <span className="hero-amt num">{d(-r.net)}</span> more than they gave back {view === 'year' ? 'this year' : 'this month'}</>}</p>
        <p className="v5-hero-sub">Free money you used plus what you earn, minus yearly fees. It’s an estimate.</p>
      </Panel>
      <dl className="v5-stats" aria-label="The numbers">
        <div><dt>Free money you used</dt><dd className="num" data-testid="report-used">{d(r.creditsUsed)}</dd></div>
        <div><dt>Free money still to use</dt><dd className="num" data-testid="report-left">{d(r.creditsLeft)}</dd></div>
        <div><dt>About what you earn back</dt><dd className="num" data-testid="report-rewards">{d(r.rewards)}</dd></div>
        <div><dt>Yearly fees{view === 'month' ? ' (one twelfth)' : ''}</dt><dd className="num" data-testid="report-fees">{d(r.fees)}</dd></div>
      </dl>
      {isDefault && <p className="pp-small pp-muted">What you earn back uses a typical family’s spending. Tell us yours in <Link to="/planner">Find my best card combo</Link> to make it fit you.</p>}
      {view === 'year' && <Panel title="Free money this year"><UsageBar /></Panel>}
      <Panel title="Your top cards" description={`The cards that gave you the most ${view === 'year' ? 'this year' : 'this month'}.`}>
        <ol className="ui-list v5-top">
          {r.topCards.map((t, i) => (
            <li key={t.card.id} className="ui-row">
              <span className="ui-row-lead"><CardArt card={t.card} size="sm" /></span>
              <span className="ui-row-main"><span className="ui-row-title">{i + 1}. <Link to={`/card/${t.card.id}`}>{shortName(t.card)}</Link></span>
                <span className="ui-row-sub">{d(t.rewards)} earned back · {d(t.credits)} free money used{t.fee ? ` · ${d(t.fee)} yearly fee` : ''}</span></span>
              <span className="ui-row-trail"><span className="amt-pill">{t.value >= 0 ? d(t.value) : `-${d(-t.value)}`}</span></span>
            </li>
          ))}
        </ol>
      </Panel>
      <ScorePanel />
      <p className="pp-small pp-muted v5-print-foot">Made on {today} with PerkPilot. Estimates only. Check with your bank.</p>
    </div>
  );
}
