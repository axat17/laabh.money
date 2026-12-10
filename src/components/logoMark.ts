// PerkPilot brand v5 mark: a flat geometric "P" (stem + round bowl with a D-shaped counter) in ONE colour. No chip, swoosh, gradient or stroke:
// it survives monochrome printing, a 16 px favicon and an app-icon tile. Drawn in a 512 x 512 box (the P's own bounds are x 120..432, y 64..448).
// Single source of truth: src/components/Logo.tsx renders it, scripts/brand/gen.ts writes the SVG / PNG files from it.
export const BLUE = '#2563EB';
export const BLUE_DARK = '#60A5FA';
export const INK = '#0F172A';
export const WHITE = '#FFFFFF';
export const NEAR_BLACK = '#0B0B0C';

/** The P as one even-odd path: outer shape (stem + bowl) and the counter hole. */
export const P_PATH = 'M120 64H300A132 132 0 0 1 300 328H224V448H120ZM224 160V232H300A36 36 0 0 0 300 160Z';
/** Centre of the P's bounds, used to centre it inside a box. */
export const P_CENTER = [276, 256] as const;

/** The mark as SVG elements (no <svg> wrapper) in one colour, for a 512 box. */
export function markElements(fill: string): string {
  return `<path d="${P_PATH}" fill="${fill}" fill-rule="evenodd"/>`;
}
/** Same mark: it is already simple enough for 16 px. */
export const markSimple = markElements;
