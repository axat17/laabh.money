import { Link } from 'react-router-dom';
import { Alert } from './kit';

export default function NoticeBanner({ kind }: { kind: 'corrupt' | 'saveFailed' | 'offline' }) {
  if (kind === 'corrupt') return <Alert banner type="warning" role="alert" title={<>We couldn’t read your saved cards, so we started fresh. If you have a backup, <Link to="/backup">open it here</Link>.</>} />;
  if (kind === 'saveFailed') return <Alert banner type="warning" role="alert" title={<>This browser won’t save your cards (maybe private mode). <Link to="/backup">Save a backup</Link> so you don’t lose them.</>} />;
  return <Alert banner type="info" role="status" title="You’re offline. Your cards still work — card facts may be a little old." />;
}
