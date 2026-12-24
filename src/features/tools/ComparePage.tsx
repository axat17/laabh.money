import { useState } from 'react';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { Box, Button, Card, CardContent, Stack, Table, Text } from '../../ui';
import { CheckIcon, GiftIcon, GlobeIcon, PartyIcon, ReceiptIcon, type Icon } from '../../ui/icons';
import { rateFor } from '../../lib/earn';
import { CATEGORY_TILES, money100, per100, shortName } from '../../lib/plain';
import { prettyDate } from '../../lib/dates';
import { annualValue } from '../../lib/periods';
import type { Card as CardT } from '../../lib/schema';
import { planSpend } from '../../lib/tools/planner';
import { bonusWords, spendOrDefault } from '../../lib/tools/words';
import { useToday } from '../../lib/useToday';
import { Details, Page, PageHeader, Section } from '../../components/common';
import { CardLogo } from '../../components/CardLogo';
import { categoryIcon } from '../../components/icons';
import { CardPicker, dollars, ToolResult, useToolCtx } from './shared';

const FALLBACK = ['amex-gold', 'chase-sapphire-preferred'];

type Cell = { text: React.ReactNode; note?: React.ReactNode };
interface CmpRow { key: string; icon: Icon; label: React.ReactNode; a: Cell; b: Cell; win?: 0 | 1 | null }
/** A real table (row headers, sticky first column): groups are separate header rows so fees, credits, rates, caps and the welcome offer never blur together. */
function CmpTable({ caption, a, b, groups }: { caption: string; a: CardT; b: CardT; groups: { title?: string; rows: CmpRow[] }[] }) {
  return (
      <Table wrap={caption} aria-label={caption}>
        <thead>
          <tr>
            <th scope="col"><Box component="span" className="sr-only">What</Box></th>
            <th scope="col">{shortName(a)}</th>
            <th scope="col">{shortName(b)}</th>
          </tr>
        </thead>
        {groups.map((g, gi) => (
          <tbody key={gi}>
            {g.title && <tr><th scope="colgroup" colSpan={3} style={{ fontWeight: 600 }}>{g.title}</th></tr>}
            {g.rows.map(r => (
              <tr key={r.key}>
                <th scope="row" style={{ fontWeight: 400 }}>
                  <Stack direction="row" spacing={1} style={{ alignItems: 'center' }}><r.icon color="secondary" size={20} /><span>{r.label}</span></Stack>
                </th>
                {[r.a, r.b].map((v, i) => (
                  <td key={i}>
                    {v.text}{r.win === i && <><CheckIcon style={{ marginLeft: 4 }} /><Box component="span" className="sr-only"> (better)</Box></>}
                    {v.note && <Text variant="caption" color="secondary" component="div" style={{ fontWeight: 400 }}>{v.note}</Text>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        ))}
      </Table>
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
  const sel = ids.map(id => cards.find(c => c.id === id)).filter((c): c is CardT => !!c);
  const pick = (slot: 0 | 1, c: CardT) => { const n = [...ids]; n[slot] = c.id; setSp({ cards: n.join(',') }, { replace: true }); setPicking(null); };
  const { spend, isDefault } = spendOrDefault(wallet.spendProfile);
  const header = <PageHeader title="Compare two cards" what="Pick two cards. We’ll show them side by side, in dollars." />;
  if (sel.length < 2) return <Page>{header}<Section><CardPicker label="Pick a card" onPick={c => pick(sel.length ? 1 : 0, c)} /></Section></Page>;
  const [a, b] = sel;
  const yearly = (c: CardT) => planSpend([c], spend, today, ctx, pct).net;
  const ya = yearly(a), yb = yearly(b);
  const free = (c: CardT) => Math.round(c.benefits.reduce((s, x) => s + annualValue(x), 0));
  const winner = (x: number, y: number, more = true) => (x === y ? null : (x > y) === more ? 0 : 1);
    const rateRows: CmpRow[] = CATEGORY_TILES.map(t => {
    const x = rateFor(a, t.id, today, ctx), y = rateFor(b, t.id, today, ctx);
    const ra = per100(x), rb = per100(y);
    return { key: t.id, icon: categoryIcon(t.id), label: t.label, a: { text: money100(ra), note: capNote(x.cap) }, b: { text: money100(rb), note: capNote(y.cap) }, win: winner(ra, rb) };
  });
  const bonus = (c: CardT) => (c.signupBonus ? bonusWords(c.signupBonus) : 'None listed');
  return (
    <Page>
      {header}
      <Stack spacing={2}>
        <ToolResult aria-labelledby="cmp-sum">
          <Text variant="h3" component="h2" id="cmp-sum" color="primary">Verdict for your spending</Text>
          <Text variant="h2" component="p" style={{ marginBlock: 6 }}>
            {ya === yb ? 'They come out about the same for you.' : <>The {shortName(ya > yb ? a : b)} comes out about <Box component="span" style={{ color: 'var(--app-green)' }}>{dollars(Math.abs(ya - yb))}</Box> a year ahead.</>}
          </Text>
          <Text data-testid="cmp-assumptions" color="secondary" variant="body2">
            Assumptions: you use only that card for {isDefault ? 'typical family spending' : 'your spending profile'}. Yearly value = rewards earned (points at a careful dollar value) + {pct}% of its free money − its yearly fee. {shortName(a)} about {dollars(ya)}, {shortName(b)} about {dollars(yb)} a year. <RouterLink to="/planner">Change what you spend</RouterLink>
          </Text>
        </ToolResult>

        <Stack direction="row" spacing={1.5}>
          {sel.map((c, i) => (
            <Card key={c.id} className="cmp-card" style={{ flex: 1, minWidth: 0 }}>
              <CardContent>
                <Stack spacing={1} style={{ alignItems: 'flex-start' }}>
                  <CardLogo card={c} size="lg" />
                  <Text style={{ fontWeight: 600 }}>{shortName(c)}</Text>
                  <Text variant="caption" color="secondary">Data last verified {prettyDate(c.lastVerified, false)}</Text>
                  <Button size="small" variant="outlined" aria-expanded={picking === i} onClick={() => setPicking(picking === i ? null : (i as 0 | 1))}>Change card {i + 1}</Button>
                </Stack>
              </CardContent>
            </Card>
          ))}
        </Stack>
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
            <Text>The green numbers with a tick are the better one in each row.</Text>
            <Text>Free money only counts if you use it. Points are counted at a careful dollar value.</Text>
            <Text>See each card’s page for all the details: <RouterLink to={`/card/${a.id}`}>{shortName(a)}</RouterLink>, <RouterLink to={`/card/${b.id}`}>{shortName(b)}</RouterLink>.</Text>
          </Stack>
        </Details>
      </Stack>
    </Page>
  );
}
