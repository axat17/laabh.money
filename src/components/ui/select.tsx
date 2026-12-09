import * as React from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { fieldClass } from './input';

/** shadcn-style Select built on a native <select>: the phone's own picker, full keyboard and screen-reader support, no extra JS. */
export function NativeSelect({ className, wrapperClassName, wrapperStyle, children, ...props }: React.ComponentProps<'select'> & { wrapperClassName?: string; wrapperStyle?: React.CSSProperties }) {
  return (
    <div className={cn('relative inline-block w-full', wrapperClassName)} style={wrapperStyle}>
      <select className={cn(fieldClass, 'h-11 cursor-pointer appearance-none pe-9', className)} {...props}>{children}</select>
      <ChevronDown aria-hidden="true" size={16} className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
    </div>
  );
}
