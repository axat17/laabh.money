import { Link } from 'react-router-dom';
import { CardChooser } from '../components/CardChooser';
import { PageIntro } from '../components/ui';
import { useWallet } from '../lib/useWallet';

export default function AddCardsPage() {
  const { wallet } = useWallet();
  return (
    <div className="stack">
      <PageIntro emoji="➕" title="Add your cards" what="Find each credit card you have and tap it. It’s saved right away." />
      <CardChooser />
      <div className="sticky-done"><Link className="btn big" to="/">{wallet.cardIds.length ? 'Done — back to my cards' : 'Back'}</Link></div>
    </div>
  );
}
