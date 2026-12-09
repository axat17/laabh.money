import * as React from 'react';
import { cn } from '@/lib/utils';

export function Table({ className, ...props }: React.ComponentProps<'table'>) {
  return <div className="w-full overflow-x-auto"><table className={cn('w-full caption-bottom border-collapse text-sm', className)} {...props} /></div>;
}
export const TableHeader = (p: React.ComponentProps<'thead'>) => <thead {...p} />;
export const TableBody = (p: React.ComponentProps<'tbody'>) => <tbody {...p} />;
export function TableRow({ className, ...props }: React.ComponentProps<'tr'>) {
  return <tr className={cn('border-b last:border-b-0', className)} {...props} />;
}
export function TableHead({ className, ...props }: React.ComponentProps<'th'>) {
  return <th className={cn('h-10 border-b bg-muted/60 px-3 text-start text-xs font-semibold text-foreground', className)} {...props} />;
}
export function TableCell({ className, ...props }: React.ComponentProps<'td'>) {
  return <td className={cn('px-3 py-2.5 align-top', className)} {...props} />;
}
