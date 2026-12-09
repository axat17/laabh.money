// Tiny fixed-row-height virtual list: renders only the rows in view (+ overscan), so 3,000+ stores stay fast.
import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from 'react';

export interface VirtualListHandle { scrollToIndex: (i: number) => void; element: HTMLDivElement | null }
export interface VirtualListProps<T> extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  items: readonly T[];
  rowHeight: number;
  /** Max height of the scroll box in px (rows beyond scroll). */
  maxHeight: number;
  overscan?: number;
  renderRow: (item: T, index: number, style: CSSProperties) => ReactNode;
}

/** Visible window for a scroll position. Pure (tested). */
export function windowFor(count: number, rowHeight: number, viewport: number, scrollTop: number, overscan = 4) {
  const first = Math.max(0, Math.floor(scrollTop / rowHeight) - overscan);
  const last = Math.min(count, Math.ceil((scrollTop + viewport) / rowHeight) + overscan);
  return { first, last, total: count * rowHeight };
}

function VirtualListInner<T>({ items, rowHeight, maxHeight, overscan = 4, renderRow, style, ...rest }: VirtualListProps<T>, ref: React.Ref<VirtualListHandle>) {
  const box = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState(0);
  const height = Math.min(maxHeight, items.length * rowHeight);
  useEffect(() => { if (box.current && box.current.scrollTop > items.length * rowHeight) { box.current.scrollTop = 0; setTop(0); } }, [items.length, rowHeight]);
  useImperativeHandle(ref, () => ({
    element: box.current,
    scrollToIndex: (i: number) => {
      const el = box.current; if (!el) return;
      const y = i * rowHeight;
      if (y < el.scrollTop) el.scrollTop = y;
      else if (y + rowHeight > el.scrollTop + el.clientHeight) el.scrollTop = y + rowHeight - el.clientHeight;
    },
  }), [rowHeight]);
  const w = windowFor(items.length, rowHeight, height || maxHeight, top, overscan);
  const rows: ReactNode[] = [];
  for (let i = w.first; i < w.last; i++) rows.push(renderRow(items[i], i, { position: 'absolute', top: i * rowHeight, left: 0, right: 0, height: rowHeight }));
  return (
    <div ref={box} {...rest} style={{ ...style, maxHeight, height, overflowY: items.length * rowHeight > maxHeight ? 'auto' : 'hidden', position: 'relative' }}
      onScroll={e => setTop((e.target as HTMLDivElement).scrollTop)}>
      <div style={{ height: w.total, position: 'relative' }}>{rows}</div>
    </div>
  );
}
export const VirtualList = forwardRef(VirtualListInner) as <T>(p: VirtualListProps<T> & { ref?: React.Ref<VirtualListHandle> }) => ReturnType<typeof VirtualListInner>;
