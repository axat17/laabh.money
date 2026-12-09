// A flat card tile (burgundy / cloud / ink) with the bank and card name. Decorative (aria-hidden): always put the name in text nearby.
import { Typography } from 'antd';
import { createContext, useContext, useState, type CSSProperties, type ReactNode } from 'react';
import { imageAlreadyLoaded, markImageFailed, markImageLoaded, useCardImage, usePicturesAvailable } from '../lib/cardImages';
import { useTheme } from '../theme/mode';
import { cardTile } from '../lib/cardStyles';
import { issuerShort, shortName } from '../lib/plain';
import type { Card } from '../lib/schema';

type ArtCard = Pick<Card, 'id' | 'issuer' | 'name' | 'imageHue' | 'network' | 'image'>;
/** "Amex Gold" becomes "Gold" (the bank is printed separately). */
export const artName = (card: Pick<Card, 'name' | 'issuer'>) => {
  const n = shortName(card), bank = issuerShort(card.issuer) + ' ';
  return n.startsWith(bank) && /^[A-Z0-9]/.test(n.slice(bank.length)) ? n.slice(bank.length) : n;
};

/** Set by AnswerPanel: art on the burgundy panel always sits on a white plate. */
export const OnPanelContext = createContext(false);

/** The frame is a plain wrapper (white / #2C2C2E plate, hairline, soft shadow) so it can host either the generated art or a card photo. */
export function CardFrame({ children, small = false }: { children: ReactNode; small?: boolean }) {
  const [mode] = useTheme();
  const onPanel = useContext(OnPanelContext);
  const light = mode === 'light' || onPanel;
  const style: CSSProperties = {
    position: 'relative', display: 'block', flex: 'none', boxSizing: 'border-box', overflow: 'hidden', background: light ? '#FFFFFF' : '#2C2C2E',
    border: `1px solid ${light ? '#D2D2D7' : '#48484A'}`, boxShadow: small ? 'none' : '0 2px 8px rgba(0,0,0,.14)',
    ...(small ? { width: 44, height: 28, borderRadius: 6, padding: 2 } : { width: '100%', aspectRatio: '1.586', borderRadius: 10, padding: '4%' }),
  };
  return <span aria-hidden="true" data-card-frame="" style={style}>{children}</span>;
}

/** The issuer's picture on the white plate: a reserved box (no layout shift), shimmer until loaded, and the generated art if it fails. */
function CardPicture({ card, image, small }: { card: ArtCard; image: { url: string; w: number; h: number }; small: boolean }) {
  const [mode] = useTheme();
  const onPanel = useContext(OnPanelContext);
  const [done, setDone] = useState(() => imageAlreadyLoaded(image.url));
  const dark = mode !== 'light' && !onPanel;
  const box: CSSProperties = small ? { left: 2, top: 2, width: 'calc(100% - 4px)', height: 'calc(100% - 4px)' } : { left: '4%', top: '4%', width: '92%', height: '92%' };
  return (
    <CardFrame small={small}>
      {!done && <span className="pp-shimmer" data-dark={dark ? '' : undefined} style={{ position: 'absolute', ...box, borderRadius: small ? 3 : 7 }} />}
      <img src={image.url} alt={`${shortName(card)} card`} width={image.w} height={image.h} loading="lazy" decoding="async" referrerPolicy="no-referrer" data-card-picture=""
        onLoad={() => { markImageLoaded(image.url); setDone(true); }} onError={() => markImageFailed(image.url)}
        style={{ position: 'absolute', ...box, objectFit: 'contain', borderRadius: small ? 3 : 7, opacity: done ? 1 : 0, transition: 'opacity .2s' }} />
    </CardFrame>
  );
}

/** size sm: a 44x28 chip with the bank's first letter. fluid: fills its box (credit-card shape). */
export function CardArt({ card, size = 'fluid' }: { card: ArtCard; size?: 'sm' | 'fluid' }) {
  const t = cardTile(card);
  const image = useCardImage(card);
  const inner: CSSProperties = { background: t.bg, color: t.fg, width: '100%', height: '100%', display: 'flex', overflow: 'hidden' };
  const small = size === 'sm';
  const generated = small
    ? <CardFrame small><span style={{ ...inner, borderRadius: 4, alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700 }}>{issuerShort(card.issuer).slice(0, 1)}</span></CardFrame>
    : (
    <CardFrame>
      <span style={{ ...inner, borderRadius: 7, flexDirection: 'column', justifyContent: 'space-between', padding: '7%', fontSize: 12, lineHeight: 1.25 }}>
        <span style={{ opacity: .9 }}>{issuerShort(card.issuer)}</span>
        <strong style={{ fontSize: 14 }}>{artName(card)}</strong>
      </span>
    </CardFrame>
  );
  return image ? <CardPicture card={card} image={image} small={small} /> : generated;
}

/** Tiny once-per-page credit under card pictures. `children` lets a page add a link such as "Pictures off?". */
export function PictureNote({ children, style }: { children?: ReactNode; style?: CSSProperties }) {
  const on = usePicturesAvailable();
  if (!on) return null;
  return <Typography.Text type="secondary" data-picture-note="" style={{ fontSize: 11, display: 'block', ...style }}>Card pictures belong to their issuers.{children}</Typography.Text>;
}
