import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button, Collapse, Flex, Typography, theme } from 'antd';
import { Check, Gift, Globe, PartyPopper, Receipt } from 'lucide-react';
import { rateFor } from '../../lib/earn';
import { CATEGORY_TILES, money100, per100, shortName } from '../../lib/plain';
import { annualValue } from '../../lib/periods';
import type { Card } from '../../lib/schema';
import { planSpend } from '../../lib/tools/planner';
import { bonusWords, spendOrDefault } from '../../lib/tools/words';
import { useToday } from '../../lib/useToday';
import { Page } from '../../components/common';
import { Block, PageHeader, TileIcon } from '../../components/blocks';
import { CardArt, PictureNote } from '../../components/CardArt';
import { categoryIcon } from '../../components/icons';
import { palette } from '../../theme/palette';
import { CardPicker, dollars, ToolResult, useToolCtx } from './shared';

const FALLBACK = ['amex-gold', 'chase-sapphire-preferred'];

function Row({ label, icon, va, vb, win }: { label: React.ReactNode; icon: React.ReactNode; va: React.ReactNode; vb: React.ReactNode; win?: 0 | 1 | null }) {
  const { token } = theme.useToken();
  return (
    <li className="cmp-row" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.4fr) minmax(0,1fr) minmax(0,1fr)', gap: 8, alignItems: 'center', padding: '8px 0', borderBottom: `1px solid ${token.colorSplit}` }}>
      <Flex align="center" gap={8}>{icon}<span>{label}</span></Flex>
      {[va, vb].map((v, i) => (
        <Typography.Text key={i} strong={win === i} style={win === i ? { color: token.colorSuccessText } : undefined}>
          {v}{win === i && <><Check size={14} strokeWidth={3} aria-hidden="true" style={{ marginInlineStart: 4, verticalAlign: '-2px' }} /><span className="sr-only"> (more)</span></>}
        </Typography.Text>
      ))}
    </li>
  );
}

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
  const spark = palette.dark.yellow;
  return (
    <Page>
      {header}
      <Flex vertical gap={16}>
        <Flex gap={12}>
          {sel.map((c, i) => (
            <Block key={c.id} size="small" className="cmp-card">
              <Flex vertical gap={8} align="flex-start">
                <div style={{ width: '100%', maxWidth: 200 }}><CardArt card={c} size="fluid" /></div>
                <Typography.Text strong>{shortName(c)}</Typography.Text>
                <Button size="small" aria-expanded={picking === i} onClick={() => setPicking(picking === i ? null : (i as 0 | 1))}>Change card {i + 1}</Button>
              </Flex>
            </Block>
          ))}
        </Flex>
        <PictureNote />
        {picking !== null && <Block><CardPicker label={`Pick card ${picking + 1}`} onPick={c => pick(picking, c)} exclude={ids} /></Block>}

        <ToolResult aria-labelledby="cmp-sum">
          <Typography.Title level={2} id="cmp-sum" style={{ fontSize: 14, margin: 0, color: spark }}>Which is better for you?</Typography.Title>
          <Typography.Paragraph className="serif" style={{ fontSize: 22, margin: '6px 0' }}>
            {ya === yb ? 'They come out about the same for you.' : <>The {shortName(ya > yb ? a : b)} gives you about <span style={{ color: spark }}>{dollars(Math.abs(ya - yb))}</span> more a year.</>}
          </Typography.Paragraph>
          <Typography.Text>If you used only that card for {isDefault ? 'Typical family spending' : 'your spending'}, after its yearly fee and the free money you’d likely use: {shortName(a)} about {dollars(ya)}, {shortName(b)} about {dollars(yb)}. <Link to="/planner">Change what you spend</Link></Typography.Text>
        </ToolResult>

        <Block title="Money back for every $100 you spend">
          <ul className="cmp-list" aria-label="Side by side" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            <li aria-hidden="true" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.4fr) minmax(0,1fr) minmax(0,1fr)', gap: 8 }}><span /><Typography.Text type="secondary">{shortName(a)}</Typography.Text><Typography.Text type="secondary">{shortName(b)}</Typography.Text></li>
            {CATEGORY_TILES.map(t => {
              const ra = per100(rateFor(a, t.id, today, ctx)), rb = per100(rateFor(b, t.id, today, ctx));
              return <Row key={t.id} icon={<TileIcon icon={categoryIcon(t.id)} size={28} />} label={t.label} va={money100(ra)} vb={money100(rb)} win={winner(ra, rb)} />;
            })}
          </ul>
        </Block>

        <Block title="Other things to know">
          <ul className="cmp-list" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            <Row icon={<TileIcon icon={Receipt} size={28} />} label="Yearly fee" va={dollars(a.annualFeeUsd)} vb={dollars(b.annualFeeUsd)} win={winner(a.annualFeeUsd, b.annualFeeUsd, false)} />
            <Row icon={<TileIcon icon={Gift} size={28} />} label="Free money each year" va={dollars(free(a))} vb={dollars(free(b))} win={winner(free(a), free(b))} />
            <Row icon={<TileIcon icon={Globe} size={28} />} label="Extra fee in other countries" va={a.foreignTxFeePct ? `${a.foreignTxFeePct}%` : 'None'} vb={b.foreignTxFeePct ? `${b.foreignTxFeePct}%` : 'None'} win={winner(a.foreignTxFeePct, b.foreignTxFeePct, false)} />
            <Row icon={<TileIcon icon={PartyPopper} size={28} />} label="Welcome bonus" va={a.signupBonus ? bonusWords(a.signupBonus) : 'None'} vb={b.signupBonus ? bonusWords(b.signupBonus) : 'None'} />
          </ul>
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
