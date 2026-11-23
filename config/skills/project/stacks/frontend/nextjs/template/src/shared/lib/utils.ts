import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

// shadcn's class helper: joins classes, and a later Tailwind class wins over a conflicting one.
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
