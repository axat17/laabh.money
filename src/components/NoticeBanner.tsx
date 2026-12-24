import { Link as RouterLink } from 'react-router-dom';
import { Alert } from '../ui';

export default function NoticeBanner({ kind }: { kind: 'corrupt' | 'saveFailed' | 'offline' }) {
  if (kind === 'corrupt') return <Alert severity="warning" role="alert">We couldn’t read your saved cards, so we started fresh. If you have a backup, <RouterLink to="/backup">open it here</RouterLink>.</Alert>;
  if (kind === 'saveFailed') return <Alert severity="warning" role="alert">This browser won’t save your cards (maybe private mode). <RouterLink to="/backup">Save a backup</RouterLink> so you don’t lose them.</Alert>;
  return <Alert severity="info" role="status">You’re offline. Your cards still work — card facts may be a little old.</Alert>;
}
