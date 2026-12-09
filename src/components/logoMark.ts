// PerkPilot brand v4 mark, drawn as flat vector paths in a 512 x 512 box (no gradients, no strokes that depend on scale, crisp at 16 px).
// A "P" whose bowl is a card (gold EMV chip + 4-point star), a gold swoosh with an arrow, and a pencil tip under the stem.
// Single source of truth: src/components/Logo.tsx renders it, scripts/brand/gen.ts writes the SVG / PNG files from it.
export const NAVY = '#0B1B3B';
export const IVORY = '#F9F5E8';
export const GOLD = '#D7B57E';
export const GOLD_TEXT = '#7D5F25';

/** The P (stem + card-shaped bowl). */
export const P_BODY = 'M104 64H334C402 64 448 108 448 173C448 238 402 282 334 282H224V384H104Z';
/** Gold pencil cone under the stem, and its graphite point. */
export const PENCIL = 'M104 384H224L164 486Z';
export const GRAPHITE = 'M144 452H184L164 486Z';
/** Card chip (gold) and the thin lines that make it read as an EMV chip. */
export const CHIP = 'M146 106H230A12 12 0 0 1 242 118V158A12 12 0 0 1 230 170H146A12 12 0 0 1 134 158V118A12 12 0 0 1 146 106Z';
export const CHIP_LINES = 'M134 126H242M134 150H242M188 106V170';
/** 4-point star. */
export const STAR = 'M352 108Q360 142 394 150Q360 158 352 192Q344 158 310 150Q344 142 352 108Z';
/** Swoosh (a thin crescent) and the arrowhead at its end. */
export const SWOOSH = 'M40 296C150 372 360 352 452 178C372 314 190 330 40 296Z';
export const ARROW = 'M492 62L410 98L438 122L468 176Z';

export interface MarkColors { body: string; accent: string; star: string; line: string; ring?: string }
export const LIGHT: MarkColors = { body: NAVY, accent: GOLD, star: IVORY, line: NAVY };
/** On dark / on a navy tile: ivory P, champagne accents. */
export const DARK: MarkColors = { body: IVORY, accent: GOLD, star: NAVY, line: NAVY, ring: NAVY };

/** The mark as SVG elements (no <svg> wrapper), for a 512 box. */
export function markElements(c: MarkColors): string {
  const ring = c.ring ? ` stroke="${c.ring}" stroke-width="10" stroke-linejoin="round" paint-order="stroke"` : '';
  return [
    `<path d="${P_BODY}" fill="${c.body}"/>`,
    `<path d="${PENCIL}" fill="${c.accent}"/>`,
    `<path d="${GRAPHITE}" fill="${c.line}"/>`,
    `<path d="${CHIP}" fill="${c.accent}"/>`,
    `<path d="${CHIP_LINES}" fill="none" stroke="${c.line}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`,
    `<path d="${STAR}" fill="${c.star}"/>`,
    `<path d="${SWOOSH}" fill="${c.accent}"${ring}/>`,
    `<path d="${ARROW}" fill="${c.accent}"${ring}/>`,
  ].join('');
}

/** The mark without the chip and star: for sizes below ~32 px (favicon), where those details would turn to mush. */
export function markSimple(c: MarkColors): string {
  const ring = c.ring ? ` stroke="${c.ring}" stroke-width="14" stroke-linejoin="round" paint-order="stroke"` : '';
  return [
    `<path d="${P_BODY}" fill="${c.body}"/>`,
    `<path d="${PENCIL}" fill="${c.accent}"/>`,
    `<path d="${SWOOSH}" fill="${c.accent}"${ring}/>`,
    `<path d="${ARROW}" fill="${c.accent}"${ring}/>`,
  ].join('');
}
