import { Box, useWide } from '../ui';
import { Link as RouterLink } from 'react-router-dom';
import { CardChooser } from '../components/CardChooser';
import { LinkButton, Page, PageHeader } from '../components/common';
import { useWallet } from '../lib/useWallet';

export default function AddCardsPage() {
  const { wallet } = useWallet();
  const n = wallet.cardIds.length;
  const phone = !useWide();
  return (
    <Page>
      <PageHeader title="Add your cards" what="Find each credit card you have and tap it. It’s saved right away." />
      <RouterLink to="/learn/how-credit-works-in-the-us">New to US credit cards? Start here</RouterLink>
      <CardChooser />
      <Box style={{ position: 'sticky', bottom: 12, zIndex: 5 }}>
        <LinkButton to="/" fullWidth={phone} size="large" variant={n ? 'contained' : 'outlined'}>{n ? 'Done — back to my cards' : 'Back'}</LinkButton>
      </Box>
    </Page>
  );
}
