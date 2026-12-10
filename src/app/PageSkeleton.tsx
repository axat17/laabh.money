import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';

/** Placeholder while a page (or the card facts) loads. */
export function PageSkeleton() {
  return (
    <Stack spacing={1.5} role="status" aria-label="Loading">
      <Skeleton variant="text" width="min(360px,70%)" height={40} />
      <Skeleton variant="text" width="55%" />
      <Skeleton variant="rounded" height={96} />
      <Skeleton variant="rounded" height={96} />
    </Stack>
  );
}
