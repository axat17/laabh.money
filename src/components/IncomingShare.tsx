import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from 'antd';
import { useData } from '../lib/data';
import { decodeWallet, readShareCode, withoutShareCode, type WalletState } from '../lib/store';
import { useWallet } from '../lib/useWallet';
import { plural } from '../lib/format';
import { CardArt } from '../ui/CardArt';
import { Sheet } from '../kit/Sheet';
import { useToast } from '../kit/toast';
import { shortName } from '../lib/plain';

/** Takes the secret-link code out of the address bar (fragment or old ?w= query) so it is not kept in history. */
function stripCode() { window.history.replaceState(window.history.state, '', withoutShareCode(window.location.href)); }

/**
 * Opened a "secret link" (#/load?w=… — or an old ?w=… link): ask "Load these cards?". Nothing changes until they choose.
 * The code is read once, before any redirect, then removed from the address bar.
 */
export function IncomingShare({ initial }: { initial?: { code: string; legacy: boolean } | null } = {}) {
  const { cardById } = useData();
  const { wallet, actions } = useWallet();
  const toast = useToast();
  const nav = useNavigate();
  const [found] = useState(() => initial ?? readShareCode(window.location));
  const [incoming, setIncoming] = useState<WalletState | null>(() => (found ? decodeWallet(found.code) : null));
  useEffect(() => {
    if (!found) return;
    stripCode();
    if (!incoming) toast({ text: 'That link did not work, so nothing changed.' });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!incoming) return null;
  const done = (msg?: string) => { setIncoming(null); stripCode(); if (msg) { toast({ text: msg, tone: 'success' }); nav('/', { state: { loaded: Date.now() } }); } };
  const cards = incoming.cardIds.map(cardById).filter((c): c is NonNullable<typeof c> => !!c);
  const keepSettings = { ...incoming.settings, bannerDismissed: true };
  const hasMine = wallet.cardIds.length > 0;
  return (
    <Sheet open onClose={() => done()} title="Load these cards?"
      description={<>This link has {plural(cards.length, 'card')}.{hasMine ? ` You already have ${plural(wallet.cardIds.length, 'card')} here.` : ''} Nothing changes until you choose.</>}
      footer={<>
        {hasMine ? <>
          <Button type="primary" size="large" block autoFocus onClick={() => { actions.merge(incoming); done('Cards added'); }}>Yes, add them to my cards</Button>
          <Button size="large" block onClick={() => { actions.replace({ ...incoming, settings: keepSettings }); done('Cards loaded'); }}>Replace my cards with these</Button>
        </> : (
          <Button type="primary" size="large" block autoFocus onClick={() => { actions.replace({ ...incoming, settings: keepSettings }); done('Cards loaded'); }}>Yes, load these cards</Button>
        )}
        <Button type="text" size="large" block onClick={() => done()}>No thanks</Button>
      </>}>
      <ul className="pp-mini-cards" aria-label="Cards in this link">{cards.map(c => <li key={c.id}><CardArt card={c} size="sm" /><span className="mc-label">{shortName(c)}</span></li>)}</ul>
    </Sheet>
  );
}
