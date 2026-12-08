export const focusRing =
  'outline-none focus-visible:ring-2 focus-visible:ring-res-brand focus-visible:ring-offset-2';

export const card = 'rounded-res-md bg-white shadow-res-high';

export const primaryButton = `flex h-11 items-center justify-center gap-1.5 rounded-full bg-res-brand text-sm font-semibold text-white transition-colors hover:bg-res-brand-hover disabled:opacity-50 ${focusRing}`;

export const secondaryButton = `flex h-11 items-center justify-center gap-1.5 rounded-full bg-res-surface text-sm font-semibold text-res-ink disabled:opacity-50 ${focusRing}`;

/** 16px text stops iOS zooming in when a field is focused. */
export const field = `h-12 w-full rounded-res-sm border border-slate-200 bg-white px-4 text-base text-res-ink placeholder:text-slate-500 ${focusRing}`;
