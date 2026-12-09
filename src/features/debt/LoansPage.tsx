import { useMemo, useState } from 'react';
import { Button, Card, Collapse, Flex, Segmented, Switch, Table, Typography, theme } from 'antd';
import { Plus } from 'lucide-react';
import { LinkButton, Page, useToast } from '../../components/common';
import { PageHeader } from '../../components/blocks';
import { amortize, carLoan, homeLoan, payoffTime, personalLoan, studentLoan, withExtra, type Amortization } from '../../lib/debt/amortization';
import { money, monthYear, monthsPlain, round2 } from '../../lib/debt/money';
import { newDebtId, type DebtType } from '../../lib/debt/types';
import { useWallet } from '../../lib/useWallet';
import { Big, Donut, ExtraSlider, NumField, WhatsThis } from './shared';

type Kind = 'home' | 'car' | 'personal' | 'student' | 'card';
interface Result { title: string; payment: number; paymentLabel: string; breakdown?: string; financed: number; apr: number; totalInterest: number; totalCost: number; months: number; schedule: Amortization; parts: { label: string; value: number; kind: 'principal' | 'interest' | 'extras' }[]; debtType: DebtType; name: string }

interface HomeS { price: number | null; down: number | null; apr: number | null; years: number | null; tax: number | null; ins: number | null; hoa: number | null; closing: number | null }
interface CarS { price: number | null; down: number | null; trade: number | null; apr: number | null; months: number | null; tax: number | null }
interface PerS { amount: number | null; apr: number | null; months: number | null }
interface StuS { amount: number | null; apr: number | null; years: number | null; grace: number | null }
interface CardS { balance: number | null; apr: number | null; pay: number | null }
const n0 = (v: number | null) => v ?? 0;

function calcHome(s: HomeS, years: number): Result {
  const h = homeLoan({ price: n0(s.price), down: n0(s.down), aprPct: n0(s.apr), years, taxYear: n0(s.tax), insuranceYear: n0(s.ins), hoaMonth: n0(s.hoa), closingPct: n0(s.closing) });
  const extras = round2((h.taxMonthly + h.insuranceMonthly + h.hoaMonthly) * h.months + h.pmiMonthly * h.pmiMonths);
  const more = round2(h.monthlyTotal - h.payment);
  return { title: 'Home', name: 'Mortgage', debtType: 'home', payment: h.monthlyTotal, paymentLabel: 'a month, all in', financed: h.loan, apr: n0(s.apr), totalInterest: h.totalInterest, totalCost: h.totalCost, months: h.months, schedule: h.schedule,
    breakdown: more > 0 ? `${money(h.payment, true)} for the loan + ${money(more, true)} for tax, insurance${h.pmiMonthly ? ' and PMI' : ''}${h.hoaMonthly ? ' and HOA' : ''}` : `${money(h.payment, true)} for the loan`,
    parts: [{ label: 'Your loan', value: h.loan, kind: 'principal' }, { label: 'Interest', value: h.totalInterest, kind: 'interest' }, { label: 'Tax, insurance & more', value: extras, kind: 'extras' }] };
}
function calcCar(s: CarS, months: number): Result {
  const c = carLoan({ price: n0(s.price), down: n0(s.down), tradeIn: n0(s.trade), aprPct: n0(s.apr), months, salesTaxPct: n0(s.tax) });
  return { title: 'Car', name: 'Car loan', debtType: 'car', payment: c.payment, paymentLabel: 'a month', financed: c.financed, apr: n0(s.apr), totalInterest: c.totalInterest, totalCost: c.totalCost, months: c.months, schedule: c.schedule,
    breakdown: c.tax > 0 ? `You borrow ${money(c.financed)} (includes ${money(c.tax)} sales tax)` : `You borrow ${money(c.financed)}`,
    parts: [{ label: 'Your loan', value: c.financed, kind: 'principal' }, { label: 'Interest', value: c.totalInterest, kind: 'interest' }] };
}
function calcPersonal(s: PerS, months: number): Result {
  const p = personalLoan({ amount: n0(s.amount), aprPct: n0(s.apr), months });
  return { title: 'Personal', name: 'Personal loan', debtType: 'personal', payment: p.payment, paymentLabel: 'a month', financed: p.financed, apr: n0(s.apr), totalInterest: p.totalInterest, totalCost: p.totalCost, months: p.months, schedule: p.schedule,
    parts: [{ label: 'Your loan', value: p.financed, kind: 'principal' }, { label: 'Interest', value: p.totalInterest, kind: 'interest' }] };
}
function calcStudent(s: StuS, years: number): Result {
  const p = studentLoan({ amount: n0(s.amount), aprPct: n0(s.apr), years, graceMonths: n0(s.grace) });
  return { title: 'Student', name: 'Student loan', debtType: 'student', payment: p.payment, paymentLabel: 'a month', financed: p.financed, apr: n0(s.apr), totalInterest: p.totalInterest, totalCost: p.totalCost, months: p.months, schedule: p.schedule,
    breakdown: p.graceInterest > 0 ? `Interest of ${money(p.graceInterest)} grows before you start paying and is added to the loan` : undefined,
    parts: [{ label: 'Your loan', value: n0(s.amount), kind: 'principal' }, { label: 'Interest', value: p.totalInterest, kind: 'interest' }] };
}

