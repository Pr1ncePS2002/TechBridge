import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// shadcn convention — merges tailwind classes and dedupes conflicting utilities
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
