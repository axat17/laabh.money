import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const alertVariants = cva('relative flex w-full gap-3 rounded-xl border p-4 text-sm', {
  variants: {
    variant: {
      info: 'border-border bg-info-soft text-foreground',
      success: 'border-success/40 bg-success-soft text-foreground',
      warning: 'border-warning/40 bg-warning-soft text-foreground',
      destructive: 'border-destructive/40 bg-destructive-soft text-foreground',
    },
  },
  defaultVariants: { variant: 'info' },
});
export function Alert({ className, variant, ...props }: React.ComponentProps<'div'> & VariantProps<typeof alertVariants>) {
  return <div className={cn(alertVariants({ variant }), className)} {...props} />;
}
export function AlertTitle({ className, ...props }: React.ComponentProps<'div'>) {
  return <div className={cn('font-semibold leading-5', className)} {...props} />;
}
export function AlertDescription({ className, ...props }: React.ComponentProps<'div'>) {
  return <div className={cn('text-muted-foreground [&_ul]:m-0', className)} {...props} />;
}
