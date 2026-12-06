import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { RankList } from '../components/RankList';
import { useData } from '../lib/data';
import { bestUnowned, rankCards, type ValuationCtx } from '../lib/earn';
import type { CategoryId } from '../lib/schema';
import { useToday } from '../lib/useToday';
import { useWallet } from '../lib/useWallet';
import { usePageTitle } from '../lib/usePageTitle';

export default function BestCardPage() {
  usePageTitle('Best card by category');
  const { cards, categories, currencies } = useData();
  const { wallet, actions } = useWallet();
  const today = useToday();
  const [sel, setSel] = useState<CategoryId | null>(null);
  const s = wallet.settings;
  const ctx: ValuationCtx = { currencies, valuation: s.valuation, cppOverrides: s.cppOverrides, mode: s.rankMode };
  const owned = useMemo(() => cards.filter(c => wallet.cardIds.includes(c.id)), [cards, wallet.cardIds]);
  const tops = useMemo(() => Object.fromEntries(categories.map(c => [c.id, rankCards(owned, c.id, today, ctx)])), [categories, owned, today, s.valuation, s.cppOverrides, s.rankMode, currencies]); // eslint-disable-line react-hooks/exhaustive-deps
  const cat = categories.find(c => c.id === (sel ?? categories[0]?.id));
  const rows = cat ? tops[cat.id] ?? [] : [];
  const teaser = cat ? bestUnowned(cards, wallet.cardIds, cat.id, today, ctx, rows[0]) : null;
  const heldCurrencies = [...new Set(owned.map(c => c.currencyId))].map(id => currencies.find(c => c.id === id)).filter((c): c is NonNullable<typeof c> => !!c && c.type !== 'cashback');
  const unit = s.rankMode === 'multiplier' ? 'x' : '¢';
  return (
    <div className="stack">
      <h1>Best card by category</h1>
      {!owned.length && <p className="notice">You haven’t added any cards, so there’s nothing to rank yet. <Link to="/wallet">Add your cards</Link>. You can still see what’s out there below.</p>}
      <div className="row">
        <div className="tabs" role="group" aria-label="Ranking basis">
          <button type="button" aria-pressed={s.rankMode === 'value'} onClick={() => actions.setSettings({ rankMode: 'value' })}>Points value (¢ per $1)</button>
          <button type="button" aria-pressed={s.rankMode === 'multiplier'} onClick={() => actions.setSettings({ rankMode: 'multiplier' })}>Raw multiplier</button>
        </div>
        <label className="row" style={{ gap: 6 }}>Valuation
          <select value={s.valuation} onChange={e => actions.setSettings({ valuation: e.target.value as typeof s.valuation })} disabled={s.rankMode === 'multiplier'}>
            <option value="low">Conservative</option><option value="default">Typical</option><option value="high">Optimistic</option>
          </select></label>
      </div>
      <div className="cat-grid" role="group" aria-label="Spending category">
        {categories.map(c => {
          const top = tops[c.id]?.[0];
          return (
            <button key={c.id} type="button" className="cat-tile" aria-pressed={cat?.id === c.id} onClick={() => setSel(c.id)}>
              <span className="ct-icon" aria-hidden="true">{c.icon}</span> <strong>{c.label}</strong>
              <span className="ct-top">{top ? `${top.card.name} · ${s.rankMode === 'multiplier' ? top.multiplier + 'x' : top.centsPerDollar.toFixed(1).replace(/\.0$/, '') + '¢'}` : '—'}</span>
            </button>
          );
        })}
      </div>
      {cat && (
        <section className="panel stack" aria-labelledby="rank-h" aria-live="polite">
          <h2 id="rank-h">{cat.icon} {cat.label}</h2>
          {cat.hint && <p className="muted small">{cat.hint}</p>}
          {rows.length ? <RankList rows={rows} /> : <p className="muted">Add cards to see a ranking for {cat.label.toLowerCase()}.</p>}
          {teaser && (
            <div className="notice small">
              <strong>Best card you don’t own (for information only):</strong> <Link to={`/card/${teaser.card.id}`}>{teaser.card.name}</Link> — {teaser.reason}.
              {teaser.card.annualFeeUsd ? ` It has a $${teaser.card.annualFeeUsd} annual fee.` : ''} Not a recommendation to apply.
            </div>
          )}
        </section>
      )}
      <details className="panel">
        <summary><strong>Point valuations</strong> <span className="muted small">(cents per point used for ranking)</span></summary>
        <div className="stack" style={{ marginTop: 10 }}>
          <p className="small muted">Defaults come from our <Link to="/methodology">methodology</Link>. Override any currency below; it’s saved in your browser only. Ranking by {unit === 'x' ? 'raw multiplier ignores these.' : 'value uses these.'}</p>
          {heldCurrencies.length === 0 && <p className="muted small">Add cards that earn points or miles to adjust their valuations.</p>}
          {heldCurrencies.map(c => (
            <div className="row" key={c.id}>
              <label htmlFor={`cpp-${c.id}`} className="grow">{c.name} <span className="muted small">(typical {c.cppDefault}¢, range {c.cppLow}–{c.cppHigh}¢)</span></label>
              <input id={`cpp-${c.id}`} type="number" min="0.1" step="0.05" style={{ width: 100 }} placeholder={String(c.cppDefault)} value={s.cppOverrides[c.id] ?? ''}
                onChange={e => { const v = parseFloat(e.target.value); const o = { ...s.cppOverrides }; if (v > 0) o[c.id] = v; else delete o[c.id]; actions.setSettings({ cppOverrides: o }); }} />
              <span className="small">¢</span>
              {s.cppOverrides[c.id] != null && <button type="button" className="btn secondary sm" onClick={() => { const o = { ...s.cppOverrides }; delete o[c.id]; actions.setSettings({ cppOverrides: o }); }}>Reset</button>}
            </div>
          ))}
        </div>
      </details>
    </div>
  );
}
