// "What it really costs to buy a home": every cost, line by line, for each state. All math in src/lib/home/cost.ts.
import { useMemo, useState } from 'react';
import Accordion from '@mui/material/Accordion';
import AccordionDetails from '@mui/material/AccordionDetails';
import AccordionSummary from '@mui/material/AccordionSummary';
import Alert from '@mui/material/Alert';
import Autocomplete from '@mui/material/Autocomplete';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import Link from '@mui/material/Link';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { Details, LinkButton, NumField, Page, PageHeader, Section } from '../../components/common';
import { HOME_CHECKED, HOME_RATE, HOME_SOURCES, HOME_STATES } from '../../data/homeCosts';
import { prettyDate } from '../../lib/dates';
import { money, monthsPlain } from '../../lib/debt/money';
import { homeCost, MIN_DOWN, type GroupKey, type HomeInput, type HomeKind, type Line, type LoanKind } from '../../lib/home/cost';
import { AnswerCard, CalcLayout, SplitBlock } from '../calc/parts';
import { DataTable } from '../debt/shared';
import { useLocal } from '../tools/shared';

interface Saved { state: string; place: string; price: number | null; down: number | null; loan: LoanKind; apr: number | null; years: number | null; home: HomeKind; hoa: number | null; first: boolean; vaAgain: boolean; vaExempt: boolean; own: Record<string, number>; on: string[] }
const START: Saved = { state: 'TX', place: '', price: 400000, down: 10, loan: 'normal', apr: HOME_RATE, years: 30, home: 'house', hoa: null, first: true, vaAgain: false, vaExempt: false, own: {}, on: [] };
const LOANS: [LoanKind, string][] = [['normal', 'Normal loan (conventional)'], ['fha', 'FHA loan'], ['va', 'VA loan (military)'], ['usda', 'USDA loan (rural)'], ['cash', 'No loan, all cash']];
const HOMES: [HomeKind, string][] = [['house', 'House'], ['condo', 'Condo or townhouse'], ['new', 'Brand-new home']];
const GROUPS: [GroupKey, string][] = [['loan', 'Getting the loan'], ['legal', 'Checks and paperwork'], ['tax', 'Government fees and taxes'], ['ahead', 'Paid ahead'], ['after', 'After you get the keys']];
const fmt = (n: number) => money(Math.round(n));

function CostLine({ l, set, last }: { l: Line; set: (v: number | null) => void; last: boolean }) {
  return (
    <ListItem disableGutters divider={!last}>
      <Stack direction="row" spacing={2} sx={{ width: '100%', alignItems: 'center', justifyContent: 'space-between' }}>
        <Box sx={{ minWidth: 0 }}><Typography>{l.label}</Typography><Typography variant="body2" color="text.secondary">{l.why}</Typography></Box>
        <NumField id={`h-${l.id}`} size="small" value={l.amount} min={0} max={1e8} prefix="$" onChange={set} sx={{ width: 136, flex: 'none' }} inputProps={{ 'aria-label': `${l.label}, amount` }} />
      </Stack>
    </ListItem>
  );
}

