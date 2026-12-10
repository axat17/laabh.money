import { Link as RouterLink } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Link from '@mui/material/Link';

export default function NoticeBanner({ kind }: { kind: 'corrupt' | 'saveFailed' | 'offline' }) {
  if (kind === 'corrupt') return <Alert severity="warning" role="alert" square>We couldn’t read your saved cards, so we started fresh. If you have a backup, <Link component={RouterLink} to="/backup">open it here</Link>.</Alert>;
  if (kind === 'saveFailed') return <Alert severity="warning" role="alert" square>This browser won’t save your cards (maybe private mode). <Link component={RouterLink} to="/backup">Save a backup</Link> so you don’t lose them.</Alert>;
  return <Alert severity="info" role="status" square>You’re offline. Your cards still work — card facts may be a little old.</Alert>;
}
