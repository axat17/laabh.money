import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link as RouterLink, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Accordion from '@mui/material/Accordion';
import AccordionDetails from '@mui/material/AccordionDetails';
import AccordionSummary from '@mui/material/AccordionSummary';
import Alert from '@mui/material/Alert';
import Autocomplete from '@mui/material/Autocomplete';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Grid from '@mui/material/Grid';
import InputAdornment from '@mui/material/InputAdornment';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import SearchIcon from '@mui/icons-material/Search';
import { BarList, EmptyState, Page, PageHeader, Section } from '../components/common';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useTheme } from '@mui/material/styles';
import { CardArt, PictureNote } from '../components/CardArt';
import { categoryIcon } from '../components/icons';
import { NoCardsYet, useOwnedCards, useValuationCtx } from '../components/walletUi';
import { useData } from '../lib/data';
import { bestUnowned, rankCards, type RateInfo } from '../lib/earn';
import { prettyDate } from '../lib/dates';
import { usd } from '../lib/format';
import { CATEGORY_TILES, money100, per100, plainCaveats, plainReason, portalLine, rankForStore, shortName, tileFor, whyText } from '../lib/plain';
import type { CategoryId, Merchant } from '../lib/schema';
import { norm, searchMerchants } from '../lib/search';
import { usePageTitle } from '../lib/usePageTitle';
import { useToday } from '../lib/useToday';
import { moneyExact, parseMoney, rankPurchase } from '../lib/v5/purchase';

function Answer({ rows: baseRows, words, hint, store, amount = 0, children }: { rows: RateInfo[]; words: string; hint?: string; store?: Merchant; amount?: number; children?: ReactNode }) {
  const { cards } = useData();
  const ctx = useValuationCtx();
  const today = useToday();
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const wide = window.matchMedia?.('(min-width: 1200px)').matches;
    if (!wide && window.scrollY > 0) window.scrollTo({ top: 0, behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    ref.current?.focus({ preventScroll: true });
  }, [words]);
  // With an amount, cards are ranked by dollars on that purchase (points turned into dollars; portal-only rates stay out).
  const ranked = useMemo(() => amount > 0 ? rankPurchase(baseRows, amount) : null, [baseRows, amount]);
  const rows = ranked ? ranked.map(r => r.rate) : baseRows;
  const cash = (r: RateInfo) => ranked?.find(x => x.rate === r)?.valueUsd ?? 0;
  const best = rows[0];
  usePageTitle(`Which card for ${words}?`);
  const caveats = plainCaveats(best, { categoryHint: hint, store, today });
  const teaser = store ? null : bestUnowned(cards, rows.map(r => r.card.id), best.category, today, ctx, best);
  const portal = portalLine(best);
  return (
    <Box component="section" ref={ref} tabIndex={-1} aria-labelledby="ans-h" sx={{ outline: 'none' }}>
      <Stack spacing={2}>
        {/* The one bold element on the page: the answer, as a solid brand-blue card. */}
        <Card role="region" aria-labelledby="ans-h" sx={{ bgcolor: 'primary.main', color: 'primary.contrastText', borderColor: 'primary.main' }}>
          <CardContent>
            <Typography sx={{ fontWeight: 600 }}>For {words}</Typography>
            <Grid container spacing={2} sx={{ mt: 0.5, alignItems: 'center' }}>
              <Grid size={{ xs: 5, md: 4 }}><CardArt card={best.card} /></Grid>
              <Grid size={{ xs: 7, md: 8 }}>
                <Typography variant="h1" component="h2" id="ans-h" sx={{ fontSize: { xs: '1.5rem', md: '2rem' } }}>Use your {shortName(best.card)}</Typography>
                <Typography data-testid="answer-per100" sx={{ mt: 0.5 }}><Box component="span" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{money100(per100(best))}</Box> estimated back for every $100</Typography>
                {portal && <Typography variant="body2">{portal}</Typography>}
                {ranked && <Typography data-testid="answer-purchase">On {moneyExact(amount).replace(/\.00$/, '')}: about <strong>{moneyExact(ranked[0].valueUsd)}</strong> back.</Typography>}
              </Grid>
            </Grid>
            <Typography sx={{ mt: 2 }}>{plainReason(best, words)}</Typography>
            <Typography variant="body2" data-testid="answer-basis" sx={{ mt: 1 }}>Estimate at the card’s usual rate. Card facts checked <time dateTime={best.card.lastVerified}>{prettyDate(best.card.lastVerified, false)}</time>.</Typography>
          </CardContent>
        </Card>
        {children}
        {caveats.length > 0 && <Alert severity="info"><Typography sx={{ fontWeight: 600 }}>Good to know</Typography><Box component="ul" sx={{ m: 0, pl: 2.5 }}>{caveats.map(c => <li key={c}>{c}</li>)}</Box></Alert>}
        {rows.length > 1 && (
          <Section title={`All your cards for ${words}`} description={ranked ? `Dollars back on ${moneyExact(amount).replace(/\.00$/, '')}.` : 'Dollars back for every $100 you spend.'}>
            <BarList label={`Your cards for ${words}`} format={ranked ? moneyExact : money100} rows={rows.map((r, i) => ({
              id: r.card.id, value: ranked ? cash(r) : per100(r), highlight: i === 0, lead: <CardArt card={r.card} size="sm" />,
              label: <Link component={RouterLink} to={`/card/${r.card.id}`}>{shortName(r.card)}</Link>,
              note: [ranked?.find(x => x.rate === r)?.capApplied ? 'Part of this is over the spending limit, so it earns less.' : null, portalLine(r)].filter(Boolean).join(' ') || undefined,
            }))} />
          </Section>
        )}
        <PictureNote />
        <Accordion variant="outlined" disableGutters>
          <AccordionSummary expandIcon={<ExpandMoreIcon />}><Typography sx={{ fontWeight: 600 }}>Why this card?</Typography></AccordionSummary>
          <AccordionDetails>
            <Box component="ul" sx={{ m: 0, pl: 2.5, '& li': { mb: 0.75 } }}>
              <li><strong>How we worked it out:</strong> {whyText(best)} This is the usual rate, before any spending limit.</li>
              <li><strong>Limits:</strong> {best.cap ? `Only the first ${usd(best.cap.amountUsd)} a ${best.cap.period === 'monthly' ? 'month' : best.cap.period === 'quarterly' ? 'quarter' : 'year'} earns this rate.` : 'We found no spending limit on this rate.'}</li>
              <li><strong>Exclusions and conditions:</strong> {caveats.length ? caveats.join(' ') : 'None listed in our data. Stores can still be coded differently by the card network, so check your bank’s terms.'}</li>
              <li><strong>Compared against:</strong> {rows.length > 1 ? `the other ${rows.length - 1} ${rows.length === 2 ? 'card' : 'cards'} you have, using the same method.` : 'the only card you have. Add more cards to compare.'}</li>
            </Box>
          </AccordionDetails>
        </Accordion>
        {teaser && <Typography color="text.secondary">A card you don’t have, the {shortName(teaser.card)}, would give about {usd(per100(teaser), per100(teaser) % 1 ? 2 : 0)} for every $100{teaser.card.annualFeeUsd ? ` (it has a ${usd(teaser.card.annualFeeUsd)} yearly fee)` : ''}. See <Link component={RouterLink} to="/add-next">which card to get next</Link>.</Typography>}
      </Stack>
    </Box>
  );
}

