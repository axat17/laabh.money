import { useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link as RouterLink, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Accordion, AccordionDetails, AccordionSummary, Alert, Box, Card, CardContent, Grid, List, ListButton, ListIcon, ListItem, ListText, SearchPick, Stack, Text, TextField, useWide } from '../ui';
import { BarList, EmptyState, Page, PageHeader, Section } from '../components/common';
import { CardLogo } from '../components/CardLogo';
import { AnyPlace } from '../components/AnyPlace';
import { StoreRow } from '../components/StoreRow';
import { categoryIcon } from '../components/icons';
import { NoCardsYet, useOwnedCards, useValuationCtx } from '../components/walletUi';
import { useData } from '../lib/data';
import { bestUnowned, rankCards, type RateInfo } from '../lib/earn';
import { prettyDate } from '../lib/dates';
import { usd } from '../lib/format';
import { CATEGORY_TILES, money100, per100, plainCaveats, plainReason, portalLine, rankForStore, shortName, tileFor, whyText } from '../lib/plain';
import type { CategoryId, Merchant } from '../lib/schema';
import { kindOf, placeLink, placeName, resolveKnown, resolvePlace } from '../lib/place';
import { exactPlace } from '../lib/places';
import { norm, searchMerchants } from '../lib/search';
import { usePageTitle } from '../lib/usePageTitle';
import { useToday } from '../lib/useToday';
import { moneyExact, parseMoney, rankPurchase } from '../lib/v5/purchase';

function Answer({ rows: baseRows, words, hint, kindNote, store, amount = 0, children }: { kindNote?: string; rows: RateInfo[]; words: string; hint?: string; store?: Merchant; amount?: number; children?: ReactNode }) {
  const { cards } = useData();
  const ctx = useValuationCtx();
  const today = useToday();
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    void ref.current?.closest('ion-content')?.scrollToTop?.(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 0 : 300);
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
    <Box component="section" ref={ref} tabIndex={-1} aria-labelledby="ans-h">
      <Stack spacing={2}>
        {/* The one bold element on the page: the answer, big and centered. */}
        <Card role="region" aria-labelledby="ans-h">
          <CardContent className="ion-text-center">
            <CardLogo card={best.card} size="lg" />
            <Text color="secondary" style={{ marginTop: 8 }}>For {words}</Text>
            <Text variant="h1" component="h2" id="ans-h">Use your {shortName(best.card)}</Text>
            <Text data-testid="answer-per100" style={{ marginTop: 8 }}><strong className="t-h2 c-success">{money100(per100(best))}</strong> estimated back for every $100</Text>
            {portal && <Text variant="body2">{portal}</Text>}
            {ranked && <Text data-testid="answer-purchase">On {moneyExact(amount).replace(/\.00$/, '')}: about <strong>{moneyExact(ranked[0].valueUsd)}</strong> back.</Text>}
            <Text style={{ marginTop: 12 }}>{plainReason(best, words)}</Text>
            {kindNote && <Text variant="body2" color="secondary" data-testid="answer-kind" style={{ marginTop: 8 }}>{kindNote}</Text>}
            <Text variant="caption" component="p" color="secondary" data-testid="answer-basis" style={{ marginTop: 8 }}>Estimate at the card’s usual rate. Card facts checked <time dateTime={best.card.lastVerified}>{prettyDate(best.card.lastVerified, false)}</time>.</Text>
          </CardContent>
        </Card>
        {children}
        {caveats.length > 0 && <Alert severity="info"><Text style={{ fontWeight: 600 }}>Good to know</Text><Box component="ul" style={{ margin: 0, paddingLeft: 20 }}>{caveats.map(c => <li key={c}>{c}</li>)}</Box></Alert>}
        {rows.length > 1 && (
          <Section title={`All your cards for ${words}`} description={ranked ? `Dollars back on ${moneyExact(amount).replace(/\.00$/, '')}.` : 'Dollars back for every $100 you spend.'}>
            <BarList label={`Your cards for ${words}`} format={ranked ? moneyExact : money100} rows={rows.map((r, i) => ({
              id: r.card.id, value: ranked ? cash(r) : per100(r), highlight: i === 0, lead: <CardLogo card={r.card} />,
              label: <RouterLink to={`/card/${r.card.id}`}>{shortName(r.card)}</RouterLink>,
              note: [ranked?.find(x => x.rate === r)?.capApplied ? 'Part of this is over the spending limit, so it earns less.' : null, portalLine(r)].filter(Boolean).join(' ') || undefined,
            }))} />
          </Section>
        )}
        <Accordion>
          <AccordionSummary><Text style={{ fontWeight: 600 }}>Why this card?</Text></AccordionSummary>
          <AccordionDetails>
            <Box component="ul" style={{ margin: 0, paddingLeft: 20 }}>
              <li><strong>How we worked it out:</strong> {whyText(best)} This is the usual rate, before any spending limit.</li>
              <li><strong>Limits:</strong> {best.cap ? `Only the first ${usd(best.cap.amountUsd)} a ${best.cap.period === 'monthly' ? 'month' : best.cap.period === 'quarterly' ? 'quarter' : 'year'} earns this rate.` : 'We found no spending limit on this rate.'}</li>
              <li><strong>Exclusions and conditions:</strong> {caveats.length ? caveats.join(' ') : 'None listed in our data. Stores can still be coded differently by the card network, so check your bank’s terms.'}</li>
              <li><strong>Compared against:</strong> {rows.length > 1 ? `the other ${rows.length - 1} ${rows.length === 2 ? 'card' : 'cards'} you have, using the same method.` : 'the only card you have. Add more cards to compare.'}</li>
            </Box>
          </AccordionDetails>
        </Accordion>
        {teaser && <Text color="secondary">A card you don’t have, the {shortName(teaser.card)}, would give about {usd(per100(teaser), per100(teaser) % 1 ? 2 : 0)} for every $100{teaser.card.annualFeeUsd ? ` (it has a ${usd(teaser.card.annualFeeUsd)} yearly fee)` : ''}. See <RouterLink to="/add-next">which card to get next</RouterLink>.</Text>}
      </Stack>
    </Box>
  );
}

