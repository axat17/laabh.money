import * as React from 'react';
import * as SliderPrimitive from '@radix-ui/react-slider';
import { cn } from '@/lib/utils';

/** One-handle slider. `thumbLabel` names the handle for screen readers; `labelledBy` points at a visible label. */
export function Slider({ className, thumbLabel, labelledBy, ...props }: React.ComponentProps<typeof SliderPrimitive.Root> & { thumbLabel?: string; labelledBy?: string }) {
  return (
    <SliderPrimitive.Root className={cn('relative flex h-11 w-full touch-none items-center select-none data-[disabled]:opacity-50', className)} {...props}>
      <SliderPrimitive.Track className="relative h-2 w-full grow overflow-hidden rounded-full bg-muted">
        <SliderPrimitive.Range className="absolute h-full bg-brand" />
      </SliderPrimitive.Track>
      <SliderPrimitive.Thumb aria-label={thumbLabel} aria-labelledby={labelledBy}
        className="block size-6 cursor-grab rounded-full border-2 border-primary bg-card shadow outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background active:cursor-grabbing" />
    </SliderPrimitive.Root>
  );
}
