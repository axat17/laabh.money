import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Flex } from './kit';
import { useData } from '../lib/data';
import { decodeWallet, readShareCode, withoutShareCode, type WalletState } from '../lib/store';
import { useWallet } from '../lib/useWallet';
import { plural } from '../lib/format';
import { CardArt } from './CardArt';
import { useToast } from './common';
import { Sheet } from './blocks';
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
  const keepDebts = wallet.debts ? { debts: wallet.debts } : {}; // debts are never in a secret link: keep mine
  const hasMine = wallet.cardIds.length > 0;
  return (
    <Sheet open onClose={() => done()} title="Load these cards?"
      description={<>This link has {plural(cards.length, 'card')}.{hasMine ? ` You already have ${plural(wallet.cardIds.length, 'card')} here.` : ''} Nothing changes until you choose.</>}
      footer={<>
        {hasMine ? <>
          <Button type="primary" block autoFocus onClick={() => { actions.merge(incoming); done('Cards added'); }}>Yes, add them to my cards</Button>
          <Button block onClick={() => { actions.replace({ ...incoming, ...keepDebts, settings: keepSettings }); done('Cards loaded'); }}>Replace my cards with these</Button>
        </> : (
          <Button type="primary" block autoFocus onClick={() => { actions.replace({ ...incoming, ...keepDebts, settings: keepSettings }); done('Cards loaded'); }}>Yes, load these cards</Button>
        )}
        <Button type="text" block onClick={() => done()}>No thanks</Button>
      </>}>
      <Flex vertical gap={8} component="ul" aria-label="Cards in this link" style={{ listStyle: 'none', margin: 0, padding: 0 }}>{cards.map(c => <Flex component="li" key={c.id} align="center" gap={12}><CardArt card={c} size="sm" /><span>{shortName(c)}</span></Flex>)}</Flex>
    </Sheet>
  );
}
