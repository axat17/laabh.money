// A flat card tile (navy / white / blue) with the bank and card name, or the issuer's own picture on a plate. Decorative (aria-hidden): put the name in text nearby.
import { useState, type ReactNode } from 'react';
import Box from '@mui/material/Box';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { imageAlreadyLoaded, markImageFailed, markImageLoaded, useCardImage, usePicturesAvailable } from '../lib/cardImages';
import { cardTile } from '../lib/cardStyles';
import { issuerShort, shortName } from '../lib/plain';
import type { Card } from '../lib/schema';

type ArtCard = Pick<Card, 'id' | 'issuer' | 'name' | 'imageHue' | 'network' | 'image'>;
/** "Amex Gold" becomes "Gold" (the bank is printed separately). */
export const artName = (card: Pick<Card, 'name' | 'issuer'>) => {
  const n = shortName(card), bank = issuerShort(card.issuer) + ' ';
  return n.startsWith(bank) && /^[A-Z0-9]/.test(n.slice(bank.length)) ? n.slice(bank.length) : n;
};

/** The frame is a plain plate (paper colour, hairline) so it can host either the generated art or a card photo. */
export function CardFrame({ children, small = false }: { children: ReactNode; small?: boolean }) {
  return (
    <Box component="span" aria-hidden="true" data-card-frame="" sx={{
      position: 'relative', display: 'block', flex: 'none', boxSizing: 'border-box', overflow: 'hidden', bgcolor: 'background.paper', border: 1, borderColor: 'divider',
      ...(small ? { width: 44, height: 28, borderRadius: '6px', p: '2px' } : { width: '100%', aspectRatio: '1.586', borderRadius: '10px', p: '4%' }),
    }}>{children}</Box>
  );
}

/** The issuer's picture on the plate: a reserved box (no layout shift), a skeleton until loaded, and the generated art if it fails. */
function CardPicture({ card, image, small }: { card: ArtCard; image: { url: string; w: number; h: number }; small: boolean }) {
  const [done, setDone] = useState(() => imageAlreadyLoaded(image.url));
  const box = small ? { left: 2, top: 2, width: 'calc(100% - 4px)', height: 'calc(100% - 4px)' } : { left: '4%', top: '4%', width: '92%', height: '92%' };
  return (
    <CardFrame small={small}>
      {!done && <Skeleton variant="rounded" className="pp-shimmer" sx={{ position: 'absolute', ...box }} />}
      <Box component="img" src={image.url} alt={`${shortName(card)} card`} width={image.w} height={image.h} loading="lazy" decoding="async" referrerPolicy="no-referrer" data-card-picture=""
        onLoad={() => { markImageLoaded(image.url); setDone(true); }} onError={() => markImageFailed(image.url)}
        sx={{ position: 'absolute', ...box, objectFit: 'contain', borderRadius: small ? '3px' : '7px', opacity: done ? 1 : 0, transition: 'opacity .2s' }} />
    </CardFrame>
  );
}

/** size sm: a 44x28 chip with the bank's first letter. fluid: fills its box (credit-card shape). */
export function CardArt({ card, size = 'fluid' }: { card: ArtCard; size?: 'sm' | 'fluid' }) {
  const t = cardTile(card);
  const image = useCardImage(card);
  const small = size === 'sm';
  const inner = { bgcolor: t.bg, color: t.fg, width: '100%', height: '100%', display: 'flex', overflow: 'hidden' };
  const generated = small
    ? <CardFrame small><Box component="span" sx={{ ...inner, borderRadius: '4px', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700 }}>{issuerShort(card.issuer).slice(0, 1)}</Box></CardFrame>
    : (
      <CardFrame>
        <Box component="span" sx={{ ...inner, borderRadius: '7px', flexDirection: 'column', justifyContent: 'space-between', p: '7%', fontSize: 12, lineHeight: 1.25 }}>
          <span>{issuerShort(card.issuer)}</span>
          <strong style={{ fontSize: 14 }}>{artName(card)}</strong>
        </Box>
      </CardFrame>
    );
  return image ? <CardPicture card={card} image={image} small={small} /> : generated;
}

/** Tiny once-per-page credit under card pictures. `children` lets a page add a link such as "Pictures off?". */
export function PictureNote({ children }: { children?: ReactNode }) {
  const on = usePicturesAvailable();
  if (!on) return null;
  return <Typography variant="caption" color="text.secondary" data-picture-note="" sx={{ display: 'block' }}>Card pictures belong to their issuers.{children}</Typography>;
}
