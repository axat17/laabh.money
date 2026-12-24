import { useMemo, useRef, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Accordion from '@mui/material/Accordion';
import AccordionDetails from '@mui/material/AccordionDetails';
import AccordionSummary from '@mui/material/AccordionSummary';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Grid from '@mui/material/Grid';
import Link from '@mui/material/Link';
import Slider from '@mui/material/Slider';
import Stack from '@mui/material/Stack';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { EmptyState, Page, PageHeader, Section } from '../components/common';
import { CardArt } from '../components/CardArt';
import { NoCardsYet, useOwnedCards, useValuationCtx } from '../components/walletUi';
import { useSpend } from '../features/v5/shared';
import { usd } from '../lib/format';
import { shortName } from '../lib/plain';
import { totalAnnualSpend, evaluateCard, VERDICT_WORDS, verdictSentence, type WorthIt } from '../lib/v5/worthIt';
import { useToday } from '../lib/useToday';
import { useWallet } from '../lib/useWallet';
import { useData } from '../lib/data';

const d = (n: number) => usd(Math.round(n));
/** The 5 sliders. Travel is split into flights and hotels so the planner still understands the saved numbers. */
const SLIDERS = [
  { id: 'groceries', label: 'Groceries', max: 2000, step: 25, def: 600 },
  { id: 'dining', label: 'Restaurants & food delivery', max: 1500, step: 25, def: 250 },
  { id: 'gas', label: 'Gas', max: 600, step: 10, def: 150 },
  { id: 'travel', label: 'Travel (flights & hotels)', max: 2000, step: 25, def: 100 },
  { id: 'other', label: 'Everything else', max: 4000, step: 50, def: 700 },
] as const;
type Vals = Record<(typeof SLIDERS)[number]['id'], number>;
const toProfile = (v: Vals) => ({ groceries: v.groceries, dining: v.dining, gas: v.gas, flights: Math.round(v.travel * 0.6), hotels: Math.round(v.travel * 0.4), other: v.other });
const fromProfile = (p: Record<string, number>): Vals => ({ groceries: p.groceries ?? 0, dining: p.dining ?? 0, gas: p.gas ?? 0, travel: (p.flights ?? 0) + (p.hotels ?? 0), other: p.other ?? 0 });
const SIMPLE = new Set(['groceries', 'dining', 'gas', 'flights', 'hotels', 'other']);

function CardRow({ w, baselinePct, creditPct }: { w: WorthIt; baselinePct: number; creditPct: number }) {
  const be = w.breakEven;
  const v = VERDICT_WORDS[w.verdict];
  const name = shortName(w.card);
  const facts: [string, React.ReactNode][] = [
    ['Yearly fee', <>{w.fee ? d(w.fee) : '$0'}{w.firstYearFree && <Typography component="span" color="text.secondary"> (free this first year)</Typography>}</>],
    [w.creditsBasis === 'used' ? 'Free money you used' : 'Free money you might use', d(w.creditsCounted)],
    [`More than a plain ${baselinePct}% card`, `${w.extraRewards >= 0 ? '+' : '-'}${d(Math.abs(w.extraRewards))}`],
    ['You get', <strong data-testid="worth-net">{w.net >= 0 ? `${d(w.net)} more than you pay` : `${d(w.net)} less than a plain card`}</strong>],
  ];
  return (
    <Section data-testid={`worth-${w.card.id}`} aria-labelledby={`w-${w.card.id}`}
      title={<Stack direction="row" spacing={1.5} component="span" sx={{ alignItems: 'center' }}><CardArt card={w.card} size="sm" /><span id={`w-${w.card.id}`}><Link component={RouterLink} to={`/card/${w.card.id}`}>{name}</Link></span></Stack>}
      action={<Chip size="small" variant="outlined" color={v.tone === 'yes' ? 'success' : v.tone === 'maybe' ? 'warning' : 'default'} label={v.head} sx={{ mr: 1 }} />}>
      <Stack spacing={1.5}>
        <Typography>{verdictSentence(w)}</Typography>
        <Accordion variant="outlined" disableGutters>
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>See the numbers</AccordionSummary>
          <AccordionDetails><Stack spacing={1.5}>
        <Grid container spacing={1} component="dl" sx={{ m: 0 }}>
          {facts.map(([k, val]) => <Grid key={k} size={{ xs: 12, sm: 6 }}><Typography component="dt" variant="body2" color="text.secondary">{k}</Typography><Typography component="dd" sx={{ m: 0, fontWeight: 500 }}>{val}</Typography></Grid>)}
        </Grid>
        <Typography data-testid="worth-breakeven">
          {be.kind === 'covered' ? 'The free money alone pays for the yearly fee.'
            : be.kind === 'never' ? 'On the spending we looked at, this card doesn’t pay back more than a plain card, so spending more won’t cover the fee.'
            : <>To cover the fee you’d put about <strong>{d(be.usd)}</strong> a year on this card (you spend about {d(w.totalSpend)} a year in all).</>}
        </Typography>
            <Typography variant="h4" component="h3">How we figured this out</Typography>
            <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
              <li>We pretend all the spending on this page goes on this card: about {d(w.totalSpend)} a year. That gives about {d(w.rewards)} back.</li>
              <li>A plain card with no yearly fee that gives {baselinePct}% back on everything would give about {d(w.baseline)}. We take that away, so you only see what this card adds.</li>
              <li>Free money: {w.creditsUsed > 0 ? `you ticked off ${d(w.creditsUsed)} this year. ` : 'you haven’t ticked any off yet. '}We guess you’ll use about {creditPct}% of {d(w.creditsPossible / (creditPct / 100 || 1))} a year, which is {d(w.creditsPossible)}. We count the bigger of the two.</li>
              <li>{w.card.firstYearAnnualFeeWaived ? 'The first year’s fee is waived on this card, so we use the regular yearly fee of ' + d(w.fee) + ' for the long run.' : `Yearly fee: ${d(w.fee)}.`}</li>
              <li>Points are turned into dollars with the value we show on the card page. Bonus rates that only work in a bank’s travel website are not counted. Welcome bonuses are not counted.</li>
            </Box>
          </Stack></AccordionDetails>
        </Accordion>
      </Stack>
    </Section>
  );
}

export default function WorthItPage() {
  const { cards } = useData();
  const owned = useOwnedCards();
  const ctx = useValuationCtx();
  const today = useToday();
  const { wallet, actions } = useWallet();
  const { spend, isDefault } = useSpend();
  const simple = isDefault || Object.keys(wallet.spendProfile).every(k => SIMPLE.has(k));
  const spendRef = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState<Vals | null>(null);
  const vals: Vals = draft ?? (isDefault ? Object.fromEntries(SLIDERS.map(s => [s.id, s.def])) as Vals : fromProfile(spend));
  const profile = isDefault && !draft ? toProfile(vals) : spend;
  const set = (id: keyof Vals, v: number) => { const n = { ...vals, [id]: v }; setDraft(n); actions.setSpend(toProfile(n)); };
  const baselinePct = wallet.settings.baselinePct;
  const creditPct = wallet.settings.creditUsagePct;
  const rows = useMemo(() => owned.map(c => evaluateCard(c, { spend: profile, today, ctx, creditPct, baselinePct, wallet, allCards: cards })), [owned, profile, today, ctx, creditPct, baselinePct, wallet, cards]);
  const header = <PageHeader title="Is my card worth it?" what="See if each card gives you back more than its yearly fee." />;
  if (!owned.length) return <Page>{header}<NoCardsYet why="Add a card to see this. We’ll check if it’s worth its yearly fee." /></Page>;
  const monthly = Math.round(totalAnnualSpend(profile) / 12);
  return (
    <Page narrow>
      {header}
      <Typography>Based on about <strong>{usd(monthly)}</strong> a month of spending. <Link component="button" type="button" onClick={() => spendRef.current?.scrollIntoView({ block: 'start' })} sx={{ verticalAlign: 'baseline', font: 'inherit' }}>Change it</Link></Typography>
      {rows.map(w => <CardRow key={w.card.id} w={w} baselinePct={baselinePct} creditPct={creditPct} />)}
      <Box ref={spendRef} sx={{ scrollMarginTop: 72 }}><Section title="What do you spend?" description={isDefault && !draft ? 'We started with a typical amount each month. Slide to match yours.' : `About ${usd(monthly)} a month. Slide to change it.`}>
        <Stack spacing={1}>
          {simple ? SLIDERS.map(s => (
            <Box key={s.id}>
              <Stack direction="row" sx={{ justifyContent: 'space-between' }}><Typography id={`sl-${s.id}`}>{s.label}</Typography><Typography sx={{ fontWeight: 600 }}>{usd(vals[s.id])} a month</Typography></Stack>
              <Slider min={0} max={s.max} step={s.step} value={vals[s.id]} onChange={(_, v) => set(s.id, v as number)} aria-label={`${s.label}, dollars a month`} />
            </Box>
          )) : <Typography>We’re using the spending you entered in <Link component={RouterLink} to="/planner">Find my best card combo</Link>: about {usd(monthly)} a month.</Typography>}
          <Stack spacing={0.5}>
            <Typography id="bl-label">Compare with a plain card with no yearly fee that gives back</Typography>
            <ToggleButtonGroup exclusive aria-labelledby="bl-label" value={baselinePct} onChange={(_, v) => v && actions.setSettings({ baselinePct: v as 2 | 1.5 })} sx={{ alignSelf: 'flex-start' }}>
              <ToggleButton value={2}>2%</ToggleButton><ToggleButton value={1.5}>1.5%</ToggleButton>
            </ToggleButtonGroup>
          </Stack>
        </Stack>
      </Section></Box>
      {rows.every(r => r.fee === 0) && <EmptyState title="None of your cards has a yearly fee">That means there’s nothing to pay back. Keep them all.</EmptyState>}
      <Typography variant="body2" color="text.secondary">These are estimates from the numbers above, not advice. Check with your bank before you close a card.</Typography>
    </Page>
  );
}
