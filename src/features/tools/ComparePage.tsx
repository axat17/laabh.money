import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button, Collapse, Flex, Typography } from '../../components/kit';
import { Check, Gift, Globe, PartyPopper, Receipt } from 'lucide-react';
import { rateFor } from '../../lib/earn';
import { CATEGORY_TILES, money100, per100, shortName } from '../../lib/plain';
import { prettyDate } from '../../lib/dates';
import { annualValue } from '../../lib/periods';
import type { Card } from '../../lib/schema';
import { planSpend } from '../../lib/tools/planner';
import { bonusWords, spendOrDefault } from '../../lib/tools/words';
import { useToday } from '../../lib/useToday';
import { Page } from '../../components/common';
import { Block, PageHeader, TileIcon } from '../../components/blocks';
import { CardArt, PictureNote } from '../../components/CardArt';
import { categoryIcon } from '../../components/icons';
import { CardPicker, dollars, ToolResult, useToolCtx } from './shared';

const FALLBACK = ['amex-gold', 'chase-sapphire-preferred'];

type Cell = { text: React.ReactNode; note?: React.ReactNode };
interface CmpRow { key: string; icon: React.ReactNode; label: React.ReactNode; a: Cell; b: Cell; win?: 0 | 1 | null }
/** A real table (row headers, sticky first column on small screens): groups are separate header rows so fees, credits, rates, caps and the welcome offer never blur together. */
function CmpTable({ caption, a, b, groups, className }: { caption: string; a: Card; b: Card; groups: { title?: string; rows: CmpRow[] }[]; className?: string }) {
  return (
    <div className="tablewrap" tabIndex={0} role="region" aria-label={caption}>
      <table className={className} style={{ minWidth: 340 }}>
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th scope="col" className="sr-only">What</th>
            <th scope="col" className="!border-x-0 text-sm font-medium text-muted-foreground">{shortName(a)}</th>
            <th scope="col" className="!border-x-0 text-sm font-medium text-muted-foreground">{shortName(b)}</th>
          </tr>
        </thead>
        {groups.map((g, gi) => (
          <tbody key={gi}>
            {g.title && <tr><th scope="colgroup" colSpan={3} className="!border-x-0 bg-muted text-xs font-semibold tracking-wide text-muted-foreground uppercase">{g.title}</th></tr>}
            {g.rows.map(r => (
              <tr key={r.key}>
                <th scope="row" className="!border-x-0 sticky start-0 bg-card text-start font-normal"><Flex align="center" gap={8}>{r.icon}<span>{r.label}</span></Flex></th>
                {[r.a, r.b].map((v, i) => (
                  <td key={i} className={'!border-x-0 align-top ' + (r.win === i ? 'font-semibold text-success' : '')}>
                    {v.text}{r.win === i && <><Check size={14} strokeWidth={3} aria-hidden="true" className="ms-1 inline align-[-2px]" /><span className="sr-only"> (better)</span></>}
                    {v.note && <div className="text-xs font-normal text-muted-foreground">{v.note}</div>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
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
  if (sel.length < 2) return <Page>{header}<Block><CardPicker label="Pick a card" onPick={c => pick(sel.length ? 1 : 0, c)} /></Block></Page>;
  const [a, b] = sel;
  const yearly = (c: Card) => planSpend([c], spend, today, ctx, pct).net;
  const ya = yearly(a), yb = yearly(b);
  const free = (c: Card) => Math.round(c.benefits.reduce((s, x) => s + annualValue(x), 0));
  const winner = (x: number, y: number, more = true) => (x === y ? null : (x > y) === more ? 0 : 1);
  const spark = 'var(--brand-text)';
  const rateRows: CmpRow[] = CATEGORY_TILES.map(t => {
    const x = rateFor(a, t.id, today, ctx), y = rateFor(b, t.id, today, ctx);
    const ra = per100(x), rb = per100(y);
    return { key: t.id, icon: <TileIcon icon={categoryIcon(t.id)} size={28} />, label: t.label, a: { text: money100(ra), note: capNote(x.cap) }, b: { text: money100(rb), note: capNote(y.cap) }, win: winner(ra, rb) };
  });
  const bonus = (c: Card) => (c.signupBonus ? bonusWords(c.signupBonus) : 'None listed');
  return (
    <Page>
      {header}
      <Flex vertical gap={16}>
        <ToolResult aria-labelledby="cmp-sum">
          <Typography.Title level={2} id="cmp-sum" className="text-sm" style={{ margin: 0, color: spark }}>Verdict for your spending</Typography.Title>
          <Typography.Paragraph className="h-display" style={{ fontSize: 20, margin: '6px 0' }}>
            {ya === yb ? 'They come out about the same for you.' : <>The {shortName(ya > yb ? a : b)} comes out about <span style={{ color: spark }}>{dollars(Math.abs(ya - yb))}</span> a year ahead.</>}
          </Typography.Paragraph>
          <Typography.Paragraph data-testid="cmp-assumptions" type="secondary" className="text-sm">
            Assumptions: you use only that card for {isDefault ? 'typical family spending' : 'your spending profile'}. Yearly value = rewards earned (points at a careful dollar value) + {pct}% of its free money (credits) − its yearly fee. {shortName(a)} about {dollars(ya)}, {shortName(b)} about {dollars(yb)} a year. <Link to="/planner" className="underline">Change what you spend</Link>
          </Typography.Paragraph>
        </ToolResult>

        <Flex gap={12}>
          {sel.map((c, i) => (
            <Block key={c.id} size="small" className="cmp-card min-w-0 flex-1">
              <Flex vertical gap={8} align="flex-start">
                <div style={{ width: '100%', maxWidth: 160 }}><CardArt card={c} size="fluid" /></div>
                <Typography.Text strong>{shortName(c)}</Typography.Text>
                <Typography.Text type="secondary" className="text-xs">Data last verified {prettyDate(c.lastVerified, false)}</Typography.Text>
                <Button size="small" aria-expanded={picking === i} onClick={() => setPicking(picking === i ? null : (i as 0 | 1))}>Change card {i + 1}</Button>
              </Flex>
            </Block>
          ))}
        </Flex>
        <PictureNote />
        {picking !== null && <Block><CardPicker label={`Pick card ${picking + 1}`} onPick={c => pick(picking, c)} exclude={ids} /></Block>}

        <Block title="Fees, free money and welcome offer" description="Yearly fee and credits are separate from reward rates. Credits only count if you use them.">
          <CmpTable caption="Fees, credits and welcome offer" a={a} b={b} groups={[
            { title: 'Yearly fee', rows: [{ key: 'fee', icon: <TileIcon icon={Receipt} size={28} />, label: 'Yearly fee', a: { text: dollars(a.annualFeeUsd) }, b: { text: dollars(b.annualFeeUsd) }, win: winner(a.annualFeeUsd, b.annualFeeUsd, false) }] },
            { title: 'Credits (free money)', rows: [{ key: 'free', icon: <TileIcon icon={Gift} size={28} />, label: 'Free money each year', a: { text: dollars(free(a)), note: 'If you use all of it' }, b: { text: dollars(free(b)), note: 'If you use all of it' }, win: winner(free(a), free(b)) }] },
            { title: 'Welcome offer', rows: [{ key: 'bonus', icon: <TileIcon icon={PartyPopper} size={28} />, label: 'Welcome bonus', a: { text: bonus(a) }, b: { text: bonus(b) } }] },
            { title: 'Other', rows: [{ key: 'fx', icon: <TileIcon icon={Globe} size={28} />, label: 'Extra fee in other countries', a: { text: a.foreignTxFeePct ? `${a.foreignTxFeePct}%` : 'None' }, b: { text: b.foreignTxFeePct ? `${b.foreignTxFeePct}%` : 'None' }, win: winner(a.foreignTxFeePct, b.foreignTxFeePct, false) }] },
          ]} />
        </Block>

        <Block title="Money back for every $100 you spend" description="Reward rates at each card’s usual rate. Spending limits (caps) are shown under the rate.">
          <CmpTable className="cmp-list" caption="Reward rates per $100 by kind of shopping" a={a} b={b} groups={[{ rows: rateRows }]} />
        </Block>

        <Collapse items={[{ key: 'd', label: 'See the details', children: <Flex vertical gap={8}>
          <p style={{ margin: 0 }}>The green numbers with a tick are the better one in each row.</p>
          <p style={{ margin: 0 }}>Free money only counts if you use it. Points are counted at a careful dollar value.</p>
          <p style={{ margin: 0 }}>See each card’s page for all the details: <Link to={`/card/${a.id}`}>{shortName(a)}</Link>, <Link to={`/card/${b.id}`}>{shortName(b)}</Link>.</p>
        </Flex> }]} />
      </Flex>
    </Page>
  );
}
