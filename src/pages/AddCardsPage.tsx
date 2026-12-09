import { ArrowRight } from 'lucide-react';
import { CardChooser } from '../components/CardChooser';
import { useWallet } from '../lib/useWallet';
import { LinkButton } from '../kit/LinkButton';
import { PageHeader } from '../kit/PageHeader';

export default function AddCardsPage() {
  const { wallet } = useWallet();
  const n = wallet.cardIds.length;
  return (
    <div className="page">
      <PageHeader title="Add your cards" what="Find each credit card you have and tap it. It’s saved right away." />
      <CardChooser />
      <div className="sticky-done"><LinkButton to="/" type="primary" size="large" className="done-btn" icon={n ? <ArrowRight size={18} aria-hidden="true" /> : undefined} iconPlacement="end">{n ? 'Done — back to my cards' : 'Back'}</LinkButton></div>
    </div>
  );
}
