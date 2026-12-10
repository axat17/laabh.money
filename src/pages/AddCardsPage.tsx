import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import { Link as RouterLink } from 'react-router-dom';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useTheme } from '@mui/material/styles';
import { CardChooser } from '../components/CardChooser';
import { LinkButton, Page, PageHeader } from '../components/common';
import { useWallet } from '../lib/useWallet';

export default function AddCardsPage() {
  const { wallet } = useWallet();
  const n = wallet.cardIds.length;
  const phone = !useMediaQuery(useTheme().breakpoints.up('md'));
  return (
    <Page>
      <PageHeader title="Add your cards" what="Find each credit card you have and tap it. It’s saved right away." />
      <Link component={RouterLink} to="/learn/how-credit-works-in-the-us">New to US credit cards? Start here</Link>
      <CardChooser />
      <Box sx={{ position: 'sticky', bottom: `calc(${phone ? 72 : 16}px + env(safe-area-inset-bottom))`, zIndex: 'fab' }}>
        <LinkButton to="/" fullWidth={phone} variant={n ? 'contained' : 'outlined'}>{n ? 'Done — back to my cards' : 'Back'}</LinkButton>
      </Box>
    </Page>
  );
}
