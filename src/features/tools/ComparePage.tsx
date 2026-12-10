import { useState } from 'react';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MuiCard from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import CheckIcon from '@mui/icons-material/Check';
import GiftIcon from '@mui/icons-material/CardGiftcard';
import GlobeIcon from '@mui/icons-material/Public';
import PartyIcon from '@mui/icons-material/Celebration';
import ReceiptIcon from '@mui/icons-material/ReceiptLong';
import type { SvgIconComponent } from '@mui/icons-material';
import { rateFor } from '../../lib/earn';
import { CATEGORY_TILES, money100, per100, shortName } from '../../lib/plain';
import { prettyDate } from '../../lib/dates';
import { annualValue } from '../../lib/periods';
import type { Card } from '../../lib/schema';
type Card_ = Card;
import { planSpend } from '../../lib/tools/planner';
import { bonusWords, spendOrDefault } from '../../lib/tools/words';
import { useToday } from '../../lib/useToday';
import { Details, Page, PageHeader, Section } from '../../components/common';
import { CardArt, PictureNote } from '../../components/CardArt';
import { categoryIcon } from '../../components/icons';
import { CardPicker, dollars, ToolResult, useToolCtx } from './shared';

const FALLBACK = ['amex-gold', 'chase-sapphire-preferred'];

