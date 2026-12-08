import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Hotel,
  Hourglass,
  Martini,
  Store,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react';
import type { AdminVendorDto } from '@/services/admin.service';

/**
 * Where a business is, in plain words. Worked out from what it has actually
 * done: the stored `status` stays "pending" because nothing updates it, so it
 * only counts when someone has deliberately suspended or rejected a business.
 */
export type StageId = 'ready' | 'noBank' | 'setup' | 'blocked';

export const STAGES: Record<
  StageId,
  { label: string; meaning: string; icon: LucideIcon; tone: string }
> = {
  ready: {
    label: 'Ready',
    meaning: 'Set up and able to receive money',
    icon: CheckCircle2,
    tone: 'bg-emerald-50 text-emerald-800',
  },
  noBank: {
    label: 'No bank account',
    meaning: 'Cannot be paid online until one is added',
    icon: AlertTriangle,
    tone: 'bg-amber-50 text-amber-800',
  },
  setup: {
    label: 'Setup not finished',
    meaning: 'Signed up but has not completed their profile',
    icon: Hourglass,
    tone: 'bg-slate-100 text-slate-700',
  },
  blocked: {
    label: 'Suspended',
    meaning: 'Marked as suspended or rejected',
    icon: Ban,
    tone: 'bg-red-50 text-red-800',
  },
};

export function stageOf(vendor: AdminVendorDto): StageId {
  if (vendor.status === 'suspended' || vendor.status === 'rejected') return 'blocked';
  if (!vendor.isOnboarded) return 'setup';
  return vendor.bank ? 'ready' : 'noBank';
}

export const TYPES: Record<string, { label: string; plural: string; icon: LucideIcon }> = {
  hotel: { label: 'Hotel', plural: 'Hotels', icon: Hotel },
  restaurant: { label: 'Restaurant', plural: 'Restaurants', icon: UtensilsCrossed },
  club: { label: 'Club', plural: 'Clubs', icon: Martini },
};

export const typeOf = (vendor: AdminVendorDto) =>
  TYPES[vendor.vendorType ?? ''] ?? { label: 'Type not chosen', plural: '', icon: Store };

export const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;

/** A cell starting like a formula would run when the file is opened in Excel. */
const cell = (value: string | number) => {
  const text = String(value);
  const safe = /^[=@]|^[+-](?!\d)/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
};

export function toCsv(vendors: AdminVendorDto[], joined: (v: AdminVendorDto) => string): string {
  const head = ['Business', 'Type', 'Status', 'Email', 'Phone', 'Address', 'Bookings', 'Orders'];
  const rows = vendors.map((v) => [
    v.businessName,
    typeOf(v).label,
    STAGES[stageOf(v)].label,
    v.email,
    v.phone,
    v.address,
    v.bookings,
    v.orders,
    joined(v),
  ]);
  return [[...head, 'Joined'], ...rows].map((row) => row.map(cell).join(',')).join('\r\n');
}
