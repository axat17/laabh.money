import { Skeleton, Stack } from '../ui';

/** Placeholder while a page (or the card facts) loads. */
export function PageSkeleton() {
  return (
    <Stack spacing={1.5} role="status" aria-label="Loading">
      <Skeleton width="min(360px,70%)" height={40} />
      <Skeleton width="55%" />
      <Skeleton height={96} />
      <Skeleton height={96} />
    </Stack>
  );
}
