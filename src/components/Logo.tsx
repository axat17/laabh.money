// PerkPilot v4 logo: the card-P mark (flat vector, src/components/logoMark.ts) + the wordmark.
// Light: "Perk" navy + "Pilot" dark gold. Dark: ivory + champagne. The mark switches with the theme by CSS (no flash, no JS).
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { DARK, LIGHT, NAVY, markElements } from './logoMark';

export function LogoMark({ size = 32, tile = false, className }: { size?: number; tile?: boolean; className?: string }) {
  const svg = (inner: string, cls: string) => (
    <svg width={size} height={size} viewBox="0 0 512 512" aria-hidden="true" focusable="false" className={cn('shrink-0', cls)} dangerouslySetInnerHTML={{ __html: inner }} />
  );
  if (tile) {
    const inner = `<rect width="512" height="512" rx="112" fill="${NAVY}"/><g transform="translate(256 256) scale(.74) translate(-266 -274)">${markElements(DARK)}</g>`;
    return svg(inner, className ?? '');
  }
  return <>{svg(markElements(LIGHT), cn('dark:hidden', className))}{svg(markElements(DARK), cn('hidden dark:block', className))}</>;
}

/** Full lockup: mark + "PerkPilot". `compact` shows only the mark. */
export function Logo({ compact = false, className, wordmarkClassName }: { compact?: boolean; className?: string; wordmarkClassName?: string }) {
  return (
    <Link to="/" aria-label="PerkPilot home" className={cn('inline-flex items-center gap-2 text-foreground no-underline', className)}>
      <LogoMark size={compact ? 32 : 36} />
      {!compact && <span className={cn('text-[22px] leading-none font-bold tracking-tight', wordmarkClassName)}>Perk<span className="text-gold-text">Pilot</span></span>}
    </Link>
  );
}