export default function LoansPage() {
  const [kind, setKind] = useState<Kind>('home');
  const [home, setHome] = useState<HomeS>({ price: 375000, down: 75000, apr: 6.5, years: 30, tax: null, ins: null, hoa: null, closing: null });
  const [car, setCar] = useState<CarS>({ price: 30000, down: 3000, trade: null, apr: 7, months: 60, tax: null });
  const [per, setPer] = useState<PerS>({ amount: 10000, apr: 11, months: 36 });
  const [stu, setStu] = useState<StuS>({ amount: 30000, apr: 5.5, years: 10, grace: null });
  const [card, setCard] = useState<CardS>({ balance: 5000, apr: 22, pay: 200 });
  const [cmp, setCmp] = useState(false);
  const [cmpTerm, setCmpTerm] = useState<number | null>(null);
  const [extra, setExtra] = useState(0);

  const term = { home: n0(home.years), car: n0(car.months), personal: n0(per.months), student: n0(stu.years), card: 0 }[kind];
  const altDefault = { home: term === 30 ? 15 : 30, car: term === 60 ? 72 : 60, personal: term === 36 ? 60 : 36, student: term === 10 ? 20 : 10, card: 0 }[kind];
  const alt = cmpTerm ?? altDefault;
  const unit = kind === 'home' || kind === 'student' ? 'years' : 'months';
  const run = (t: number): Result | null => kind === 'home' ? calcHome(home, t) : kind === 'car' ? calcCar(car, t) : kind === 'personal' ? calcPersonal(per, t) : kind === 'student' ? calcStudent(stu, t) : null;
  const a = useMemo(() => run(term), [kind, home, car, per, stu, term]); // eslint-disable-line react-hooks/exhaustive-deps
  const b = useMemo(() => (cmp ? run(alt) : null), [cmp, alt, kind, home, car, per, stu]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Page narrow className="debt-page">
      <PageHeader title="Loan calculator" what="See what a loan really costs. Nothing you type leaves this device." />
      <Segmented block size="large" value={kind} onChange={v => { setKind(v as Kind); setCmp(false); setCmpTerm(null); setExtra(0); }} aria-label="Kind of loan"
        options={[{ value: 'home', label: 'Home' }, { value: 'car', label: 'Car' }, { value: 'personal', label: 'Personal' }, { value: 'student', label: 'Student' }, { value: 'card', label: 'Card' }]} />

      {kind === 'card' ? <CardPayoff s={card} set={setCard} /> : (
        <>
          <Card className="debt-card" styles={{ body: { padding: 24 } }}>
            <Flex vertical gap={24}>
              {kind === 'home' && <HomeInputs s={home} set={setHome} />}
              {kind === 'car' && <CarInputs s={car} set={setCar} />}
              {kind === 'personal' && <PerInputs s={per} set={setPer} />}
              {kind === 'student' && <StuInputs s={stu} set={setStu} />}
              <Flex align="center" justify="space-between" gap={16}>
                <label htmlFor="cmp" className="debt-label"><Typography.Text strong>Compare with another {unit === 'years' ? 'length' : 'length'}</Typography.Text></label>
                <Switch id="cmp" checked={cmp} onChange={setCmp} />
              </Flex>
              {cmp && <NumField id="cmp-term" label={`Other length`} suffix={unit} min={1} max={unit === 'years' ? 40 : 120} value={alt} onChange={setCmpTerm} />}
            </Flex>
          </Card>
          {a && <Results a={a} b={b} labelA={`${term} ${unit}`} labelB={`${alt} ${unit}`} extra={extra} setExtra={setExtra} apr={a.apr} />}
        </>
      )}
      <Typography.Text type="secondary" className="debt-small">Estimates only, not financial advice. We use the standard loan formula, with interest added each month. Your lender’s numbers may differ a little. We never connect to a lender or ask for account numbers.</Typography.Text>
    </Page>
  );
}

