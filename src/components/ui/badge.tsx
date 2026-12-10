import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

export const badgeVariants = cva('inline-flex w-fit items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium leading-5 [&_svg]:shrink-0', {
  variants: {
    variant: {
      default: 'border-border bg-secondary text-secondary-foreground',
      success: 'border-transparent bg-success-soft text-success',
      warning: 'border-transparent bg-warning-soft text-warning',
      info: 'border-transparent bg-info-soft text-brand-text',
      outline: 'border-input text-foreground',
      destructive: 'border-transparent bg-destructive-soft text-destructive',
    },
  },
  defaultVariants: { variant: 'default' },
});

export function Badge({ className, variant, ...props }: React.ComponentProps<'span'> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
