import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useData } from '../lib/data';
import { decodeWallet, readShareParam, type WalletState } from '../lib/store';
import { useWallet } from '../lib/useWallet';
import { plural } from '../lib/format';
import { CardArt } from './CardArt';
import { useToast } from './Toast';

function stripParam() {
  const u = new URL(window.location.href);
  u.searchParams.delete('w');
  window.history.replaceState(null, '', u.pathname + u.search + u.hash);
}

/** Opened a "secret link" (?w=…): ask "Load these cards?" Never changes anything until they choose. */
export function IncomingShare() {
  const { cardById } = useData();
  const { wallet, actions } = useWallet();
  const toast = useToast();
  const [incoming, setIncoming] = useState<WalletState | null>(null);
  const [bad, setBad] = useState(false);
  const first = useRef<HTMLButtonElement>(null);
  const nav = useNavigate();
  useEffect(() => {
    const code = readShareParam(window.location.search);
    if (!code) return;
    const w = decodeWallet(code);
    if (w) setIncoming(w); else setBad(true);
  }, []);
  useEffect(() => { if (incoming) first.current?.focus(); }, [incoming]);
  useEffect(() => { if (bad) { toast({ text: 'That link did not work, so nothing changed.' }); stripParam(); setBad(false); } }, [bad, toast]);
  if (!incoming) return null;
  const done = (msg?: string) => { setIncoming(null); stripParam(); if (msg) { toast({ text: msg }); nav('/', { state: { loaded: Date.now() } }); } };
  const cards = incoming.cardIds.map(cardById).filter((c): c is NonNullable<typeof c> => !!c);
  const keepSettings = { ...incoming.settings, bannerDismissed: true };
  const hasMine = wallet.cardIds.length > 0;
  return (
    <div className="dialog-back">
      <div className="dialog stack" role="dialog" aria-modal="true" aria-labelledby="share-h" aria-describedby="share-d" onKeyDown={e => e.key === 'Escape' && done()}>
        <h2 id="share-h">Load these cards?</h2>
        <p id="share-d">This link has {plural(cards.length, 'card')}.{hasMine ? ` You already have ${plural(wallet.cardIds.length, 'card')} here.` : ''} Nothing changes until you choose.</p>
        <div className="mini-cards" aria-label="Cards in this link">{cards.map(c => <div key={c.id} title={c.name}><CardArt card={c} small /><span className="sr-only">{c.name}</span></div>)}</div>
        <div className="stack-sm">
          {hasMine ? <>
            <button ref={first} type="button" className="btn big wide" onClick={() => { actions.merge(incoming); done('✓ Cards added'); }}>Yes, add them to my cards</button>
            <button type="button" className="btn secondary wide" onClick={() => { actions.replace({ ...incoming, settings: keepSettings }); done('✓ Cards loaded'); }}>Replace my cards with these</button>
          </> : (
            <button ref={first} type="button" className="btn big wide" onClick={() => { actions.replace({ ...incoming, settings: keepSettings }); done('✓ Cards loaded'); }}>Yes, load these cards</button>
          )}
          <button type="button" className="btn ghost wide" onClick={() => done()}>No thanks</button>
        </div>
      </div>
    </div>
  );
}
