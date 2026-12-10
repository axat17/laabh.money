import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import { useData } from '../lib/data';
import { decodeWallet, readShareCode, withoutShareCode, type WalletState } from '../lib/store';
import { useWallet } from '../lib/useWallet';
import { plural } from '../lib/format';
import { CardArt } from './CardArt';
import { useToast } from './common';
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
    <Dialog open onClose={() => done()} fullWidth maxWidth="xs" aria-labelledby="share-title">
      <DialogTitle id="share-title">Load these cards?</DialogTitle>
      <DialogContent>
        <DialogContentText>This link has {plural(cards.length, 'card')}.{hasMine ? ` You already have ${plural(wallet.cardIds.length, 'card')} here.` : ''} Nothing changes until you choose.</DialogContentText>
        <List aria-label="Cards in this link">{cards.map(c => <ListItem key={c.id} disableGutters><ListItemIcon><CardArt card={c} size="sm" /></ListItemIcon><ListItemText primary={shortName(c)} /></ListItem>)}</List>
      </DialogContent>
      <DialogActions sx={{ flexWrap: 'wrap', gap: 1 }}>
        <Button onClick={() => done()}>No thanks</Button>
        {hasMine ? <>
          <Button variant="outlined" onClick={() => { actions.replace({ ...incoming, ...keepDebts, settings: keepSettings }); done('Cards loaded'); }}>Replace my cards with these</Button>
          <Button variant="contained" autoFocus onClick={() => { actions.merge(incoming); done('Cards added'); }}>Yes, add them to my cards</Button>
        </> : (
          <Button variant="contained" autoFocus onClick={() => { actions.replace({ ...incoming, ...keepDebts, settings: keepSettings }); done('Cards loaded'); }}>Yes, load these cards</Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
