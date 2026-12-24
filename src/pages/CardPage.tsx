import { Link as RouterLink, useParams } from 'react-router-dom';
import Accordion from '@mui/material/Accordion';
import AccordionDetails from '@mui/material/AccordionDetails';
import AccordionSummary from '@mui/material/AccordionSummary';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import Grid from '@mui/material/Grid';
import Link from '@mui/material/Link';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import RemoveIcon from '@mui/icons-material/Remove';
import RefreshIcon from '@mui/icons-material/Autorenew';
import ShapesIcon from '@mui/icons-material/Category';
import { LinkButton, EmptyState, Page, PageHeader, Section, useToast } from '../components/common';
import { CardArt, PictureNote } from '../components/CardArt';
import { benefitIcon, categoryIcon } from '../components/icons';
import { useValuationCtx } from '../components/walletUi';
import { STALE_DAYS, cardContext } from '../config';
import { TellUs } from '../components/Feedback';
import { useData } from '../lib/data';
import { BRANDS } from '../lib/brands';
import { activeRotating, rateFor } from '../lib/earn';
import { diffDays, prettyDate } from '../lib/dates';
import { usd } from '../lib/format';
import { annualValue } from '../lib/periods';
import { howOften, money100, moneyTitle, per100, plainify, portalLine, shortName, tileFor, verdict } from '../lib/plain';
import type { CategoryId } from '../lib/schema';
import { useToday } from '../lib/useToday';
import { useWallet } from '../lib/useWallet';
import { UsageBar } from '../features/v5/shared';
import { usePageTitle } from '../lib/usePageTitle';

const CAP_WORDS = { annual: 'a year', monthly: 'a month', quarterly: 'every 3 months' } as const;