function Results({ a, b, labelA, labelB, extra, setExtra, apr }: { a: Result; b: Result | null; labelA: string; labelB: string; extra: number; setExtra: (n: number) => void; apr: number }) {
  const { token } = theme.useToken();
  const { actions } = useWallet();
  const toast = useToast();
  const now = useMemo(() => new Date(), []);
  const colors = { principal: token.colorPrimary, interest: token.colorWarning, extras: token.colorTextQuaternary };
  const fast = useMemo(() => (extra > 0 ? withExtra(a.financed, apr, a.months, extra) : null), [a.financed, apr, a.months, extra]);
  const addToDebts = () => {
    actions.upsertDebt({ id: newDebtId(), name: a.name, type: a.debtType, balance: a.financed, aprPct: apr, minPayment: a.schedule.payment, originalAmount: a.financed, termMonths: a.months });
    toast({ text: `Added ${a.name} to My debts.`, tone: 'success', action: { label: 'See it', to: '/debts' } });
  };
  const one = (r: Result, label?: string) => (
    <Flex vertical gap={24}>
      <div aria-live="polite" aria-atomic="true">
        <Big size="hero" label={label ? `Your payment · ${label}` : 'Your payment'} value={<>{money(r.payment, true)} <span className="debt-label" style={{ fontWeight: 400 }}>{r.paymentLabel}</span></>} extra={r.breakdown && <Typography.Text type="secondary" className="debt-small">{r.breakdown}</Typography.Text>} />
      </div>
      <div className="debt-grid2">
        <Big size="mid" label="Total interest" value={money(r.totalInterest)} />
        <Big size="mid" label="Total you pay" value={money(r.totalCost)} />
        <Big size="mid" label="Paid off in" value={monthYear(now, r.months)} />
        <Big size="mid" label="Length" value={monthsPlain(r.months)} />
      </div>
    </Flex>
  );
  return (
    <>
      <Card className="debt-card" styles={{ body: { padding: 24 } }}>
        {b ? <div className="debt-grid2" style={{ alignItems: 'start' }}>{one(a, labelA)}{one(b, labelB)}</div> : one(a)}
        {b && <Typography.Paragraph className="debt-label" style={{ marginTop: 24, marginBottom: 0 }}>{labelB} {b.totalInterest < a.totalInterest ? `costs ${money(a.totalInterest - b.totalInterest)} less in interest` : `costs ${money(b.totalInterest - a.totalInterest)} more in interest`}, with a payment that is {money(Math.abs(b.payment - a.payment), true)} {b.payment > a.payment ? 'higher' : 'lower'}.</Typography.Paragraph>}
      </Card>
      <Card className="debt-card" styles={{ body: { padding: 24 } }} title={<Typography.Title level={2} style={{ margin: 0, fontSize: 24, lineHeight: '32px' }}>Where the money goes</Typography.Title>}>
        <Donut label={`Where the money goes: ${a.parts.map(p => `${p.label} ${money(p.value)}`).join(', ')}`} parts={a.parts.map(p => ({ ...p, color: colors[p.kind], text: money(p.value) }))} />
      </Card>
      <Card className="debt-card" styles={{ body: { padding: 24 } }}>
        <Flex vertical gap={16}>
          <ExtraSlider id="loan-extra" label="Pay extra each month" value={extra} onChange={setExtra} max={1000} step={25} />
          <Typography.Text className="debt-label debt-num" aria-live="polite">
            {fast && fast.monthsSaved > 0 ? <>Pay {money(extra)} more a month and you save <strong>{money(fast.interestSaved)}</strong> and finish <strong>{monthsPlain(fast.monthsSaved)}</strong> sooner.</> : <span style={{ color: token.colorTextSecondary }}>Try an amount to see how much you could save.</span>}
          </Typography.Text>
        </Flex>
      </Card>
      <Flex vertical gap={8}>
        <Button type="primary" size="large" block icon={<Plus size={16} aria-hidden="true" />} onClick={addToDebts}>Add this to My debts</Button>
        <LinkButton to="/learn/what-is-amortization" type="link" style={{ alignSelf: 'center' }}>Why is so much of the first payments interest?</LinkButton>
      </Flex>
      <Collapse items={[{ key: 'amort', label: 'Show every payment', children: <AmortTable s={a.schedule} now={now} /> }]} />
    </>
  );
}

