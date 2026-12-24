import { useLocation } from 'react-router-dom';
import { authEnabled } from '../../lib/auth/config';
import { useAuth } from '../../lib/auth/useAuth';
import { useWallet } from '../../lib/useWallet';

/** The front page: shown at "/" to people with no cards who aren't signed in, and always at "/welcome". It has no app menus. */
export function useLanding(): boolean {
  const { pathname } = useLocation();
  const { wallet } = useWallet();
  const auth = useAuth();
  return pathname === '/welcome' || (pathname === '/' && wallet.cardIds.length === 0 && !(authEnabled && auth.user));
}
