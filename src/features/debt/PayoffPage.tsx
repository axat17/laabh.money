import { useMemo, useState } from 'react';
import { Alert, Box, Grid, Radio, RadioGroup, SelectOption, Stack, Table, Text, TextField } from '../../ui';
import { Details, EmptyState, LinkButton, Page, PageHeader, Section } from '../../components/common';
import { balanceTransfer, compare, underwaterDebts, type Method, type PlanResult } from '../../lib/debt/payoff';
import { MAX_MONTHS } from '../../lib/debt/amortization';
import { money, monthYear, monthsPlain } from '../../lib/debt/money';
import { toInputs } from '../../lib/debt/summary';
import { useWallet } from '../../lib/useWallet';
import { BalanceChart, Big, DataTable, ExtraSlider, NumField, Swatch, useTones, WhatsThis } from './shared';

const NAME: Record<Method, string> = { avalanche: 'Avalanche', snowball: 'Snowball', minimums: 'Minimums' };
const HOW: Record<Method, string> = { avalanche: 'Highest rate first. Costs the least.', snowball: 'Smallest balance first. Quick wins.', minimums: 'Just the smallest payments. For comparison.' };

function doneIn(p: PlanResult) { return p.capped ? 'Not within 50 years' : monthsPlain(p.months); }

