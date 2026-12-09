// App-wide constants. Users are never sent to the code repository; "Tell us" uses the in-app form (src/lib/feedback).
export const SITE_NAME = 'PerkPilot';
export const TAGLINE = 'The right card. Right where you are.';
export const STALE_DAYS = 90;

/** Context line for a "Something is wrong" message about a card (≤200 chars). */
export const cardContext = (card: { id: string; lastVerified: string }) => `card ${card.id} (checked ${card.lastVerified})`;
