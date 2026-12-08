import { cn } from '@/lib/utils';

export const button =
  'type-res-body inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full px-5 font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-res-brand focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50';
export const primaryButton = cn(button, 'bg-res-brand text-white hover:bg-res-brand-hover');
export const quietButton = cn(button, 'bg-res-surface text-res-ink hover:text-res-brand');