export default function PayoffPage() {
  const { wallet } = useWallet();
  const tones = useTones();
  const debts = wallet.debts ?? [];
  const inputs = useMemo(() => toInputs(debts), [debts]);
  const [extra, setExtra] = useState(0);
  const [onceAmount, setOnceAmount] = useState<number | null>(null);
  const [onceMonth, setOnceMonth] = useState(1);
  const [method, setMethod] = useState<Method>('avalanche');
  const now = useMemo(() => new Date(), []);
  const once = useMemo(() => (onceAmount && onceAmount > 0 ? { month: onceMonth, amount: onceAmount } : undefined), [onceAmount, onceMonth]);
  const cmp = useMemo(() => compare(inputs, extra, once), [inputs, extra, once]);
  const without = useMemo(() => (once ? compare(inputs, extra) : null), [inputs, extra, once]);
  const plus100 = useMemo(() => compare(inputs, extra + 100, once), [inputs, extra, once]);
  const under = useMemo(() => underwaterDebts(inputs), [inputs]);
  const open = inputs.filter(d => d.balance > 0);
  const budget = Math.round(open.reduce((s, d) => s + d.minPayment, 0) * 100) / 100 + extra;

  if (!debts.length) return (
    <Page narrow>
      <PageHeader title="Payoff plan" what="The best way to pay off your cards and loans." />
      <EmptyState title="Add what you owe first" action={<LinkButton to="/debts" size="large">Add what you owe</LinkButton>}>We use your balances, rates and smallest payments to build a plan.</EmptyState>
    </Page>
  );

  const plan = cmp[method];
  const best = cmp[cmp.recommended];
  const onceWay = method === 'minimums' ? 'avalanche' : method;
  const shown = method === 'minimums' ? cmp.minimums : plan;
  const mini = plus100[method === 'minimums' ? 'avalanche' : method];
  const miniBase = method === 'minimums' ? cmp.avalanche : plan;
  const series = [
    { name: NAME[method === 'minimums' ? 'avalanche' : method], values: [open.reduce((s, d) => s + d.balance, 0), ...(method === 'minimums' ? cmp.avalanche : plan).rows.map(r => r.balance)], color: tones.primary },
    ...(method === 'minimums' ? [] : [{ name: 'Minimums only', values: [open.reduce((s, d) => s + d.balance, 0), ...cmp.minimums.rows.map(r => r.balance)], color: tones.muted, dashed: true }]),
  ];

  return (
    <Page narrow>
      <PageHeader title="Payoff plan" what="The best way to pay off all your cards and loans." />
      {under.length > 0 && <Alert severity="warning" role="alert">{under.map(u => `${u.name}: your smallest payment doesn’t cover the ${money(u.interest, true)} of interest each month. You need to pay more than that for it to ever go down.`).join(' ')}</Alert>}
      <Section>
        <Stack spacing={3}>
          <ExtraSlider id="payoff-extra" value={extra} onChange={setExtra} label="Extra each month beyond the smallest payments" />
          <Text color="secondary" aria-live="polite">Your total each month: <strong>{money(budget)}</strong> ({money(budget - extra)} smallest payments + {money(extra)} extra)</Text>
          <Text variant="h3" component="h2">One-time payment</Text>
          <Text color="secondary">Expecting a tax refund or a bonus? See what happens if you put it toward what you owe.</Text>
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6 }}><NumField id="payoff-once" label="One-time amount" prefix="$" value={onceAmount} onChange={setOnceAmount} /></Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField select fullWidth id="payoff-once-month" label="When" value={onceMonth} onChange={e => setOnceMonth(Number(e.target.value))}>
                {Array.from({ length: 24 }, (_, i) => <SelectOption key={i + 1} value={i + 1}>{monthYear(now, i + 1)}</SelectOption>)}
              </TextField>
            </Grid>
          </Grid>
          {once && without && <Text aria-live="polite">
            {cmp[onceWay].months < once.month ? 'You would already be done before then.'
              : <>That one payment saves <strong>{money(Math.max(0, without[onceWay].totalInterest - cmp[onceWay].totalInterest))}</strong> in interest{without[onceWay].months > cmp[onceWay].months && <> and you finish <strong>{monthsPlain(without[onceWay].months - cmp[onceWay].months)}</strong> sooner</>}.</>}
          </Text>}
        </Stack>
      </Section>

      <Section>
        <Stack spacing={3}>
          <Stack spacing={1}>
            <Text color="secondary">Our pick for you: <strong>{NAME[cmp.recommended]}</strong></Text>
            <Box aria-live="polite" aria-atomic="true">
              <Big size="hero" label="You could be debt-free in" value={doneIn(best)} extra={!best.capped && <Text>{monthYear(now, best.months)}</Text>} />
            </Box>
          </Stack>
          <Text>{cmp.verdict}</Text>
          {best.capped && <Alert severity="warning">{`At this pace the debts aren’t paid off within ${MAX_MONTHS / 12} years. Try paying a bit extra each month.`}</Alert>}
          <RadioGroup aria-label="Way to pay off" value={method} onChange={(_, v) => setMethod(v as Method)} style={{ gap: 8 }}>
            {(['avalanche', 'snowball', 'minimums'] as Method[]).map(m => <Radio key={m} value={m}>{NAME[m]}</Radio>)}
          </RadioGroup>
          <Text color="secondary">{HOW[method]} <WhatsThis slug="avalanche-vs-snowball" /></Text>
        </Stack>
      </Section>

      <Section aria-label="Side by side">
        <Table aria-label="The three ways side by side">
          <thead><tr><th scope="col">Way</th><th scope="col">Time</th><th scope="col">Interest</th><th scope="col">You save</th></tr></thead>
          <tbody>{(['avalanche', 'snowball', 'minimums'] as Method[]).map(m => {
            const p = cmp[m];
            return <tr key={m}><th scope="row">{NAME[m]}</th><td>{p.capped ? '50+ yrs' : monthsPlain(p.months)}</td><td>{money(p.totalInterest)}</td><td>{m === 'minimums' ? '–' : money(cmp.interestSaved[m])}</td></tr>;
          })}</tbody>
        </Table>
      </Section>

      <Section title="Order you’ll pay them off">
        <Box component="ol" style={{ margin: 0, paddingLeft: 24, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {shown.order.map(o => (
            <li key={o.id}><strong>{o.name}</strong> <Box component="span" style={{ color: 'var(--app-muted)' }}>{o.month == null ? ' · not paid off in 50 years' : o.month === 0 ? ' · already paid' : ` · paid off ${monthYear(now, o.month)} (month ${o.month})`}</Box></li>
          ))}
        </Box>
      </Section>

      <Section title="How your balance goes down">
        <Stack spacing={1}>
          <BalanceChart series={series} label={`Total owed over time. ${NAME[method === 'minimums' ? 'avalanche' : method]} reaches zero in ${monthsPlain(miniBase.months)}.`} />
          <Stack direction="row" spacing={2} style={{ flexWrap: 'wrap' }}>
            <Text><Swatch color={tones.primary} />{NAME[method === 'minimums' ? 'avalanche' : method]}</Text>
            {method !== 'minimums' && <Text><Swatch color={tones.muted} />Minimums only</Text>}
          </Stack>
        </Stack>
      </Section>

      <Section>
        <Stack spacing={1} aria-live="polite">
          <Text variant="h2" component="h2">What if I pay $100 more?</Text>
          <Text>
            {mini.months < miniBase.months || mini.totalInterest < miniBase.totalInterest
              ? <>You finish <strong>{monthsPlain(Math.max(0, miniBase.months - mini.months))}</strong> sooner and pay <strong>{money(Math.max(0, miniBase.totalInterest - mini.totalInterest))}</strong> less interest.</>
              : 'It would not change much for these debts.'}
          </Text>
        </Stack>
      </Section>

      <Details title="Show the months"><Schedule plan={shown} now={now} /></Details>
      <Details title="Move a card balance to a low-rate card?"><Transfer extraBudget={extra} /></Details>
      <Details title="How we work this out"><Text color="secondary">Each month we add interest at your yearly rate divided by 12, then take off your payment. When a debt is paid off, its payment moves to the next one. Real cards add interest every day, so these are close estimates, not exact figures. Nothing here is financial advice.</Text></Details>
    </Page>
  );
}