function AmortTable({ s, now }: { s: Amortization; now: Date }) {
  return (
    <Table size="small" rowKey="month" dataSource={s.rows} pagination={{ pageSize: 12, showSizeChanger: false, hideOnSinglePage: true }} scroll={{ x: 480 }} aria-label="Every payment"
      columns={[{ title: 'Month', dataIndex: 'month', render: (m: number) => monthYear(now, m) }, { title: 'You pay', dataIndex: 'payment', align: 'right', render: (v: number) => money(v, true) },
        { title: 'Interest', dataIndex: 'interest', align: 'right', render: (v: number) => money(v, true) }, { title: 'Loan', dataIndex: 'principal', align: 'right', render: (v: number) => money(v, true) }, { title: 'Still owed', dataIndex: 'balance', align: 'right', render: (v: number) => money(v, true) }]} />
  );
}

function More({ children }: { children: React.ReactNode }) { return <Collapse ghost items={[{ key: 'more', label: 'Add more detail', children: <Flex vertical gap={24}>{children}</Flex> }]} />; }

function HomeInputs({ s, set }: { s: HomeS; set: (s: HomeS) => void }) {
  const p = <K extends keyof HomeS>(k: K) => (v: number | null) => set({ ...s, [k]: v });
  const downPct = n0(s.price) > 0 ? (n0(s.down) / n0(s.price)) * 100 : 0;
  return (
    <>
      <NumField id="h-price" label="Home price" prefix="$" value={s.price} onChange={p('price')} />
      <NumField id="h-down" label="Down payment" prefix="$" value={s.down} onChange={p('down')} hint={<>{Math.round(downPct)}% down{downPct < 20 && downPct >= 0 && n0(s.price) > 0 ? ' · under 20%, so we add an estimate for PMI' : ''} <WhatsThis slug="pmi-explained" /></>} />
      <NumField id="h-apr" label="Yearly interest rate" suffix="%" step={0.125} max={100} value={s.apr} onChange={p('apr')} help={<WhatsThis slug="apr-vs-interest-rate" />} />
      <NumField id="h-years" label="Years to pay it off" suffix="years" min={1} max={40} value={s.years} onChange={p('years')} />
      <More>
        <NumField id="h-tax" label="Property tax" suffix="a year" prefix="$" value={s.tax} onChange={p('tax')} />
        <NumField id="h-ins" label="Home insurance" suffix="a year" prefix="$" value={s.ins} onChange={p('ins')} />
        <NumField id="h-hoa" label="HOA fees" suffix="a month" prefix="$" value={s.hoa} onChange={p('hoa')} />
        <NumField id="h-close" label="Closing costs" suffix="% of price" step={0.5} value={s.closing} onChange={p('closing')} help={<WhatsThis slug="points-and-closing-costs" />} hint="Paid once when you buy. Usually 2% to 5%." />
      </More>
    </>
  );
}
function CarInputs({ s, set }: { s: CarS; set: (s: CarS) => void }) {
  const p = <K extends keyof CarS>(k: K) => (v: number | null) => set({ ...s, [k]: v });
  return (
    <>
      <NumField id="c-price" label="Car price" prefix="$" value={s.price} onChange={p('price')} />
      <NumField id="c-down" label="Down payment" prefix="$" value={s.down} onChange={p('down')} />
      <NumField id="c-apr" label="Yearly interest rate" suffix="%" step={0.25} max={100} value={s.apr} onChange={p('apr')} help={<WhatsThis slug="apr-vs-interest-rate" />} />
      <NumField id="c-months" label="Length of the loan" suffix="months" min={1} max={120} value={s.months} onChange={p('months')} />
      <More>
        <NumField id="c-trade" label="Trade-in value" prefix="$" value={s.trade} onChange={p('trade')} />
        <NumField id="c-tax" label="Sales tax" suffix="%" step={0.25} value={s.tax} onChange={p('tax')} />
      </More>
    </>
  );
}
function PerInputs({ s, set }: { s: PerS; set: (s: PerS) => void }) {
  const p = <K extends keyof PerS>(k: K) => (v: number | null) => set({ ...s, [k]: v });
  return (
    <>
      <NumField id="p-amount" label="Loan amount" prefix="$" value={s.amount} onChange={p('amount')} />
      <NumField id="p-apr" label="Yearly interest rate" suffix="%" step={0.25} max={100} value={s.apr} onChange={p('apr')} help={<WhatsThis slug="apr-vs-interest-rate" />} />
      <NumField id="p-months" label="Length of the loan" suffix="months" min={1} max={120} value={s.months} onChange={p('months')} />
    </>
  );
}
function StuInputs({ s, set }: { s: StuS; set: (s: StuS) => void }) {
  const p = <K extends keyof StuS>(k: K) => (v: number | null) => set({ ...s, [k]: v });
  return (
    <>
      <NumField id="s-amount" label="Amount borrowed" prefix="$" value={s.amount} onChange={p('amount')} />
      <NumField id="s-apr" label="Yearly interest rate" suffix="%" step={0.25} max={100} value={s.apr} onChange={p('apr')} help={<WhatsThis slug="apr-vs-interest-rate" />} />
      <NumField id="s-years" label="Years to pay it off" suffix="years" min={1} max={40} value={s.years} onChange={p('years')} />
      <More><NumField id="s-grace" label="Months before you start paying" suffix="months" max={96} value={s.grace} onChange={p('grace')} hint="Interest keeps growing during this time." /></More>
    </>
  );
}

