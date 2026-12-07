import { cx } from './cx';
/** Grey placeholder shaped like the content that is loading. Size it like the real thing (no layout jump). */
export function Skeleton({ width = '100%', height = 16, radius, circle, className }: { width?: number | string; height?: number | string; radius?: number | string; circle?: boolean; className?: string }) {
  return <span className={cx('ui-skeleton', className)} aria-hidden="true" style={{ width, height, borderRadius: circle ? '50%' : radius }} />;
}
/** Several text lines; the last one shorter. */
export function SkeletonText({ lines = 3 }: { lines?: number }) {
  return <span className="ui-skeleton-text" aria-hidden="true">{Array.from({ length: lines }, (_, i) => <Skeleton key={i} height={12} width={i === lines - 1 ? '60%' : '100%'} />)}</span>;
}
