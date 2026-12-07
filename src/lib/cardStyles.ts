// Card art v3 (docs/DESIGN-SYSTEM.md §3): hand-tuned looks for popular cards, plus a fallback from `imageHue`.
// Colors here are decorative card finishes (the only raw colors allowed outside src/styles/tokens.css). No real logos.
import type { Card } from './schema';

export type Finish = 'metal' | 'plastic' | 'matte';
export interface CardStyle {
  /** CSS background (layered gradients). */
  bg: string;
  /** Text/mark color on the card. */
  ink: 'light' | 'dark';
  finish: Finish;
  chip: 'gold' | 'silver';
  /** Optional decorative pattern layered on top. */
  pattern?: 'lines' | 'waves' | 'rings' | 'grid';
}

const metal = (a: string, b: string, c: string) => `linear-gradient(125deg, ${a} 0%, ${b} 46%, ${c} 100%)`;
const plastic = (a: string, b: string) => `linear-gradient(135deg, ${a} 0%, ${b} 100%)`;

export const CARD_STYLES: Record<string, CardStyle> = {
  // American Express
  'amex-platinum': { bg: metal('#E9ECF1', '#B9BFC9', '#8C939F'), ink: 'dark', finish: 'metal', chip: 'silver', pattern: 'lines' },
  'amex-gold': { bg: metal('#F3D88E', '#D4AA4F', '#9C7426'), ink: 'dark', finish: 'metal', chip: 'gold', pattern: 'lines' },
  'amex-green': { bg: metal('#5E9C7E', '#2F6E52', '#1A4535'), ink: 'light', finish: 'plastic', chip: 'gold', pattern: 'lines' },
  'amex-blue-cash-preferred': { bg: plastic('#6FA8DC', '#2B5F99'), ink: 'light', finish: 'plastic', chip: 'silver', pattern: 'waves' },
  'amex-blue-cash-everyday': { bg: plastic('#8EC5F0', '#3D7CC2'), ink: 'light', finish: 'plastic', chip: 'silver', pattern: 'waves' },
  'amex-delta-gold': { bg: metal('#E8CB7A', '#C29A45', '#7E5E21'), ink: 'dark', finish: 'metal', chip: 'gold' },
  'amex-delta-platinum': { bg: metal('#DDE1E8', '#A8AFBB', '#6F7785'), ink: 'dark', finish: 'metal', chip: 'silver' },
  'amex-delta-reserve': { bg: metal('#4A505C', '#2A2E36', '#121418'), ink: 'light', finish: 'metal', chip: 'silver', pattern: 'lines' },
  'amex-hilton-surpass': { bg: plastic('#2F4E86', '#16264A'), ink: 'light', finish: 'plastic', chip: 'silver', pattern: 'rings' },
  'amex-hilton-aspire': { bg: metal('#2B3F6B', '#1A2747', '#0B1226'), ink: 'light', finish: 'metal', chip: 'gold', pattern: 'rings' },
  'amex-marriott-brilliant': { bg: metal('#4B4F57', '#25282E', '#0E0F12'), ink: 'light', finish: 'metal', chip: 'gold' },
  // Chase
  'chase-sapphire-preferred': { bg: plastic('#1F5FAF', '#0C2D63'), ink: 'light', finish: 'plastic', chip: 'silver', pattern: 'waves' },
  'chase-sapphire-reserve': { bg: metal('#24365C', '#14203A', '#070C18'), ink: 'light', finish: 'metal', chip: 'silver', pattern: 'lines' },
  'chase-freedom-unlimited': { bg: plastic('#4FA3E0', '#1E6BB8'), ink: 'light', finish: 'plastic', chip: 'silver', pattern: 'waves' },
  'chase-freedom-flex': { bg: plastic('#3A8FD6', '#163F86'), ink: 'light', finish: 'plastic', chip: 'silver', pattern: 'grid' },
  'chase-united-explorer': { bg: plastic('#2E6FC4', '#123A7A'), ink: 'light', finish: 'plastic', chip: 'silver' },
  'chase-world-of-hyatt': { bg: plastic('#F4F1EA', '#D9D2C3'), ink: 'dark', finish: 'matte', chip: 'gold' },
  'chase-southwest-plus': { bg: plastic('#2C55B8', '#13286B'), ink: 'light', finish: 'plastic', chip: 'silver' },
  // Capital One
  'capital-one-venture-x': { bg: metal('#3A3D44', '#1C1E23', '#08090B'), ink: 'light', finish: 'metal', chip: 'silver', pattern: 'lines' },
  'capital-one-venture': { bg: plastic('#2A4268', '#0F1E38'), ink: 'light', finish: 'plastic', chip: 'silver' },
  'capital-one-savorone': { bg: plastic('#C2603A', '#7A2E1A'), ink: 'light', finish: 'plastic', chip: 'gold', pattern: 'rings' },
  'capital-one-quicksilver': { bg: metal('#E6E9EE', '#B8BEC8', '#8A919D'), ink: 'dark', finish: 'metal', chip: 'silver' },
  // Citi
  'citi-strata-premier': { bg: plastic('#1F3B73', '#0B1A3C'), ink: 'light', finish: 'plastic', chip: 'silver', pattern: 'grid' },
  'citi-double-cash': { bg: plastic('#2BA3A3', '#0E5E6E'), ink: 'light', finish: 'plastic', chip: 'silver', pattern: 'waves' },
  'citi-custom-cash': { bg: plastic('#5AC1B5', '#1F7F86'), ink: 'light', finish: 'plastic', chip: 'silver' },
  'citi-costco-anywhere': { bg: metal('#D7DBE1', '#9EA6B2', '#68707D'), ink: 'dark', finish: 'metal', chip: 'silver' },
  // Discover
  'discover-it-cash-back': { bg: plastic('#F7A04A', '#E0601A'), ink: 'light', finish: 'plastic', chip: 'gold', pattern: 'waves' },
  'discover-it-miles': { bg: plastic('#2B6CB0', '#123C6E'), ink: 'light', finish: 'plastic', chip: 'gold', pattern: 'waves' },
  // Others
  'wells-fargo-active-cash': { bg: plastic('#B3243A', '#6A0F22'), ink: 'light', finish: 'plastic', chip: 'gold' },
  'wells-fargo-autograph': { bg: plastic('#2B2F3A', '#0F1218'), ink: 'light', finish: 'matte', chip: 'gold', pattern: 'grid' },
  'boa-customized-cash': { bg: plastic('#C8102E', '#7A0A1C'), ink: 'light', finish: 'plastic', chip: 'silver' },
  'boa-premium-rewards': { bg: metal('#3A3F4A', '#1E2129', '#0A0B0F'), ink: 'light', finish: 'metal', chip: 'gold' },
  'apple-card': { bg: metal('#FBFBFC', '#E9EAED', '#C9CCD3'), ink: 'dark', finish: 'metal', chip: 'silver' },
  'bilt-blue': { bg: plastic('#1F2A44', '#0A0F1C'), ink: 'light', finish: 'matte', chip: 'silver', pattern: 'grid' },
  'bilt-palladium': { bg: metal('#C9CDD4', '#8E949E', '#5C626C'), ink: 'dark', finish: 'metal', chip: 'silver', pattern: 'grid' },
  'amazon-prime-visa': { bg: plastic('#2C3E50', '#121B26'), ink: 'light', finish: 'plastic', chip: 'silver', pattern: 'waves' },
  'robinhood-gold-card': { bg: metal('#F2D27A', '#C9A13F', '#8A6A1E'), ink: 'dark', finish: 'metal', chip: 'gold', pattern: 'lines' },
};

/** Stable hue for a card without one (from its bank name). */
export const hueFor = (card: Pick<Card, 'issuer' | 'imageHue'>) =>
  card.imageHue ?? (card.issuer.split('').reduce((a, c) => a + c.charCodeAt(0), 0) * 7) % 360;

/** Generated look from a hue: rich two-stop gradient, light text. */
export function hueStyle(h: number): CardStyle {
  const h2 = (h + 28) % 360;
  return { bg: `linear-gradient(135deg, hsl(${h} 62% 44%) 0%, hsl(${h2} 66% 22%) 100%)`, ink: 'light', finish: 'plastic', chip: 'gold' };
}

/** The look for any card: hand-tuned if we have one, else generated from its hue. */
export function cardStyle(card: Pick<Card, 'id' | 'issuer' | 'imageHue'>): CardStyle {
  return CARD_STYLES[card.id] ?? hueStyle(hueFor(card));
}
