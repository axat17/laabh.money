import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useData } from '../lib/data';
import { decodeWallet, readShareParam, type WalletState } from '../lib/store';
import { useWallet } from '../lib/useWallet';
import { plural } from '../lib/format';
import { CardArt } from '../ui/CardArt';
import { Button } from '../ui/Button';
import { Sheet } from '../ui/Sheet';
import { useToast } from '../ui/Toast';
import { shortName } from '../lib/plain';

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
  useEffect(() => { if (bad) { toast({ text: 'That link did not work, so nothing changed.' }); stripParam(); setBad(false); } }, [bad, toast]);
  if (!incoming) return null;
  const done = (msg?: string) => { setIncoming(null); stripParam(); if (msg) { toast({ text: msg, tone: 'success' }); nav('/', { state: { loaded: Date.now() } }); } };
  const cards = incoming.cardIds.map(cardById).filter((c): c is NonNullable<typeof c> => !!c);
  const keepSettings = { ...incoming.settings, bannerDismissed: true };
  const hasMine = wallet.cardIds.length > 0;
  return (
    <Sheet open onClose={() => done()} title="Load these cards?" initialFocus={first}
      description={<>This link has {plural(cards.length, 'card')}.{hasMine ? ` You already have ${plural(wallet.cardIds.length, 'card')} here.` : ''} Nothing changes until you choose.</>}
      footer={<>
        {hasMine ? <>
          <Button ref={first} size="lg" wide onClick={() => { actions.merge(incoming); done('Cards added'); }}>Yes, add them to my cards</Button>
          <Button variant="secondary" wide onClick={() => { actions.replace({ ...incoming, settings: keepSettings }); done('Cards loaded'); }}>Replace my cards with these</Button>
        </> : (
          <Button ref={first} size="lg" wide onClick={() => { actions.replace({ ...incoming, settings: keepSettings }); done('Cards loaded'); }}>Yes, load these cards</Button>
        )}
        <Button variant="ghost" wide onClick={() => done()}>No thanks</Button>
      </>}>
      <ul className="mini-cards" aria-label="Cards in this link">{cards.map(c => <li key={c.id}><CardArt card={c} size="sm" /><span className="mc-label">{shortName(c)}</span></li>)}</ul>
    </Sheet>
  );
}
