import type { StockItemKind } from '@/services/stock.service';
import type { OrderItemType } from '@/features/orders/types';

export interface StationConfig {
  key: 'kitchen' | 'bar' | 'cellar';
  role: string;
  title: string;
  itemTypes: OrderItemType[];
  stock: StockItemKind[];
  addOnAlert?: boolean;
  /** Whether this station claims tables. A kitchen cooks; it does not cover a floor. */
  stations?: boolean;
}

export const STATION_CONFIGS: StationConfig[] = [
  { key: 'kitchen', role: 'chef', title: 'Kitchen Display', itemTypes: ['dish'], stock: ['dish'], stations: false },
  { key: 'bar', role: 'bartender', title: 'Bar Tickets', itemTypes: ['drink', 'bottle_set'], stock: ['drink'], stations: true },
  {
    key: 'cellar',
    role: 'bar_staff',
    title: 'Cellar Dispatch',
    itemTypes: ['bottle_set', 'drink'],
    stock: ['drink'],
    addOnAlert: true,
    stations: true,
  },
];

