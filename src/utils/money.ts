const toAmount = (amount: unknown): number => {
  if (typeof amount === 'number') return Number.isFinite(amount) ? amount : 0;
  if (typeof amount === 'string') {
    const n = Number(amount.replace(/[^\d.-]/g, ''));
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
};

/**
 * The one way the app shows a price: currency symbol plus thousands
 * separators, in a fixed locale so every browser reads it the same way.
 * Whole amounts drop the decimals (₦12,500); fractional ones keep two
 * (₦12,500.50). A currency Intl does not know falls back to "XYZ 12,500".
 */
export function formatPrice(amount: unknown, currency: string | null | undefined = 'NGN'): string {
  const value = toAmount(amount);
  const code = (currency || 'NGN').toUpperCase();
  const digits = Number.isInteger(value) ? 0 : 2;
  const options = { minimumFractionDigits: digits, maximumFractionDigits: digits };
  try {
    return new Intl.NumberFormat('en-NG', {
      style: 'currency',
      currency: code,
      currencyDisplay: 'narrowSymbol',
      ...options,
    }).format(value);
  } catch {
    return `${code} ${value.toLocaleString('en-NG', options)}`;
  }
}

/**
 * Currency-aware money formatting for report screens. `compact` shortens big
 * figures (₦2.4M); pair it with the exact value in a tooltip.
 */
export function formatMoney(
  amount: number | null | undefined,
  currency = 'NGN',
  { compact = false }: { compact?: boolean } = {}
): string {
  const value = Number(amount) || 0;
  const code = (currency || 'NGN').toUpperCase();
  try {
    return new Intl.NumberFormat('en-NG', {
      style: 'currency',
      currency: code,
      currencyDisplay: 'narrowSymbol',
      notation: compact && Math.abs(value) >= 10_000 ? 'compact' : 'standard',
      maximumFractionDigits: compact ? 1 : 2,
      minimumFractionDigits: compact ? 0 : 2,
    }).format(value);
  } catch {
    return `${code} ${value.toLocaleString()}`;
  }
}

/** Compact count, e.g. 12.4K. */
export const formatCount = (value: number | null | undefined) =>
  new Intl.NumberFormat('en-NG', {
    notation: (Number(value) || 0) >= 10_000 ? 'compact' : 'standard',
  }).format(Number(value) || 0);
