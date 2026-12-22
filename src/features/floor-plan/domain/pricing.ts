import { formatPrice } from '@/utils/money';
import type { InventoryBlueprint } from './types';

/**
 * Pricing view-model for the blueprint card and reserve UI.
 *
 * - rooms carry a nightly `price`;
 * - tables carry no price, only an optional `minimumDeposit` (0 = free reservation)
 *   that is credited against the guest's bill at the venue.
 *
 * `currency` is the listing's own currency, so every label shows the right symbol.
 */
export type BlueprintPricing =
  | { mode: 'room'; price: number; per: 'night'; currency: string }
  | { mode: 'table'; minimumDeposit: number; isFree: boolean; currency: string };

export function getBlueprintPricing(blueprint: InventoryBlueprint): BlueprintPricing {
  const currency = blueprint.currency || 'NGN';
  if (blueprint.vertical === 'hotel') {
    return { mode: 'room', price: Math.max(0, blueprint.basePrice ?? 0), per: 'night', currency };
  }
  const minimumDeposit = Math.max(0, blueprint.minimumDeposit ?? 0);
  return { mode: 'table', minimumDeposit, isFree: minimumDeposit === 0, currency };
}

/** One-line label used across cards, lists and toolbars. */
export function formatBlueprintPricing(pricing: BlueprintPricing): string {
  if (pricing.mode === 'room') return `${formatPrice(pricing.price, pricing.currency)} /night`;
  return pricing.isFree
    ? 'Free'
    : `${formatPrice(pricing.minimumDeposit, pricing.currency)} deposit`;
}
