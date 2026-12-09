import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** shadcn/ui class helper: join conditional class names, and let the last Tailwind utility win. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