function Schedule({ plan, now }: { plan: PlanResult; now: Date }) {
  return <DataTable label="Month by month" maxHeight={360} head={['Month', 'You pay', 'Interest', 'Still owed']} rows={plan.rows.map(r => [monthYear(now, r.month), money(r.payment, true), money(r.interest, true), money(r.balance, true)])} />;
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
  if (!card) return <Text color="secondary">Add a credit card in My debts to try this.</Text>;
  const payment = pay ?? card.minPayment + extraBudget;
  const r = balanceTransfer({ balance: card.balance, currentAprPct: card.aprPct, payment, feePct: fee ?? 0, introMonths: Math.round(intro ?? 0), newAprPct: apr ?? 0 });
  return (
    <Stack spacing={3}>
      <Text color="secondary">A balance transfer moves a card’s balance to a new card, often with a low rate for a while and a fee. <WhatsThis slug="balance-transfers" /></Text>
      {cards.length > 1 && <TextField select label="Which card" value={card.id} onChange={e => setId(e.target.value)}>{cards.map(c => <SelectOption key={c.id} value={c.id}>{`${c.name} (${money(c.balance)})`}</SelectOption>)}</TextField>}
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6 }}><NumField id="bt-fee" label="Transfer fee" suffix="%" step={0.5} value={fee} onChange={setFee} /></Grid>
        <Grid size={{ xs: 12, sm: 6 }}><NumField id="bt-intro" label="Low-rate months" suffix="months" value={intro} onChange={setIntro} /></Grid>
        <Grid size={{ xs: 12, sm: 6 }}><NumField id="bt-apr" label="Rate after that" suffix="%" step={0.5} value={apr} onChange={setApr} /></Grid>
        <Grid size={{ xs: 12, sm: 6 }}><NumField id="bt-pay" label="You pay a month" prefix="$" value={payment} onChange={setPay} /></Grid>
      </Grid>
      <Box aria-live="polite">
        <DataTable label="Keep it or move it" head={['', 'Keep it', 'Move it']} rows={[
          ['Paid off in', r.keep.months == null ? 'Never at this payment' : monthsPlain(r.keep.months), r.move.months == null ? 'Never at this payment' : monthsPlain(r.move.months)],
          ['Interest', money(r.keep.interest), money(r.move.interest)],
          ['Transfer fee', '$0', money(r.move.fee)],
          ['Total cost', money(r.keep.interest), money(r.move.interest + r.move.fee)],
        ]} />
        <Text style={{ marginTop: 16 }}>
          {r.saves == null ? (r.worthIt ? 'Moving it would let you finally pay it off.' : 'Even after moving, this payment is too small.')
            : r.saves > 0 ? <>Moving it saves about <strong>{money(r.saves)}</strong>.{r.introPaidOff ? ' You would be done before the low rate ends.' : ''}</>
              : <>Moving it would cost about <strong>{money(-r.saves)}</strong> more. Keeping it is cheaper.</>}
        </Text>
      </Box>
    </Stack>
  );
}
