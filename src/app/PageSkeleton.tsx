/** Placeholder while a page (or the card facts) loads: grey bars, no extra components. */
export function PageSkeleton() {
  const bar = (w: string, h = 14) => <div className="skel" style={{ width: w, height: h }} />;
  return (
    <div role="status" aria-label="Loading" className="flex flex-col gap-3">
      {bar('min(360px,70%)', 28)}{bar('55%')}{bar('100%', 96)}{bar('100%', 96)}
    </div>
  );
}
