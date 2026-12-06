import { useId, useMemo, useState } from 'react';
import { REPO_URL } from '../config';
import { useData } from '../lib/data';
import { shortName } from '../lib/plain';
import type { Card } from '../lib/schema';
import { searchCards } from '../lib/search';
import { useWallet } from '../lib/useWallet';
import { CardArt } from './CardArt';
import { useToast } from './Toast';

export const POPULAR_IDS = [
  'amex-gold', 'amex-platinum', 'chase-sapphire-preferred', 'chase-freedom-unlimited', 'chase-sapphire-reserve', 'chase-freedom-flex',
  'capital-one-venture-x', 'capital-one-savorone', 'citi-double-cash', 'discover-it-cash-back', 'wells-fargo-active-cash', 'apple-card',
];
const BANKS = [['Amex', 'American Express'], ['Chase', 'Chase'], ['Capital One', 'Capital One'], ['Citi', 'Citi'], ['Discover', 'Discover'], ['Wells Fargo', 'Wells Fargo'], ['Bank of America', 'Bank of America'], ['Other', '']] as const;
const KNOWN = BANKS.map(b => b[1]).filter(Boolean) as string[];
const missingUrl = `${REPO_URL}/issues/new?labels=missing-card&title=${encodeURIComponent('Missing card: ')}&body=${encodeURIComponent('Which card is missing? (name and bank)\n\n')}`;

/** Big search + popular card pictures + bank chips. Tapping a card adds it at once (toast with Undo); tapping again removes it. */
export function CardChooser() {
  const { cards } = useData();
  const { wallet, actions } = useWallet();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [bank, setBank] = useState<string | null>(null);
  const id = useId();
  const owned = (c: Card) => wallet.cardIds.includes(c.id);
  const results = useMemo(() => q.trim() ? searchCards(cards, q).slice(0, 6) : [], [cards, q]);
  const grid = useMemo(() => {
    if (bank === null) return POPULAR_IDS.map(i => cards.find(c => c.id === i)).filter((c): c is Card => !!c);
    return cards.filter(c => bank === '' ? !KNOWN.includes(c.issuer) : c.issuer === bank);
  }, [cards, bank]);
  const toggle = (c: Card) => {
    if (owned(c)) {
      const before = wallet;
      actions.removeCard(c.id);
      toast({ text: `Removed ${shortName(c)}`, action: { label: 'Undo', onClick: () => actions.replace(before) } });
    } else {
      actions.addCard(c.id);
      toast({ text: `✓ Added ${shortName(c)}`, action: { label: 'Undo', onClick: () => actions.removeCard(c.id) } });
    }
  };
  return (
    <div className="stack">
      <div>
        <label className="field-label" htmlFor={id}>Which cards do you have?</label>
        <input id={id} className="big-search" type="search" autoComplete="off" spellCheck={false} placeholder="Type a name, like Amex Gold or Chase" value={q}
          onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && results[0]) { e.preventDefault(); if (!owned(results[0])) toggle(results[0]); setQ(''); } }}
          aria-describedby={id + '-hint'} />
        <p id={id + '-hint'} className="sr-only">Results appear below as you type. Tap a card to add it.</p>
        {q.trim() && (
          <ul className="results" aria-label="Matching cards">
            {results.length === 0 && <li className="muted">No card with that name. Try the bank name, like “Chase”.</li>}
            {results.map(c => (
              <li key={c.id}>
                <button type="button" aria-pressed={owned(c)} onClick={() => toggle(c)}>
                  <CardArt card={c} small />
                  <span className="grow"><strong>{c.name}</strong><span className="small muted" style={{ display: 'block' }}>{c.issuer}</span></span>
                  <span className={owned(c) ? 'badge good' : 'badge'}>{owned(c) ? '✓ Added' : '+ Add'}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <section aria-labelledby={id + '-pop'} className="stack-sm">
        <h2 id={id + '-pop'} style={{ fontSize: '1.15rem' }}>{bank === null ? 'Popular cards — tap the ones you have' : `${BANKS.find(b => b[1] === bank)?.[0]} cards — tap the ones you have`}</h2>
        <div className="chips" role="group" aria-label="Show cards from a bank">
          <button type="button" className="chip" aria-pressed={bank === null} onClick={() => setBank(null)}>Popular</button>
          {BANKS.map(([label, issuer]) => <button key={label} type="button" className="chip" aria-pressed={bank === issuer} onClick={() => setBank(issuer)}>{label}</button>)}
        </div>
        <div className="card-grid" style={{ marginTop: 14 }}>
          {grid.map(c => (
            <button key={c.id} type="button" className="pick" aria-pressed={owned(c)} onClick={() => toggle(c)} aria-label={`${c.name}${owned(c) ? ' — added. Tap to remove' : ' — tap to add'}`}>
              {owned(c) && <span className="pick-tick" aria-hidden="true">✓ Added</span>}
              <CardArt card={c} />
              <span className="pick-name">{shortName(c)}</span>
            </button>
          ))}
        </div>
      </section>
      <p><a href={missingUrl} target="_blank" rel="noopener noreferrer">Can’t find your card? Tell us</a></p>
    </div>
  );
}
