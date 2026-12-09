// A flat card tile (burgundy / cloud / ink) with the bank and card name. Decorative (aria-hidden): always put the name in text nearby.
import { createContext, useContext, type CSSProperties, type ReactNode } from 'react';
import { useTheme } from '../theme/mode';
import { cardTile } from '../lib/cardStyles';
import { issuerShort, shortName } from '../lib/plain';
import type { Card } from '../lib/schema';

type ArtCard = Pick<Card, 'id' | 'issuer' | 'name' | 'imageHue' | 'network'>;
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
    display: 'block', flex: 'none', boxSizing: 'border-box', overflow: 'hidden', background: light ? '#FFFFFF' : '#2C2C2E',
    border: `1px solid ${light ? '#D2D2D7' : '#48484A'}`, boxShadow: small ? 'none' : '0 2px 8px rgba(0,0,0,.14)',
    ...(small ? { width: 44, height: 28, borderRadius: 6, padding: 2 } : { width: '100%', aspectRatio: '1.586', borderRadius: 10, padding: '4%' }),
  };
  return <span aria-hidden="true" style={style}>{children}</span>;
}

/** size sm: a 44x28 chip with the bank's first letter. fluid: fills its box (credit-card shape). */
export function CardArt({ card, size = 'fluid' }: { card: ArtCard; size?: 'sm' | 'fluid' }) {
  const t = cardTile(card);
  const inner: CSSProperties = { background: t.bg, color: t.fg, width: '100%', height: '100%', display: 'flex', overflow: 'hidden' };
  if (size === 'sm') return <CardFrame small><span style={{ ...inner, borderRadius: 4, alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700 }}>{issuerShort(card.issuer).slice(0, 1)}</span></CardFrame>;
  return (
    <CardFrame>
      <span style={{ ...inner, borderRadius: 7, flexDirection: 'column', justifyContent: 'space-between', padding: '7%', fontSize: 12, lineHeight: 1.25 }}>
        <span style={{ opacity: .9 }}>{issuerShort(card.issuer)}</span>
        <strong style={{ fontSize: 14 }}>{artName(card)}</strong>
      </span>
    </CardFrame>
  );
}
