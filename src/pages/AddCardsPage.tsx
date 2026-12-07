import { ArrowRight } from 'lucide-react';
import { CardChooser } from '../components/CardChooser';
import { useWallet } from '../lib/useWallet';
import { ButtonLink } from '../ui/Button';
import { PageHeader } from '../ui/PageHeader';

export default function AddCardsPage() {
  const { wallet } = useWallet();
  return (
    <div className="page">
      <PageHeader title="Add your cards" what="Find each credit card you have and tap it. It’s saved right away." />
      <CardChooser />
      <div className="sticky-done"><ButtonLink to="/" size="lg" iconRight={wallet.cardIds.length ? <ArrowRight /> : undefined}>{wallet.cardIds.length ? 'Done — back to my cards' : 'Back'}</ButtonLink></div>
    </div>
  );
}
