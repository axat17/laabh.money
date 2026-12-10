// PerkPilot v5 logo: the flat "P" mark (src/components/logoMark.ts) + a plain sans wordmark. One colour each; the mark switches blue/lighter blue with the theme by CSS.
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { BLUE, BLUE_DARK, WHITE, markElements } from './logoMark';

export function LogoMark({ size = 32, tile = false, className }: { size?: number; tile?: boolean; className?: string }) {
  const svg = (inner: string, cls: string) => (
    <svg width={size} height={size} viewBox="0 0 512 512" aria-hidden="true" focusable="false" className={cn('shrink-0', cls)} dangerouslySetInnerHTML={{ __html: inner }} />
  );
  if (tile) {
    const inner = `<rect width="512" height="512" rx="112" fill="${BLUE}"/><g transform="translate(256 256) scale(.74) translate(-276 -256)">${markElements(WHITE)}</g>`;
    return svg(inner, className ?? '');
  }
  return <>{svg(markElements(BLUE), cn('dark:hidden', className))}{svg(markElements(BLUE_DARK), cn('hidden dark:block', className))}</>;
}

/** Full lockup: mark + "PerkPilot". `compact` shows only the mark. */
export function Logo({ compact = false, className, wordmarkClassName }: { compact?: boolean; className?: string; wordmarkClassName?: string }) {
  return (
    <Link to="/" aria-label="PerkPilot home" className={cn('inline-flex items-center gap-2 text-foreground no-underline', className)}>
      <LogoMark size={compact ? 28 : 30} />
      {!compact && <span className={cn('text-xl leading-none font-bold tracking-tight', wordmarkClassName)}>PerkPilot</span>}
    </Link>
  );
}
