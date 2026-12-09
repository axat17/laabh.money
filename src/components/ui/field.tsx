import * as React from 'react';
import { cn } from '@/lib/utils';
import { Label } from './label';

/** A form row: visible label, the control, a hint and a plain-language error (announced when it appears). */
export function Field({ id, label, hint, error, className, children }: { id: string; label?: React.ReactNode; hint?: React.ReactNode; error?: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && <Label htmlFor={id}>{label}</Label>}
      {children}
      {error && <p id={`${id}-error`} role="alert" className="text-sm font-medium text-destructive">{error}</p>}
      {hint && <div id={`${id}-hint`} className="text-sm text-muted-foreground">{hint}</div>}
    </div>
  );
}
