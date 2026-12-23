import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { userService } from '@/services/user.service';

export type VenueVertical = 'hotel' | 'club' | 'restaurant';

/** A staffer belongs to exactly one vendor, so its profile owns the vertical. */
export function verticalForVendorType(vendorType?: string): VenueVertical {
  const normalized = String(vendorType ?? '').toLowerCase();
  if (normalized.includes('hotel')) return 'hotel';
  if (normalized.includes('club')) return 'club';
  return 'restaurant';
}

/** The signed-in staff member's venue type; null until it has loaded. */
export function useManagerVertical(): VenueVertical | null {
  const { staff } = useAuth();
  const [vertical, setVertical] = useState<VenueVertical | null>(null);

  useEffect(() => {
    let cancelled = false;
    const vendorId = staff?.vendor;
    if (!vendorId) {
      setVertical('restaurant');
      return;
    }
    userService
      .getVendor(vendorId)
      .then((res) => {
        if (!cancelled) setVertical(verticalForVendorType(res?.data?.vendorType));
      })
      .catch(() => {
        if (!cancelled) setVertical('restaurant');
      });
    return () => {
      cancelled = true;
    };
  }, [staff?.vendor]);

  return vertical;
}
