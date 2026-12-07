import { Skeleton, SkeletonText } from '../ui/Skeleton';
/** Placeholder shaped like a typical page (title, one line, a few blocks) while code or data loads. */
export function PageSkeleton() {
  return (
    <div className="page-skeleton" role="status" aria-label="Loading">
      <Skeleton width="55%" height={36} radius={10} />
      <div style={{ maxWidth: 520, marginTop: 12 }}><SkeletonText lines={2} /></div>
      <div className="ps-grid">
        <Skeleton height={180} radius={20} />
        <Skeleton height={180} radius={20} />
      </div>
      <Skeleton height={120} radius={20} />
    </div>
  );
}
