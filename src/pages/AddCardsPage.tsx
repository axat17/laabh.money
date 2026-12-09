import { ArrowRight } from 'lucide-react';
import { Grid, StickyBar } from '../components/kit';
import { CardChooser } from '../components/CardChooser';
import { LinkButton, Page } from '../components/common';
import { PageHeader } from '../components/blocks';
import { useWallet } from '../lib/useWallet';

export default function AddCardsPage() {
  const { wallet } = useWallet();
  const n = wallet.cardIds.length;
  const phone = !Grid.useBreakpoint().md;
  return (
    <Page>
      <PageHeader title="Add your cards" what="Find each credit card you have and tap it. It’s saved right away." />
      <CardChooser />
      <StickyBar offset={phone ? 72 : 16}><LinkButton to="/" type="primary" block={phone} icon={n ? <ArrowRight size={16} aria-hidden="true" /> : undefined} iconPlacement="end">{n ? 'Done — back to my cards' : 'Back'}</LinkButton></StickyBar>
    </Page>
  );
}