export default function BuyHomePage() {
  const [saved, setSaved] = useLocal<Saved>('perkpilot.home', START);
  const s: Saved = { ...START, ...saved };
  const [open, setOpen] = useState<string | null>(null);
  const st = HOME_STATES.find(x => x.code === s.state) ?? HOME_STATES[0];
  const put = (p: Partial<Saved>) => setSaved({ ...s, ...p });
  const input: HomeInput = { price: Math.min(1e8, s.price ?? 0), downPct: Math.min(100, s.down ?? 0), loan: s.loan, apr: Math.min(30, s.apr ?? 0), years: Math.min(40, s.years ?? 30) || 30, home: s.home, hoa: Math.min(1e5, s.hoa ?? 0), first: s.first, vaAgain: s.vaAgain, vaExempt: s.vaExempt, place: s.place, own: s.own, on: s.on };
  const r = homeCost(st, input);
  const own = (id: string) => (v: number | null) => { if (v === r.lines.find(l => l.id === id)?.amount) return; const o = { ...s.own }; if (v === null) delete o[id]; else o[id] = v; put({ own: o }); };
  const of = (g: GroupKey) => r.lines.filter(l => l.group === g), sum = (g: GroupKey) => of(g).reduce((t, l) => t + l.amount, 0);
  const table = useMemo(() => open === 'states' ? HOME_STATES.map(x => ({ x, c: homeCost(x, { ...input, place: '', own: {} }) })).sort((a, b) => a.c.monthly - b.c.monthly) : [], [open, JSON.stringify(input)]); // eslint-disable-line react-hooks/exhaustive-deps
  const months = of('month');
  const loanOnly = months.find(l => l.id === 'm-loan')?.amount ?? 0;
  const extraOn = of('maybe').filter(l => s.on.includes(l.id));

  const group = (g: string, title: string, total: string, body: React.ReactNode) => (
    <Accordion key={g} variant="outlined" disableGutters expanded={open === g} onChange={(_, e) => setOpen(e ? g : null)}>
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Stack direction="row" spacing={2} sx={{ width: '100%', justifyContent: 'space-between', pr: 1 }}><Typography>{title}</Typography><Typography sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{total}</Typography></Stack>
      </AccordionSummary>
      <AccordionDetails>{body}</AccordionDetails>
    </Accordion>
  );
  const rows = (ls: Line[]) => <List disablePadding>{ls.map((l, i) => <CostLine key={l.id} l={l} set={own(l.id)} last={i === ls.length - 1} />)}</List>;

  return (
    <Page>
      <PageHeader title="What it really costs to buy a home" what="Every cost, before it surprises you. For all 50 states and DC." />
      <CalcLayout
        answer={<AnswerCard label="Cash you need" value={fmt(r.cash)}
          second={<Box><Typography color="text.secondary">Then each month</Typography><Typography component="p" variant="h2" data-testid="home-month" sx={{ fontVariantNumeric: 'tabular-nums' }}>{fmt(r.monthly)}</Typography></Box>} />}
        inputs={
          <Section title="Your home">
            <Stack spacing={2.5}>
              <Autocomplete id="home-state" options={HOME_STATES} value={st} disableClearable getOptionLabel={o => o.name} isOptionEqualToValue={(a, b) => a.code === b.code} onChange={(_, v) => put({ state: v.code, place: '', own: {}, on: [] })} renderInput={p => <TextField {...p} label="State" />} />
              {st.places && <TextField select id="home-place" label="City or area" value={s.place} onChange={e => put({ place: e.target.value })} slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}>
                <MenuItem value="">Somewhere else in {st.name}</MenuItem>{st.places.map(p => <MenuItem key={p.id} value={p.id}>{p.label}</MenuItem>)}
              </TextField>}
              <NumField id="home-price" label="Home price" prefix="$" value={s.price} min={0} max={1e8} onChange={v => put({ price: v })} helperText={`A typical home in ${st.name} is about ${fmt(st.price)}.`} />
              <TextField select id="home-loan" label="How will you pay?" value={s.loan} onChange={e => { const loan = e.target.value as LoanKind; put({ loan, down: loan === 'cash' ? s.down : Math.max(MIN_DOWN[loan], loan === 'va' || loan === 'usda' ? 0 : s.down ?? 0), own: {} }); }}>{LOANS.map(([v, l]) => <MenuItem key={v} value={v}>{l}</MenuItem>)}</TextField>
              {s.loan !== 'cash' && <NumField id="home-down" label="Down payment" suffix="%" value={s.down} min={0} max={100} onChange={v => put({ down: v })} helperText={`${fmt(r.down)} of the price`} />}
              <TextField select id="home-kind" label="Kind of home" value={s.home} onChange={e => put({ home: e.target.value as HomeKind, own: {}, hoa: e.target.value === 'condo' && !s.hoa ? 350 : s.hoa })}>{HOMES.map(([v, l]) => <MenuItem key={v} value={v}>{l}</MenuItem>)}</TextField>
              <NumField id="home-hoa" label="HOA fee a month" prefix="$" value={s.hoa} min={0} max={1e5} onChange={v => put({ hoa: v })} helperText="Leave empty if there isn’t one." />
              {s.loan !== 'cash' && <>
                <NumField id="home-apr" label="Mortgage rate" suffix="%" value={s.apr} min={0} max={30} onChange={v => put({ apr: v })} helperText={`${HOME_RATE}% was the average in the week of December 17, 2026.`} />
                <NumField id="home-years" label="Years to pay it off" suffix="years" value={s.years} min={1} max={40} onChange={v => put({ years: v })} />
              </>}
              <Box>
                <FormControlLabel control={<Checkbox checked={s.first} onChange={(_, v) => put({ first: v })} />} label="This is my first home" />
                {s.loan === 'va' && <>
                  <FormControlLabel control={<Checkbox checked={s.vaAgain} onChange={(_, v) => put({ vaAgain: v })} />} label="I’ve used a VA loan before" />
                  <FormControlLabel control={<Checkbox checked={s.vaExempt} onChange={(_, v) => put({ vaExempt: v })} />} label="I get VA disability pay (no VA fee)" />
                </>}
              </Box>
              {(Object.keys(s.own).length > 0 || s.on.length > 0) && <Button sx={{ alignSelf: 'flex-start' }} onClick={() => put({ own: {}, on: [] })}>Go back to our estimates</Button>}
            </Stack>
          </Section>}>
        {r.warn.map(w => <Alert key={w} severity="warning">{w}</Alert>)}

        <section aria-labelledby="home-cash">
          <Typography variant="h2" component="h2" id="home-cash" sx={{ mb: 0.5 }}>Cash you need: {fmt(r.cash)}</Typography>
          <Typography color="text.secondary" sx={{ mb: 1.5 }}>Tap a line to see what’s in it. Type over any number you know better.</Typography>
          <Box sx={{ border: 1, borderColor: 'divider', borderBottom: 0, borderRadius: '10px 10px 0 0', display: 'flex', justifyContent: 'space-between', px: 2, py: 1.5, bgcolor: 'background.paper' }}><Typography>{s.loan === 'cash' ? 'The home itself' : 'Down payment'}</Typography><Typography sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{fmt(r.down)}</Typography></Box>
          {GROUPS.filter(([g]) => of(g).length).map(([g, t]) => group(g, t, fmt(sum(g)), rows(of(g))))}
          {group('maybe', 'Could also come up', extraOn.length ? fmt(extraOn.reduce((t, l) => t + l.amount, 0)) : 'Not counted', <>
            <Typography color="text.secondary" sx={{ mb: 1 }}>Tick the ones you want counted.</Typography>
            <List disablePadding>{of('maybe').map(l => (
              <ListItem key={l.id} disableGutters sx={{ py: 0.5 }}>
                <FormControlLabel sx={{ alignItems: 'flex-start', m: 0 }} control={<Checkbox checked={s.on.includes(l.id)} onChange={(_, v) => put({ on: v ? [...s.on, l.id] : s.on.filter(x => x !== l.id) })} />}
                  label={<Box sx={{ pt: 1 }}><Typography>{l.label}, about {fmt(l.amount)}</Typography><Typography variant="body2" color="text.secondary">{l.why}</Typography></Box>} />
              </ListItem>))}</List>
          </>)}
        </section>

        <section aria-labelledby="home-monthly">
          <Typography variant="h2" component="h2" id="home-monthly" sx={{ mb: 0.5 }}>Each month: {fmt(r.monthly)}</Typography>
          <Typography color="text.secondary" sx={{ mb: 1.5 }}>{s.loan === 'cash' ? 'Even with no loan, a home keeps costing money.' : `The loan is only ${fmt(loanOnly)} of it.`}</Typography>
          <Section><SplitBlock parts={months.map(l => ({ label: l.label, value: l.amount }))} label="Your cost each month" /></Section>
          {group('month', 'See and change each one', fmt(r.monthly), rows(months))}
          {r.miMonths !== 0 && <Typography sx={{ mt: 1.5 }}>{r.miMonths === null ? 'Mortgage insurance on this loan lasts until you refinance or pay it off.' : `Mortgage insurance ends after about ${monthsPlain(r.miMonths)}. Ask your lender to stop it once you owe 80% of the price.`}</Typography>}
          {r.financedFee > 0 && <Typography sx={{ mt: 1.5 }}>Your loan also includes a {fmt(r.financedFee)} government fee, added to what you owe.</Typography>}
        </section>

        <Section title="The big picture">
          <List disablePadding>{([['First year, everything', r.firstYear], ...(r.loan > 0 ? [[`Interest over ${input.years} years`, Math.max(0, r.payment * Math.round(input.years * 12) - r.loan)]] : []), ['Savings to keep on top, about 3 months of costs', r.cushion]] as [string, number][]).map(([l, v], i, a) => (
            <ListItem key={l} disableGutters divider={i < a.length - 1}><Stack direction="row" spacing={2} sx={{ width: '100%', justifyContent: 'space-between' }}><Typography>{l}</Typography><Typography sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{fmt(v)}</Typography></Stack></ListItem>))}</List>
        </Section>

        <Section title={`Don’t get caught out in ${st.name}`}>
          <Box component="ul" sx={{ m: 0, pl: 2.5 }}>{st.watch.map(w => <Typography component="li" key={w} sx={{ mb: 1 }}>{w}</Typography>)}
            {s.first && <Typography component="li" sx={{ mb: 1 }}>Search for “{st.name} housing finance agency”. Most states help first-time buyers with the down payment.</Typography>}
            <Typography component="li">The deposit you pay with your offer, often 1% to 3%, counts toward this cash. You can lose it if you back out for a reason your contract doesn’t allow.</Typography>
          </Box>
        </Section>

        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
          <LinkButton variant="outlined" to="/calculators/afford">How much can I afford?</LinkButton>
          <LinkButton variant="outlined" to="/calculators/rent-or-buy">Rent or buy?</LinkButton>
          <LinkButton variant="outlined" to="/calculators/down-payment">Save for it</LinkButton>
        </Stack>

        <Box>{group('states', 'The same home in every state', '', table.length ? <DataTable label="The same home in every state, cheapest each month first" head={['State', 'Each month', 'Cash you need']} rows={table.map(({ x, c }) => [x.name, fmt(c.monthly), fmt(c.cash)])} maxHeight={420} /> : null)}</Box>
        <Details title="Where these numbers come from">
          <Stack spacing={1}>
            <Typography>Checked {prettyDate(HOME_CHECKED)}. These are starting estimates, not quotes. Property tax and insurance change from town to town and home to home, so ask for the real tax bill and a real insurance quote before you offer.</Typography>
            <Typography>Sources often disagree, above all on home insurance.{st.insEst ? ` For ${st.name} we only found a rougher insurance estimate.` : ''} Title, closing company, lawyer and recording fees come from an open set of 2026 state averages. Fees like inspection, moving and repairs are national guesses.</Typography>
            <Box component="ul" sx={{ m: 0, pl: 2.5 }}>{HOME_SOURCES.map(([what, who, url]) => <li key={url}><Typography component="span">{what}: </Typography><Link href={url} target="_blank" rel="noopener noreferrer">{who}</Link></li>)}</Box>
          </Stack>
        </Details>
      </CalcLayout>
      <Typography variant="body2" color="text.secondary">Estimates only, not money, tax or legal advice. What you type stays on this device.</Typography>
    </Page>
  );
}