/** "Search for a store": a search box with a pick-list over every store we know (3,000+; the list shows the best 50). */
export function StoreSearch({ onPick, label = 'Search for a store', id = 'store-search', initial = '' }: { onPick: (m: Merchant) => void; label?: string; id?: string; initial?: string }) {
  const { merchants, categoryById } = useData();
  const [text, setText] = useState(initial);
  const [open, setOpen] = useState(false);
  const q = useDeferredValue(text);
  const found = useMemo(() => (q.trim() ? searchMerchants(merchants, q).slice(0, 50) : []), [merchants, q]);
  return (
    <Autocomplete<Merchant> id={id} options={found} value={null} inputValue={text} autoHighlight filterOptions={x => x} open={open && text.trim().length > 0} onOpen={() => setOpen(true)} onClose={() => setOpen(false)}
      getOptionLabel={m => m.name} isOptionEqualToValue={(a, b) => a.name === b.name}
      onInputChange={(_, v, reason) => { if (reason !== 'reset') setText(v); }} onChange={(_, m) => { setText(''); if (m) onPick(m); }}
      noOptionsText="We don’t know that store yet. Pick the closest picture instead."
      renderOption={(props, m) => {
        const { key, ...rest } = props as typeof props & { key: string };
        const Icon = categoryIcon(m.category);
        return <Box component="li" key={key} {...rest} sx={{ gap: 1.5 }}><Icon color="action" /><Box sx={{ minWidth: 0 }}><Typography noWrap sx={{ fontWeight: 600 }}>{m.name}</Typography><Typography variant="body2" color="text.secondary" noWrap>{tileFor(m.category)?.label ?? categoryById(m.category)?.label}</Typography></Box></Box>;
      }}
      renderInput={params => (
        <TextField {...params} label={label} placeholder="Costco, Uber, Amazon…" slotProps={{ ...params.slotProps, input: { ...params.slotProps.input, startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> } }} />
      )} />
  );
}

