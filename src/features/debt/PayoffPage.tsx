import { useMemo, useState } from 'react';
import { Alert, Card, Collapse, Flex, Segmented, Select, Table, Typography, theme } from 'antd';
import { LinkButton, Page } from '../../components/common';
import { EmptyBlock, PageHeader } from '../../components/blocks';
import { balanceTransfer, compare, underwaterDebts, type Method, type PlanResult } from '../../lib/debt/payoff';
import { MAX_MONTHS } from '../../lib/debt/amortization';
import { money, monthYear, monthsPlain } from '../../lib/debt/money';
import { toInputs } from '../../lib/debt/summary';
import { useWallet } from '../../lib/useWallet';
import { BalanceChart, Big, ExtraSlider, NumField, WhatsThis } from './shared';

const NAME: Record<Method, string> = { avalanche: 'Avalanche', snowball: 'Snowball', minimums: 'Minimums' };
const HOW: Record<Method, string> = { avalanche: 'Highest rate first. Costs the least.', snowball: 'Smallest balance first. Quick wins.', minimums: 'Just the smallest payments. For comparison.' };

function doneIn(p: PlanResult) { return p.capped ? 'Not within 50 years' : monthsPlain(p.months); }

export default function PayoffPage() {
  const { wallet } = useWallet();
  const { token } = theme.useToken();
  const debts = wallet.debts ?? [];
  const inputs = useMemo(() => toInputs(debts), [debts]);
  const [extra, setExtra] = useState(0);
  const [method, setMethod] = useState<Method>('avalanche');
  const now = useMemo(() => new Date(), []);
  const cmp = useMemo(() => compare(inputs, extra), [inputs, extra]);
  const plus100 = useMemo(() => compare(inputs, extra + 100), [inputs, extra]);
  const under = useMemo(() => underwaterDebts(inputs), [inputs]);
  const open = inputs.filter(d => d.balance > 0);
  const budget = Math.round(open.reduce((s, d) => s + d.minPayment, 0) * 100) / 100 + extra;

  if (!debts.length) return (
    <Page narrow className="debt-page">
      <PageHeader title="Payoff plan" what="The best way to pay off your cards and loans." />
      <EmptyBlock title="Add what you owe first" action={<LinkButton to="/debts" type="primary" size="large">Add what you owe</LinkButton>}>We use your balances, rates and smallest payments to build a plan.</EmptyBlock>
    </Page>
  );

  const plan = cmp[method];
  const best = cmp[cmp.recommended];
  const shown = method === 'minimums' ? cmp.minimums : plan;
  const mini = plus100[method === 'minimums' ? 'avalanche' : method];
  const miniBase = method === 'minimums' ? cmp.avalanche : plan;
  const series = [
    { name: NAME[method === 'minimums' ? 'avalanche' : method], values: [open.reduce((s, d) => s + d.balance, 0), ...(method === 'minimums' ? cmp.avalanche : plan).rows.map(r => r.balance)], color: token.colorPrimary },
    ...(method === 'minimums' ? [] : [{ name: 'Minimums only', values: [open.reduce((s, d) => s + d.balance, 0), ...cmp.minimums.rows.map(r => r.balance)], color: token.colorTextTertiary, dashed: true }]),
  ];

  return (
    <Page narrow className="debt-page">
      <PageHeader title="Payoff plan" what="The best way to pay off all your cards and loans." />
      {under.length > 0 && (
        <Alert type="warning" showIcon role="alert" title={under.map(u => `${u.name}: your smallest payment doesn’t cover the ${money(u.interest, true)} of interest each month. You need to pay more than that for it to ever go down.`).join(' ')} />
      )}
      <Card className="debt-card" styles={{ body: { padding: 24 } }}>
        <Flex vertical gap={24}>
          <ExtraSlider id="payoff-extra" value={extra} onChange={setExtra} label="How much extra can you pay each month beyond the smallest payments?" />
          <Typography.Text type="secondary" className="debt-label debt-num" aria-live="polite">Your total each month: <strong>{money(budget)}</strong> ({money(budget - extra)} smallest payments + {money(extra)} extra)</Typography.Text>
        </Flex>
      </Card>

      <Card className="debt-card" styles={{ body: { padding: 24 } }}>
        <Flex vertical gap={24}>
          <Flex vertical gap={8}>
            <Typography.Text type="secondary" className="debt-label">Our pick for you: <strong>{NAME[cmp.recommended]}</strong></Typography.Text>
            <div aria-live="polite" aria-atomic="true">
              <Big size="hero" label="You could be debt-free in" value={doneIn(best)} extra={!best.capped && <Typography.Text className="debt-label debt-num">{monthYear(now, best.months)}</Typography.Text>} />
            </div>
          </Flex>
          <Typography.Text className="debt-label">{cmp.verdict}</Typography.Text>
          {best.capped && <Alert type="warning" showIcon title={`At this pace the debts aren’t paid off within ${MAX_MONTHS / 12} years. Try paying a bit extra each month.`} />}
          <Segmented block size="large" value={method} onChange={v => setMethod(v as Method)} aria-label="Way to pay off"
            options={(['avalanche', 'snowball', 'minimums'] as Method[]).map(m => ({ value: m, label: NAME[m] }))} />
          <Typography.Text type="secondary">{HOW[method]} <WhatsThis slug="avalanche-vs-snowball" /></Typography.Text>
        </Flex>
      </Card>

      <Card className="debt-card" styles={{ body: { padding: 24 } }} aria-label="Side by side">
        <div className="debt-grid3" role="table" aria-label="The three ways side by side">
          {(['avalanche', 'snowball', 'minimums'] as Method[]).map(m => {
            const p = cmp[m];
            return (
              <div key={m} role="row" className="debt-pick" style={{ background: m === method ? token.colorPrimaryBg : token.colorFillQuaternary, borderColor: m === method ? token.colorPrimary : 'transparent' }}>
                <Flex vertical gap={8}>
                  <Typography.Text strong role="columnheader">{NAME[m]}</Typography.Text>
                  <Typography.Text className="debt-num" role="cell">{p.capped ? '50+ yrs' : monthsPlain(p.months)}</Typography.Text>
                  <Typography.Text className="debt-num" role="cell">{money(p.totalInterest)} interest</Typography.Text>
                  <Typography.Text type="secondary" className="debt-num" role="cell">{m === 'minimums' ? 'The baseline' : `Saves ${money(cmp.interestSaved[m])}`}</Typography.Text>
                </Flex>
              </div>
            );
          })}
        </div>
      </Card>

      <Card className="debt-card" styles={{ body: { padding: 24 } }} title={<Typography.Title level={2} style={{ margin: 0, fontSize: 24, lineHeight: '32px' }}>Order you’ll pay them off</Typography.Title>}>
        <ol style={{ margin: 0, paddingInlineStart: 24, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {shown.order.map(o => (
            <li key={o.id}><Typography.Text strong>{o.name}</Typography.Text> <Typography.Text type="secondary" className="debt-num">{o.month == null ? ' · not paid off in 50 years' : o.month === 0 ? ' · already paid' : ` · paid off ${monthYear(now, o.month)} (month ${o.month})`}</Typography.Text></li>
          ))}
        </ol>
      </Card>

      <Card className="debt-card" styles={{ body: { padding: 24 } }} title={<Typography.Title level={2} style={{ margin: 0, fontSize: 24, lineHeight: '32px' }}>How your balance goes down</Typography.Title>}>
        <Flex vertical gap={8}>
          <BalanceChart series={series} label={`Total owed over time. ${NAME[method === 'minimums' ? 'avalanche' : method]} reaches zero in ${monthsPlain(miniBase.months)}.`} />
          <Flex gap={16} wrap>
            <Typography.Text className="debt-small"><span className="debt-dot" style={{ background: token.colorPrimary }} aria-hidden="true" />{NAME[method === 'minimums' ? 'avalanche' : method]}</Typography.Text>
            {method !== 'minimums' && <Typography.Text className="debt-small"><span className="debt-dot" style={{ background: token.colorTextTertiary }} aria-hidden="true" />Minimums only</Typography.Text>}
          </Flex>
        </Flex>
      </Card>

      <Card className="debt-card" styles={{ body: { padding: 24 } }}>
        <Flex vertical gap={8} aria-live="polite">
          <Typography.Title level={2} style={{ margin: 0, fontSize: 24, lineHeight: '32px' }}>What if I pay $100 more?</Typography.Title>
          <Typography.Text className="debt-label debt-num">
            {mini.months < miniBase.months || mini.totalInterest < miniBase.totalInterest
              ? <>You finish <strong>{monthsPlain(Math.max(0, miniBase.months - mini.months))}</strong> sooner and pay <strong>{money(Math.max(0, miniBase.totalInterest - mini.totalInterest))}</strong> less interest.</>
              : 'It would not change much for these debts.'}
          </Typography.Text>
        </Flex>
      </Card>

      <Collapse items={[
        { key: 'months', label: 'Show the months', children: <Schedule plan={shown} now={now} /> },
        { key: 'transfer', label: 'Move a card balance to a low-rate card?', children: <Transfer extraBudget={extra} /> },
        { key: 'how', label: 'How we work this out', children: <Typography.Paragraph type="secondary">Each month we add interest at your yearly rate divided by 12, then take off your payment. When a debt is paid off, its payment moves to the next one. Real cards add interest every day, so these are close estimates, not exact figures. Nothing here is financial advice.</Typography.Paragraph> },
      ]} />
    </Page>
  );
}

function Schedule({ plan, now }: { plan: PlanResult; now: Date }) {
  return (
    <Table size="small" rowKey="month" dataSource={plan.rows} pagination={{ pageSize: 12, showSizeChanger: false, hideOnSinglePage: true }} scroll={{ x: 480 }} aria-label="Month by month"
      columns={[
        { title: 'Month', dataIndex: 'month', render: (m: number) => monthYear(now, m) },
        { title: 'You pay', dataIndex: 'payment', align: 'right', render: (v: number) => money(v, true) },
        { title: 'Interest', dataIndex: 'interest', align: 'right', render: (v: number) => money(v, true) },
        { title: 'Still owed', dataIndex: 'balance', align: 'right', render: (v: number) => money(v, true) },
      ]} />
  );
}

function Transfer({ extraBudget }: { extraBudget: number }) {
  const { wallet } = useWallet();
  const cards = (wallet.debts ?? []).filter(d => d.type === 'card' && d.balance > 0);
  const [id, setId] = useState(cards[0]?.id);
  const card = cards.find(c => c.id === id) ?? cards[0];
  const [fee, setFee] = useState<number | null>(3);
  const [intro, setIntro] = useState<number | null>(12);
  const [apr, setApr] = useState<number | null>(22);
  const [pay, setPay] = useState<number | null>(null);
  if (!card) return <Typography.Text type="secondary">Add a credit card in My debts to try this.</Typography.Text>;
  const payment = pay ?? card.minPayment + extraBudget;
  const r = balanceTransfer({ balance: card.balance, currentAprPct: card.aprPct, payment, feePct: fee ?? 0, introMonths: Math.round(intro ?? 0), newAprPct: apr ?? 0 });
  return (
    <Flex vertical gap={24}>
      <Typography.Text type="secondary">A balance transfer moves a card’s balance to a new card, often with a low rate for a while and a fee. <WhatsThis slug="balance-transfers" /></Typography.Text>
      {cards.length > 1 && <Select aria-label="Which card" size="large" value={card.id} onChange={setId} options={cards.map(c => ({ value: c.id, label: `${c.name} (${money(c.balance)})` }))} />}
      <div className="debt-grid2">
        <NumField id="bt-fee" label="Transfer fee" suffix="%" step={0.5} value={fee} onChange={setFee} />
        <NumField id="bt-intro" label="Low-rate months" suffix="months" value={intro} onChange={setIntro} />
        <NumField id="bt-apr" label="Rate after that" suffix="%" step={0.5} value={apr} onChange={setApr} />
        <NumField id="bt-pay" label="You pay a month" prefix="$" value={payment} onChange={setPay} />
      </div>
      <div aria-live="polite">
        <Table size="small" pagination={false} rowKey="k" showHeader dataSource={[
          { k: 'months', label: 'Paid off in', keep: r.keep.months == null ? 'Never at this payment' : monthsPlain(r.keep.months), move: r.move.months == null ? 'Never at this payment' : monthsPlain(r.move.months) },
          { k: 'int', label: 'Interest', keep: money(r.keep.interest), move: money(r.move.interest) },
          { k: 'fee', label: 'Transfer fee', keep: '$0', move: money(r.move.fee) },
          { k: 'tot', label: 'Total cost', keep: money(r.keep.interest), move: money(r.move.interest + r.move.fee) },
        ]} columns={[{ title: '', dataIndex: 'label' }, { title: `Keep it`, dataIndex: 'keep', align: 'right' }, { title: 'Move it', dataIndex: 'move', align: 'right' }]} />
        <Typography.Paragraph className="debt-label" style={{ marginTop: 16 }}>
          {r.saves == null ? (r.worthIt ? 'Moving it would let you finally pay it off.' : 'Even after moving, this payment is too small.')
            : r.saves > 0 ? <>Moving it saves about <strong>{money(r.saves)}</strong>.{r.introPaidOff ? ' You would be done before the low rate ends.' : ''}</>
              : <>Moving it would cost about <strong>{money(-r.saves)}</strong> more. Keeping it is cheaper.</>}
        </Typography.Paragraph>
      </div>
    </Flex>
  );
}