function CardPayoff({ s, set }: { s: CardS; set: (s: CardS) => void }) {
  const { token } = theme.useToken();
  const { actions } = useWallet();
  const toast = useToast();
  const now = useMemo(() => new Date(), []);
  const bal = n0(s.balance), apr = n0(s.apr), pay = n0(s.pay);
  const r = payoffTime(bal, apr, pay);
  const interest = round2(bal * apr / 1200);
  const sched = useMemo(() => amortize(bal, apr, Number.MAX_SAFE_INTEGER, { payment: pay, cap: 1200 }), [bal, apr, pay]);
  return (
    <>
      <Card className="debt-card" styles={{ body: { padding: 24 } }}>
        <Flex vertical gap={24}>
          <NumField id="cp-bal" label="What you owe" prefix="$" value={s.balance} onChange={v => set({ ...s, balance: v })} />
          <NumField id="cp-apr" label="Yearly interest rate" suffix="%" step={0.25} max={100} value={s.apr} onChange={v => set({ ...s, apr: v })} help={<WhatsThis slug="how-credit-card-interest-works" />} />
          <NumField id="cp-pay" label="You pay each month" prefix="$" value={s.pay} onChange={v => set({ ...s, pay: v })} />
        </Flex>
      </Card>
      <Card className="debt-card" styles={{ body: { padding: 24 } }}>
        <div aria-live="polite" aria-atomic="true">
          {bal <= 0 ? <Typography.Text type="secondary">Enter what you owe.</Typography.Text> : r ? (
            <Flex vertical gap={24}>
              <Big size="hero" label="You’d be paid off in" value={monthsPlain(r.months)} extra={<Typography.Text className="debt-label">{monthYear(now, r.months)}</Typography.Text>} />
              <div className="debt-grid2"><Big size="mid" label="Total interest" value={money(r.totalInterest)} /><Big size="mid" label="Total you pay" value={money(bal + r.totalInterest)} /></div>
              <Typography.Text type="secondary">Paying more each month shortens this a lot. <WhatsThis slug="minimum-payment-trap" /></Typography.Text>
            </Flex>
          ) : (
            <Flex vertical gap={8}>
              <Typography.Text strong className="debt-label" style={{ color: token.colorWarning }} role="alert">That payment is not enough.</Typography.Text>
              <Typography.Text className="debt-label">Interest alone is {money(interest, true)} a month. You need to pay more than that, for example {money(Math.ceil(interest + 1))}, for the balance to go down.</Typography.Text>
            </Flex>
          )}
        </div>
      </Card>
      <Flex vertical gap={8}>
        <Button type="primary" size="large" block icon={<Plus size={16} aria-hidden="true" />} disabled={bal <= 0} onClick={() => { actions.upsertDebt({ id: newDebtId(), name: 'Credit card', type: 'card', balance: bal, aprPct: apr, minPayment: pay }); toast({ text: 'Added Credit card to My debts.', tone: 'success', action: { label: 'See it', to: '/debts' } }); }}>Add this to My debts</Button>
      </Flex>
      {r && <Collapse items={[{ key: 'a', label: 'Show every payment', children: <AmortTable s={sched} now={now} /> }]} />}
    </>
  );
}