type Cell = { text: React.ReactNode; note?: React.ReactNode };
interface CmpRow { key: string; icon: SvgIconComponent; label: React.ReactNode; a: Cell; b: Cell; win?: 0 | 1 | null }
/** A real table (row headers, sticky first column): groups are separate header rows so fees, credits, rates, caps and the welcome offer never blur together. */
function CmpTable({ caption, a, b, groups }: { caption: string; a: Card_; b: Card_; groups: { title?: string; rows: CmpRow[] }[] }) {
  return (
    <TableContainer tabIndex={0} role="region" aria-label={caption} sx={{ position: 'relative' }}>
      <Table size="small" aria-label={caption}>
        <TableHead>
          <TableRow>
            <TableCell component="th" scope="col"><Box component="span" sx={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>What</Box></TableCell>
            <TableCell component="th" scope="col">{shortName(a)}</TableCell>
            <TableCell component="th" scope="col">{shortName(b)}</TableCell>
          </TableRow>
        </TableHead>
        {groups.map((g, gi) => (
          <TableBody key={gi}>
            {g.title && <TableRow><TableCell component="th" scope="colgroup" colSpan={3} sx={{ bgcolor: 'action.hover', fontWeight: 600 }}>{g.title}</TableCell></TableRow>}
            {g.rows.map(r => (
              <TableRow key={r.key}>
                <TableCell component="th" scope="row" sx={{ position: 'sticky', left: 0, bgcolor: 'background.paper', fontWeight: 400 }}>
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}><r.icon fontSize="small" color="action" aria-hidden="true" /><span>{r.label}</span></Stack>
                </TableCell>
                {[r.a, r.b].map((v, i) => (
                  <TableCell key={i} sx={{ verticalAlign: 'top', ...(r.win === i ? { fontWeight: 600, color: 'success.main' } : {}) }}>
                    {v.text}{r.win === i && <><CheckIcon fontSize="inherit" aria-hidden="true" sx={{ ml: 0.5, verticalAlign: '-2px' }} /><Box component="span" sx={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)' }}> (better)</Box></>}
                    {v.note && <Typography variant="caption" color="text.secondary" component="div" sx={{ fontWeight: 400 }}>{v.note}</Typography>}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        ))}
      </Table>
    </TableContainer>
  );
}

const capNote = (c?: { amountUsd: number; period: 'monthly' | 'quarterly' | 'annual' }) => c ? `Up to ${dollars(c.amountUsd)} ${c.period === 'monthly' ? 'a month' : c.period === 'quarterly' ? 'every 3 months' : 'a year'}` : undefined;

export default function ComparePage() {
  const { cards, wallet, ctx, owned, pct } = useToolCtx();
  const today = useToday();
  const [sp, setSp] = useSearchParams();
  const [picking, setPicking] = useState<0 | 1 | null>(null);
  const fromUrl = (sp.get('cards') ?? '').split(',').filter(id => cards.some(c => c.id === id));
  const defaults = owned.length >= 2 ? owned.slice(0, 2).map(c => c.id) : [...owned.map(c => c.id), ...FALLBACK.filter(f => !owned.some(o => o.id === f))].slice(0, 2);
  const ids = [fromUrl[0] ?? defaults[0], fromUrl[1] ?? defaults.find(d => d !== (fromUrl[0] ?? defaults[0])) ?? defaults[1]];
  const sel = ids.map(id => cards.find(c => c.id === id)).filter((c): c is Card => !!c);
  const pick = (slot: 0 | 1, c: Card) => { const n = [...ids]; n[slot] = c.id; setSp({ cards: n.join(',') }, { replace: true }); setPicking(null); };
  const { spend, isDefault } = spendOrDefault(wallet.spendProfile);
  const header = <PageHeader title="Compare two cards" what="Pick two cards. We’ll show them side by side, in dollars." />;
  if (sel.length < 2) return <Page>{header}<Section><CardPicker label="Pick a card" onPick={c => pick(sel.length ? 1 : 0, c)} /></Section></Page>;
  const [a, b] = sel;
  const yearly = (c: Card) => planSpend([c], spend, today, ctx, pct).net;
  const ya = yearly(a), yb = yearly(b);
  const free = (c: Card) => Math.round(c.benefits.reduce((s, x) => s + annualValue(x), 0));
  const winner = (x: number, y: number, more = true) => (x === y ? null : (x > y) === more ? 0 : 1);
    const rateRows: CmpRow[] = CATEGORY_TILES.map(t => {
    const x = rateFor(a, t.id, today, ctx), y = rateFor(b, t.id, today, ctx);
    const ra = per100(x), rb = per100(y);
    return { key: t.id, icon: categoryIcon(t.id), label: t.label, a: { text: money100(ra), note: capNote(x.cap) }, b: { text: money100(rb), note: capNote(y.cap) }, win: winner(ra, rb) };
  });
  const bonus = (c: Card) => (c.signupBonus ? bonusWords(c.signupBonus) : 'None listed');
  return (
    <Page>
      {header}
      <Stack spacing={2}>
        <ToolResult aria-labelledby="cmp-sum">
          <Typography variant="h3" component="h2" id="cmp-sum" color="primary.dark">Verdict for your spending</Typography>
          <Typography variant="h2" component="p" sx={{ my: 0.75 }}>
            {ya === yb ? 'They come out about the same for you.' : <>The {shortName(ya > yb ? a : b)} comes out about <Box component="span" sx={{ color: 'success.main' }}>{dollars(Math.abs(ya - yb))}</Box> a year ahead.</>}
          </Typography>
          <Typography data-testid="cmp-assumptions" color="text.secondary" variant="body2">
            Assumptions: you use only that card for {isDefault ? 'typical family spending' : 'your spending profile'}. Yearly value = rewards earned (points at a careful dollar value) + {pct}% of its free money − its yearly fee. {shortName(a)} about {dollars(ya)}, {shortName(b)} about {dollars(yb)} a year. <Link component={RouterLink} to="/planner">Change what you spend</Link>
          </Typography>
        </ToolResult>

        <Stack direction="row" spacing={1.5}>
          {sel.map((c, i) => (
            <MuiCard key={c.id} className="cmp-card" sx={{ flex: 1, minWidth: 0 }}>
              <CardContent>
                <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
                  <Box sx={{ width: '100%', maxWidth: 160 }}><CardArt card={c} size="fluid" /></Box>
                  <Typography sx={{ fontWeight: 600 }}>{shortName(c)}</Typography>
                  <Typography variant="caption" color="text.secondary">Data last verified {prettyDate(c.lastVerified, false)}</Typography>
                  <Button size="small" variant="outlined" aria-expanded={picking === i} onClick={() => setPicking(picking === i ? null : (i as 0 | 1))}>Change card {i + 1}</Button>
                </Stack>
              </CardContent>
            </MuiCard>
          ))}
        </Stack>
        <PictureNote />
        {picking !== null && <Section><CardPicker label={`Pick card ${picking + 1}`} onPick={c => pick(picking, c)} exclude={ids} /></Section>}

        <Section title="Fees, free money and welcome offer" description="Yearly fee and free money are separate from reward rates. Free money only counts if you use it.">
          <CmpTable caption="Fees, free money and welcome offer" a={a} b={b} groups={[
            { title: 'Yearly fee', rows: [{ key: 'fee', icon: ReceiptIcon, label: 'Yearly fee', a: { text: dollars(a.annualFeeUsd) }, b: { text: dollars(b.annualFeeUsd) }, win: winner(a.annualFeeUsd, b.annualFeeUsd, false) }] },
            { title: 'Free money you can use', rows: [{ key: 'free', icon: GiftIcon, label: 'Free money each year', a: { text: dollars(free(a)), note: 'If you use all of it' }, b: { text: dollars(free(b)), note: 'If you use all of it' }, win: winner(free(a), free(b)) }] },
            { title: 'Welcome offer', rows: [{ key: 'bonus', icon: PartyIcon, label: 'Welcome bonus', a: { text: bonus(a) }, b: { text: bonus(b) } }] },
            { title: 'Other', rows: [{ key: 'fx', icon: GlobeIcon, label: 'Extra fee in other countries', a: { text: a.foreignTxFeePct ? `${a.foreignTxFeePct}%` : 'None' }, b: { text: b.foreignTxFeePct ? `${b.foreignTxFeePct}%` : 'None' }, win: winner(a.foreignTxFeePct, b.foreignTxFeePct, false) }] },
          ]} />
        </Section>

        <Section title="Money back for every $100 you spend" description="Reward rates at each card’s usual rate. Spending limits (caps) are shown under the rate.">
          <CmpTable caption="Reward rates per $100 by kind of shopping" a={a} b={b} groups={[{ rows: rateRows }]} />
        </Section>

        <Details title="See the details">
          <Stack spacing={1}>
            <Typography>The green numbers with a tick are the better one in each row.</Typography>
            <Typography>Free money only counts if you use it. Points are counted at a careful dollar value.</Typography>
            <Typography>See each card’s page for all the details: <Link component={RouterLink} to={`/card/${a.id}`}>{shortName(a)}</Link>, <Link component={RouterLink} to={`/card/${b.id}`}>{shortName(b)}</Link>.</Typography>
          </Stack>
        </Details>
      </Stack>
    </Page>
  );
}