export default function WhichCardPage() {
  const { category, store: storeParam } = useParams();
  const { merchants, categoryById } = useData();
  const owned = useOwnedCards();
  const ctx = useValuationCtx();
  const today = useToday();
  const nav = useNavigate();
  const [amountText, setAmountText] = useState('');
  // "Find my best card" on Home sends what was typed as ?q=…: a known store opens its answer, otherwise it fills the store box.
  const q = useSearchParams()[0].get('q')?.trim() ?? '';
  const typed = useMemo(() => (q && !category && !storeParam ? searchMerchants(merchants, q)[0] : undefined), [q, category, storeParam, merchants]);
  useEffect(() => { if (typed) nav(`/which-card/store/${encodeURIComponent(typed.name)}`, { replace: true }); }, [typed, nav]);
  const amount = parseMoney(amountText);
  const wide = useMediaQuery(useTheme().breakpoints.up('lg'));
  const store = storeParam ? merchants.find(m => norm(m.name) === norm(storeParam)) : undefined;
  const tile = category ? tileFor(category) : undefined;
  const rows = useMemo(() => {
    if (!owned.length) return [];
    if (store) return rankForStore(owned, store, today, ctx);
    if (tile) return rankCards(owned, tile.id as CategoryId, today, ctx);
    return [];
  }, [owned, store, tile, today, ctx]);
  const answered = rows.length > 0;
  const header = <PageHeader title="Which card?" what={answered && !wide ? undefined : 'Tap what you’re buying. We’ll tell you which of your cards gives the most back.'} docTitle={answered ? false : 'Which card?'} />;
  if (!owned.length) return <Page>{header}<NoCardsYet why="Add your cards first so we can pick the best one." /></Page>;
  const unknown = (category && !tile) || (storeParam && !store);
  const search = (
    <Box>
      <StoreSearch initial={q} onPick={m => nav(`/which-card/store/${encodeURIComponent(m.name)}`)} />
      {q && !typed && !category && !storeParam && <Typography color="text.secondary" role="status" variant="body2" sx={{ mt: 1 }}>We don’t know “{q}” yet. Tap a picture below instead.</Typography>}
    </Box>
  );
  const amountField = (
    <TextField id="wc-amount" label="How much are you spending? (optional)" placeholder="Like 250" value={amountText} autoComplete="off"
      onChange={e => setAmountText(e.target.value.replace(/[^0-9.,]/g, ''))} slotProps={{ htmlInput: { inputMode: 'decimal' }, input: { startAdornment: <InputAdornment position="start">$</InputAdornment> } }} />
  );
  const tiles = (
    <Box component="nav" aria-label="What are you buying?">
      {answered && !wide && <Typography variant="h2" component="h2" sx={{ mb: 1 }}>Buying something else?</Typography>}
      <Grid container spacing={1} component="ul" role="list" sx={{ listStyle: 'none', m: 0, p: 0 }}>
        {CATEGORY_TILES.map(t => {
          const Icon = categoryIcon(t.id);
          const on = tile?.id === t.id;
          return (
            <Grid component="li" key={t.id} size={{ xs: 6, sm: 4, lg: 6 }}>
              <Button component={RouterLink} to={`/which-card/${t.id}`} aria-current={on ? 'page' : undefined} variant="outlined" color={on ? 'primary' : 'inherit'} startIcon={<Icon />}
                sx={{ width: '100%', height: '100%', minHeight: 56, justifyContent: 'flex-start', textAlign: 'left', lineHeight: 1.3, borderColor: on ? undefined : 'divider', bgcolor: on ? undefined : 'background.paper' }}>{t.label}</Button>
            </Grid>
          );
        })}
      </Grid>
    </Box>
  );
  const answer = answered && (store
    ? <Answer rows={rows} words={store.name} store={store} amount={amount}>{amountField}</Answer>
    : tile && <Answer rows={rows} words={tile.words} hint={categoryById(tile.id)?.hint} amount={amount}>{amountField}</Answer>);
  const notFound = unknown && <Alert severity="warning" role="status">{category ? 'We don’t know that one. Tap a picture instead.' : 'We don’t know that store yet. Tap a picture instead.'}</Alert>;
  // Phones: the answer sits right under the search box, and the other choices follow it. Wide screens: choices left, answer right.
  if (!wide) return <Page>{header}{search}{notFound}{answer}{tiles}</Page>;
  return (
    <Page>
      {header}
      <Grid container spacing={3}>
        <Grid size={5}><Stack spacing={2}>{search}{tiles}</Stack></Grid>
        <Grid size={7}>{notFound || answer || <EmptyState title="Pick what you’re buying">We’ll show the best card here, and how much each of your cards gives back. Tip: press {navigator.platform?.includes('Mac') ? '⌘' : 'Ctrl'} K anywhere to search.</EmptyState>}</Grid>
      </Grid>
    </Page>
  );
}