/** "Search for a store": a search box with a pick-list over every store we know (3,000+; the list shows the best 50). */
export function StoreSearch({ onPick, label = 'Search for a store', id = 'store-search', initial = '', anyPlace }: { /** Also offer names we don't have. */ anyPlace?: boolean; onPick: (m: Merchant) => void; label?: string; id?: string; initial?: string }) {
  const { merchants } = useData();
  const [text, setText] = useState(initial);
  const q = useDeferredValue(text);
  const found = useMemo(() => (q.trim() ? searchMerchants(merchants, q).slice(0, 50) : []), [merchants, q]);
  return <SearchPick<Merchant> id={id} label={label} placeholder="Costco, Uber, Amazon…" value={text} onChange={setText} found={found} keyOf={m => m.name} listLabel="Matching stores"
    onPick={m => { setText(''); onPick(m); }} row={m => <StoreRow m={m} />} none={anyPlace ? undefined : 'We don’t know that store yet. Try another name.'} below={anyPlace && <AnyPlace typed={q} found={found} />} />;
}

export default function WhichCardPage() {
  const { category, store: storeParam } = useParams();
  const { merchants, categoryById } = useData();
  const owned = useOwnedCards();
  const ctx = useValuationCtx();
  const today = useToday();
  const nav = useNavigate();
  const [amountText, setAmountText] = useState('');
  // "Find my best card" on Home sends what was typed as ?q=…: it opens the answer when we can tell what the place is, otherwise it fills the store box and asks.
  const [params] = useSearchParams();
  const q = params.get('q')?.trim() ?? '';
  // Order: a store we know, then the big list of local places, then what the name itself says.
  useEffect(() => {
    if (!q || category || storeParam) return;
    let live = true;
    const matches = searchMerchants(merchants, q), known = resolveKnown(q, matches);
    const go = (to?: string) => { if (live && to) nav(to, { replace: true }); };
    if (known) go(known); else void exactPlace(q).then(p => go(p ? placeLink(p.name, p.kind) : resolvePlace(q, matches)));
    return () => { live = false; };
  }, [q, category, storeParam, merchants, nav]);
  // A place we don't have by name (?at=Ani Ramen): the answer is the one for its kind.
  const at = placeName(params.get('at') ?? ''), kind = at ? kindOf(category) : undefined;
  const amount = parseMoney(amountText);
  const wide = useWide();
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
      <StoreSearch key={q} anyPlace initial={q} onPick={m => nav(`/which-card/store/${encodeURIComponent(m.name)}`)} />
    </Box>
  );
  const amountField = (
    <TextField id="wc-amount" label="How much are you spending? (optional)" placeholder="Like 250" value={amountText} autoComplete="off"
      onChange={e => setAmountText(e.target.value.replace(/[^0-9.,]/g, ''))} inputMode={'decimal'} start="$" />
  );
  const tiles = (
    <Box component="nav" aria-label="What are you buying?">
      {answered && !wide && <Text variant="h2" component="h2" style={{ marginBottom: 8 }}>Buying something else?</Text>}
      <List inset aria-label="What are you buying?">
        {CATEGORY_TILES.map((t, i) => {
          const Icon = categoryIcon(t.id), on = tile?.id === t.id;
          return (
            <ListItem key={t.id} flush divider={i < CATEGORY_TILES.length - 1}>
              <ListButton to={`/which-card/${t.id}`} selected={on} aria-current={on ? 'page' : undefined}><ListIcon><Icon color="primary" /></ListIcon><ListText primary={t.label} /></ListButton>
            </ListItem>
          );
        })}
      </List>
    </Box>
  );
  const answer = answered && (store
    ? <Answer rows={rows} words={store.name} store={store} amount={amount}>{amountField}</Answer>
    : tile && <Answer rows={rows} words={kind ? at : tile.words} kindNote={kind && `We counted ${at} as ${kind.a}. Not right? Pick another kind from the list.`} hint={categoryById(tile.id)?.hint} amount={amount}>{amountField}</Answer>);
  const notFound = unknown && <Alert severity="warning" role="status">{category ? 'We don’t know that one. Pick one instead.' : 'We don’t know that store yet. Pick one instead.'}</Alert>;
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
