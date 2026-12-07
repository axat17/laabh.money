import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, Gift, Globe, PartyPopper, Receipt } from 'lucide-react';
import { rateFor } from '../../lib/earn';
import { CATEGORY_TILES, money100, per100, shortName } from '../../lib/plain';
import { annualValue } from '../../lib/periods';
import type { Card } from '../../lib/schema';
import { planSpend } from '../../lib/tools/planner';
import { bonusWords, spendOrDefault } from '../../lib/tools/words';
import { useToday } from '../../lib/useToday';
import { Button } from '../../ui/Button';
import { CardArt } from '../../ui/CardArt';
import { Disclosure } from '../../ui/Disclosure';
import { categoryIcon, IconTile } from '../../ui/icons';
import { PageHeader } from '../../ui/PageHeader';
import { Surface } from '../../ui/Surface';
import { cx } from '../../ui/cx';
import { CardPicker, dollars, ToolResult, useToolCtx } from './shared';

const FALLBACK = ['amex-gold', 'chase-sapphire-preferred'];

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
  if (sel.length < 2) return <div className="page">{header}<Surface><CardPicker label="Pick a card" onPick={c => pick(sel.length ? 1 : 0, c)} /></Surface></div>;
  const [a, b] = sel;
  const yearly = (c: Card) => planSpend([c], spend, today, ctx, pct).net;
  const ya = yearly(a), yb = yearly(b);
  const free = (c: Card) => Math.round(c.benefits.reduce((s, x) => s + annualValue(x), 0));
  const Row = ({ label, icon, va, vb, win }: { label: React.ReactNode; icon: React.ReactNode; va: React.ReactNode; vb: React.ReactNode; win?: 0 | 1 | null }) => (
    <li className="cmp-row">
      <span className="cmp-label">{icon}<span>{label}</span></span>
      {[va, vb].map((v, i) => (
        <span key={i} className={cx('cmp-val', win === i && 'win')}>{v}{win === i && <><Check size={14} strokeWidth={3} aria-hidden="true" className="cmp-tick" /><span className="sr-only"> (more)</span></>}</span>
      ))}
    </li>
  );
  const winner = (x: number, y: number, more = true) => (x === y ? null : (x > y) === more ? 0 : 1);
  return (
    <div className="page">
      {header}
      <div className="cmp-head">
        {sel.map((c, i) => (
          <Surface key={c.id} className="cmp-card" padding="md">
            <div className="cmp-art"><CardArt card={c} size="fluid" /></div>
            <strong className="cmp-name">{shortName(c)}</strong>
            <Button variant="secondary" size="sm" aria-expanded={picking === i} onClick={() => setPicking(picking === i ? null : (i as 0 | 1))}>Change card {i + 1}</Button>
          </Surface>
        ))}
      </div>
      {picking !== null && <Surface><CardPicker label={`Pick card ${picking + 1}`} onPick={c => pick(picking, c)} exclude={ids} /></Surface>}

      <ToolResult aria-labelledby="cmp-sum">
        <h2 id="cmp-sum" className="eyebrow-title">Which is better for you?</h2>
        <p className="tool-big">
          {ya === yb ? 'They come out about the same for you.' : <>The <strong>{shortName(ya > yb ? a : b)}</strong> gives you about <span className="hero-amt">{dollars(Math.abs(ya - yb))}</span> more a year.</>}
        </p>
        <p className="muted small tool-sub">If you used only that card for {isDefault ? 'Typical family spending' : 'your spending'}, after its yearly fee and the free money you’d likely use: {shortName(a)} about {dollars(ya)}, {shortName(b)} about {dollars(yb)}. <Link to="/planner">Change what you spend</Link></p>
      </ToolResult>

      <Surface title="Money back for every $100 you spend" padding="md">
        <ul className="cmp-list" aria-label="Side by side">
          <li className="cmp-row cmp-top" aria-hidden="true"><span /><span className="cmp-val">{shortName(a)}</span><span className="cmp-val">{shortName(b)}</span></li>
          {CATEGORY_TILES.map(t => {
            const ra = per100(rateFor(a, t.id, today, ctx)), rb = per100(rateFor(b, t.id, today, ctx));
            const ci = categoryIcon(t.id);
            return <Row key={t.id} icon={<IconTile icon={ci.icon} tint={ci.tint} size={32} />} label={t.label} va={money100(ra)} vb={money100(rb)} win={winner(ra, rb)} />;
          })}
        </ul>
      </Surface>

      <Surface title="Other things to know" padding="md">
        <ul className="cmp-list">
          <Row icon={<IconTile icon={Receipt} tint="slate" size={32} />} label="Yearly fee" va={dollars(a.annualFeeUsd)} vb={dollars(b.annualFeeUsd)} win={winner(a.annualFeeUsd, b.annualFeeUsd, false)} />
          <Row icon={<IconTile icon={Gift} tint="indigo" size={32} />} label="Free money each year" va={dollars(free(a))} vb={dollars(free(b))} win={winner(free(a), free(b))} />
          <Row icon={<IconTile icon={Globe} tint="teal" size={32} />} label="Extra fee in other countries" va={a.foreignTxFeePct ? `${a.foreignTxFeePct}%` : 'None'} vb={b.foreignTxFeePct ? `${b.foreignTxFeePct}%` : 'None'} win={winner(a.foreignTxFeePct, b.foreignTxFeePct, false)} />
          <Row icon={<IconTile icon={PartyPopper} tint="rose" size={32} />} label="Welcome bonus" va={a.signupBonus ? bonusWords(a.signupBonus) : 'None'} vb={b.signupBonus ? bonusWords(b.signupBonus) : 'None'} />
        </ul>
      </Surface>
      <Disclosure summary="See the details">
        <p>The green numbers with a tick are the better one in each row.</p>
        <p>Free money only counts if you use it. Points are counted at a careful dollar value.</p>
        <p>See each card’s page for all the details: <Link to={`/card/${a.id}`}>{shortName(a)}</Link>, <Link to={`/card/${b.id}`}>{shortName(b)}</Link>.</p>
      </Disclosure>
    </div>
  );
}
