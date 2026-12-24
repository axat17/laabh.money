// The small bank mark shown next to a card's name. Decorative (aria-hidden): the name is always in text nearby. Nothing is loaded from the internet.
import Box from '@mui/material/Box';
import type { Card } from '../lib/schema';
import { BANK_LETTERS, BANK_LOGOS } from './bankLogos';

const initials = (issuer: string) => issuer.split(/\s+/).filter(w => /^[A-Z]/.test(w)).slice(0, 2).map(w => w[0]).join('') || issuer.slice(0, 1).toUpperCase();

/** White plate with the bank's logo, or its letters. sm: beside a list row. lg: beside a page's main answer. */
export function CardLogo({ card, size = 'sm' }: { card: Pick<Card, 'issuer'>; size?: 'sm' | 'lg' }) {
  const px = size === 'sm' ? 36 : 56, logo = BANK_LOGOS[card.issuer], letters = BANK_LETTERS[card.issuer] ?? { color: '#334155', text: initials(card.issuer) };
  return (
    <Box component="span" aria-hidden="true" data-card-logo="" sx={{ width: px, height: px, flex: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box', bgcolor: 'common.white', border: 1, borderColor: 'divider', borderRadius: 1 }}>
      <svg viewBox="0 0 24 24" width={px * 0.64} height={px * 0.64} focusable="false">
        {logo ? <path d={logo.path} fill={logo.color} />
          : <text x="12" y="12.5" textAnchor="middle" dominantBaseline="central" fill={letters.color} fontWeight="700" fontSize={[18, 14, 12, 9.5][Math.min(letters.text.length, 4) - 1]} fontFamily="inherit">{letters.text}</text>}
      </svg>
    </Box>
  );
}