function NotFound() {
  usePageTitle('Card not found');
  return (
    <Page>
      <Typography variant="h1" component="h1" sx={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>We can’t find that card</Typography>
      <EmptyState title="We can’t find that card" action={<LinkButton to="/add">Find a card</LinkButton>}>The link may be old.</EmptyState>
    </Page>
  );
}

function Detail({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Accordion variant="outlined" disableGutters>
      <AccordionSummary expandIcon={<ExpandMoreIcon />}><Typography sx={{ fontWeight: 600 }}>{title}</Typography></AccordionSummary>
      <AccordionDetails>{children}</AccordionDetails>
    </Accordion>
  );
}

export default function CardPage() {
  const { id = '' } = useParams();
  const { cardById, currencyById, categoryById } = useData();
  const { has, actions } = useWallet();
  const ctx = useValuationCtx();
  const toast = useToast();
  const today = useToday();
  const card = cardById(id);
  if (!card) return <NotFound />;
  const owned = has(card.id);
  const name = shortName(card);
  const v = verdict(card);
  const label = (c: string) => tileFor(c)?.label ?? categoryById(c)?.label ?? c;
  const rot = activeRotating(card, today);
  // One row per kind of shopping, using the same ranking numbers as "Which card?" (portal-only rates as an extra line).
  const cats = [...new Set(card.earn.filter(e => !e.rotating).map(e => e.category))];
  const earnRows = cats.map(c => ({ c, r: rateFor(card, c as CategoryId, today, ctx) }))
    .filter(x => x.r.source !== 'base' || x.r.portal)
    .map(x => ({ c: x.c, r: { ...x.r, brand: undefined } })) // brand-only bonuses get their own rows below
    .sort((a, b) => b.r.centsPerDollar - a.r.centsPerDollar);
  const base = rateFor(card, 'other', today, { ...ctx });
  const brandRows = card.earn.filter(e => e.brand && !e.rotating).sort((a, b) => b.multiplier - a.multiplier);
  const baseCents = Math.round(card.baseEarn * base.cpp * 100) / 100;
  const freeTotal = Math.round(card.benefits.reduce((s, b) => s + annualValue(b), 0));
  const stale = diffDays(card.lastVerified, today) > STALE_DAYS;
  const cur = currencyById(card.currencyId);
  const toggle = () => {
    if (owned) { actions.removeCard(card.id); toast({ text: `Removed ${name}`, action: { label: 'Undo', onClick: () => actions.addCard(card.id) } }); }
    else { actions.addCard(card.id); toast({ text: `Added ${name}`, tone: 'success', action: { label: 'Undo', onClick: () => actions.removeCard(card.id) } }); }
  };
  const unit = card.rewardType === 'cashback' ? '¢ back' : card.rewardType;
  const earnItems = [
    ...brandRows.map(e => ({
      key: `brand-${e.brand}-${e.category}`, testid: `earn-brand-${e.brand}`, icon: categoryIcon(e.category), title: BRANDS[e.brand!].label, amt: money100(Math.round(e.multiplier * base.cpp * 100) / 100),
      small: [e.note ? plainify(e.note) : null, e.cap ? `On the first ${usd(e.cap.amountUsd)} ${CAP_WORDS[e.cap.period]}` : null].filter(Boolean).join(' · '),
    })),
    ...earnRows.map(({ c, r }) => ({
      key: c, testid: `earn-${c}`, icon: categoryIcon(c), title: c === 'other' ? 'Some stores' : label(c), amt: money100(per100(r)),
      small: [r.note && r.source !== 'base' ? plainify(r.note) : null, r.cap ? `On the first ${usd(r.cap.amountUsd)} ${CAP_WORDS[r.cap.period]}` : null, portalLine(r)].filter(Boolean).join(' · '),
    })),
    ...(rot ? [{ key: 'rot', testid: 'earn-rotating', icon: RefreshIcon, title: `Right now: ${plainify(rot.label ?? rot.categories.map(label).join(', '))}`, amt: money100(Math.round(rot.multiplier * base.cpp * 100) / 100), small: 'A bonus that changes every 3 months (turn it on first)' }] : []),
    { key: 'other', testid: 'earn-other', icon: ShapesIcon, title: 'Everything else', amt: money100(baseCents), small: '' },
  ];
  const network = card.network === 'amex' ? card.issuer : `${card.issuer}, ${card.network === 'mastercard' ? 'Mastercard' : card.network === 'visa' ? 'Visa' : card.network[0].toUpperCase() + card.network.slice(1)}`;
  return (
    <Page>
      <Card><CardContent>
        <Grid container spacing={3} sx={{ alignItems: 'center' }}>
          <Grid size={{ xs: 8, sm: 5, md: 4 }}><CardArt card={card} /></Grid>
          <Grid size={{ xs: 12, md: 8 }}>
            <Typography color="text.secondary">{network}</Typography>
            <PageHeader title={card.name} what={`Here is what ${owned ? 'your' : 'the'} ${name} gives you, in plain words.`} />
            <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', my: 1.5 }}>
              <Chip variant="outlined" label={`${card.annualFeeUsd ? `Yearly fee: ${usd(card.annualFeeUsd)}` : 'No yearly fee'}${card.firstYearAnnualFeeWaived ? ' (free the first year)' : ''}`} />
              {card.confidence === 'verified'
                ? <Chip variant="outlined" color={stale ? 'warning' : 'success'} label={`Checked ${prettyDate(card.lastVerified)}`} />
                : <Chip variant="outlined" color="warning" label="Not double-checked yet" />}
              {owned && <Chip color="primary" variant="outlined" label="In my cards" />}
            </Stack>
            <Button variant={owned ? 'outlined' : 'contained'} startIcon={owned ? <RemoveIcon /> : <AddIcon />} onClick={toggle}>{owned ? 'Remove from my cards' : 'Add to my cards'}</Button>
          </Grid>
        </Grid>
      </CardContent></Card>
      <PictureNote />
      {(card.confidence !== 'verified' || stale) && (
        <Typography color="text.secondary">{card.confidence === 'verified' ? 'That was a while ago — please check with your bank too.' : 'We haven’t double-checked this card yet — check with your bank.'}</Typography>
      )}

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, lg: 7 }}>
          <Stack spacing={2}>
            <Section title="Is this card worth it?">
              <Alert severity={v.tone === 'yes' ? 'success' : v.tone === 'maybe' ? 'warning' : 'info'}>
                <Typography sx={{ fontWeight: 600 }}>{v.headline}</Typography>
                {v.detail}{owned && card.annualFeeUsd > 0 && <> <Link component={RouterLink} to="/worth-it">Check it against your spending</Link></>}
              </Alert>
            </Section>
            <Section title="What it gives you" description="Dollars back for every $100 you spend.">
              <List disablePadding>
                {earnItems.map(e => {
                  const Icon = e.icon;
                  return (
                    <ListItem key={e.key} disableGutters divider data-testid={e.testid} secondaryAction={<Typography component="strong" sx={{ fontWeight: 700 }}>{e.amt}<Box component="span" sx={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)' }}> back for every $100</Box></Typography>}>
                      <ListItemIcon sx={{ minWidth: 40 }}><Icon /></ListItemIcon>
                      <ListItemText primary={e.title} secondary={e.small || undefined} sx={{ pr: 8 }} />
                    </ListItem>
                  );
                })}
              </List>
            </Section>
          </Stack>
        </Grid>
        <Grid size={{ xs: 12, lg: 5 }}>
          <Stack spacing={2}>
            <Section title="Free money" description={freeTotal > 0 ? <span data-testid="card-free-year">Up to {usd(freeTotal)} a year</span> : undefined}>
              {card.benefits.length === 0
                ? <Typography color="text.secondary">This card doesn’t give extra free money for things like Uber or travel. That’s OK — it still pays you back every time you shop.</Typography>
                : <List disablePadding>
                    {card.benefits.map(b => {
                      const Icon = benefitIcon(b.name);
                      return (
                        <ListItem key={b.id} disableGutters divider>
                          <ListItemIcon sx={{ minWidth: 40 }}><Icon /></ListItemIcon>
                          <ListItemText primary={moneyTitle(b)} secondary={`${howOften(b.period, b.resetBasis)}${b.enrollmentRequired ? ', turn it on once first' : ''}${b.expiresOn ? `, ends ${prettyDate(b.expiresOn)}` : ''}`} />
                        </ListItem>
                      );
                    })}
                  </List>}
              {owned && card.benefits.length > 0 && <Stack spacing={1} sx={{ mt: 1.5 }}><UsageBar cardId={card.id} /><Link component={RouterLink} to="/free-money">Tick off what you’ve used</Link></Stack>}
            </Section>
            {card.signupBonus && (
              <Section title="Welcome bonus">
                <Typography variant="h2" component="p">{card.signupBonus.unit === 'usd' ? usd(card.signupBonus.amount) : `${card.signupBonus.amount.toLocaleString('en-US')} ${card.signupBonus.unit}`}</Typography>
                <Typography color="text.secondary">{`After you spend ${usd(card.signupBonus.spendUsd)} in ${card.signupBonus.months} months${card.signupBonus.estValueUsd ? ` (worth about ${usd(card.signupBonus.estValueUsd)})` : ''}. Offers change.`}</Typography>
              </Section>
            )}
          </Stack>
        </Grid>
      </Grid>

      <Box component="section" aria-labelledby="details-h">
        <Typography variant="h2" component="h2" id="details-h" sx={{ mb: 1 }}>All the details</Typography>
        <Detail title="How much it pays back, exactly">
          <TableContainer><Table size="small" aria-label="How much this card pays back">
            <TableHead><TableRow><TableCell>Where you shop</TableCell><TableCell>For each $1</TableCell><TableCell>Small print</TableCell></TableRow></TableHead>
            <TableBody>
              {[...card.earn.map(e => ({
                where: e.brand ? BRANDS[e.brand].label : categoryById(e.category)?.label ?? e.category,
                each: `${e.multiplier} ${unit}${e.cap ? `, on the first ${usd(e.cap.amountUsd)} ${CAP_WORDS[e.cap.period]}` : ''}`,
                print: plainify([e.rotating ? 'Bonus stores that change every 3 months' : '', e.note].filter(Boolean).join(' · ')),
              })), { where: 'Everything else', each: `${card.baseEarn} ${unit}`, print: '' }].map((r, i) => <TableRow key={i}><TableCell>{r.where}</TableCell><TableCell>{r.each}</TableCell><TableCell>{r.print}</TableCell></TableRow>)}
            </TableBody>
          </Table></TableContainer>
        </Detail>
        <Detail title="Free money, in detail">
          {card.benefits.length ? (
            <Box component="ul" sx={{ m: 0, pl: 2.5 }}>{card.benefits.map(b => <li key={b.id}><strong>{moneyTitle(b)}.</strong> {plainify(b.description)}{b.enrollmentRequired ? ' You need to turn it on once first.' : ''}</li>)}</Box>
          ) : <Typography>None.</Typography>}
        </Detail>
        <Detail title="Card facts">
          <Box component="dl" sx={{ m: 0, '& dt': { color: 'text.secondary' }, '& dd': { m: 0, mb: 1.5, fontWeight: 500 } }}>
            {[
              ['Points', card.rewardType === 'cashback' ? 'Cash back' : `${card.currency} — we count each as about ${cur?.cppDefault ?? card.pointValueCents}¢`],
              ['Bank', `${card.issuer} (${card.network.toUpperCase()})`],
              ['Fee for buying abroad', card.foreignTxFeePct ? `${card.foreignTxFeePct}%` : 'None'],
              ...(card.applicationRules.length > 0 ? [['Before you apply', card.applicationRules.map(plainify).join(' ')]] : []),
              ...(card.status === 'closed-to-new' ? [['Can I get it?', 'The bank no longer gives this card to new people.']] : []),
              ['Last checked', prettyDate(card.lastVerified)],
            ].map(([k, val]) => <Box key={k}><dt>{k}</dt><dd>{val}</dd></Box>)}
          </Box>
        </Detail>
        <Detail title="Where we got this">
          <Box component="ul" sx={{ m: 0, pl: 2.5 }}>{card.sources.map(s => <li key={s.url}><Link href={s.url} rel="noopener noreferrer nofollow" target="_blank">{s.title ?? new URL(s.url).hostname}</Link></li>)}</Box>
        </Detail>
        <Box sx={{ mt: 1.5 }}><TellUs kind="data-error" context={cardContext(card)}>Report a mistake</TellUs></Box>
      </Box>
    </Page>
  );
}
