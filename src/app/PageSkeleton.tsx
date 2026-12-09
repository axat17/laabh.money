import { Flex } from 'antd';

/** Placeholder while a page (or the card facts) loads: grey bars, no extra components. */
export function PageSkeleton() {
  const bar = (w: string, h = 14) => <div className="skel" style={{ width: w, height: h }} />;
  return (
    <Flex vertical gap={12} role="status" aria-label="Loading">
      {bar('min(360px,70%)', 28)}{bar('55%')}{bar('100%', 96)}{bar('100%', 96)}
    </Flex>
  );
}
