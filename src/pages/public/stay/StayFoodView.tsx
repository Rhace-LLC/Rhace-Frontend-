import { useState } from 'react';
import { Clock, UtensilsCrossed } from 'lucide-react';
import { money } from '@/features/orders/money';
import { lineKey, type useStayCart } from '@/features/stay/cart';
import type { StayCatalog } from '@/services/hotelService.service';
import { cn } from '@/lib/utils';
import * as styles from './styles';
import { AddControl, Chips, EmptyState, Screen } from './ui';

type Cart = ReturnType<typeof useStayCart>;
type Outlet = Extract<StayCatalog['sources'][number], { type: 'outlet' }>;

/** In-room dining: menus of the linked restaurants that deliver to this room. */
const StayFoodView = ({
  catalog,
  cart,
  roomLabel,
}: {
  catalog: StayCatalog;
  cart: Cart;
  roomLabel: string;
}) => {
  const outlets = catalog.sources.filter((s): s is Outlet => s.type === 'outlet');
  const [outletId, setOutletId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const outlet =
    outlets.find((o) => o.vendorLink === outletId) ?? outlets.find((o) => o.open) ?? outlets[0];

  if (!outlet) {
    return (
      <Screen title="Food">
        <EmptyState icon={UtensilsCrossed} title="No room dining yet">
          Hotel services are under Activities.
        </EmptyState>
      </Screen>
    );
  }

  const categories = outlet.categories.filter((c) =>
    outlet.items.some((d) => d.categoryId === c._id)
  );
  const activeCategory = categories.some((c) => c._id === categoryId) ? categoryId : '';
  const dishes = activeCategory
    ? outlet.items.filter((d) => d.categoryId === activeCategory)
    : outlet.items;

  return (
    <Screen title="Food" subtitle={`Delivered to Room ${roomLabel}`}>
      {outlets.length > 1 && (
        <Chips
          label="Restaurant"
          options={outlets.map((o) => ({ value: o.vendorLink, label: o.outletName }))}
          value={outlet.vendorLink}
          onChange={(id) => {
            setOutletId(id);
            setCategoryId('');
          }}
        />
      )}

      <div
        className={cn(
          'rounded-res-md p-4',
          outlet.open ? 'bg-res-brand text-white' : 'bg-slate-200 text-slate-800'
        )}
      >
        <p className="type-res-h3">{outlet.outletName}</p>
        <p className="mt-1 flex items-center gap-1.5 text-sm">
          <Clock className="size-4 shrink-0" />
          {outlet.open
            ? `Open · ${outlet.etaMins}–${outlet.etaMins + 10} min to your room`
            : outlet.reason || 'Closed right now'}
        </p>
      </div>

      {outlet.open && categories.length > 1 && (
        <Chips
          label="Menu section"
          options={[
            { value: '', label: 'All' },
            ...categories.map((c) => ({ value: c._id, label: c.name })),
          ]}
          value={activeCategory}
          onChange={setCategoryId}
        />
      )}

      {outlet.open && dishes.length === 0 && (
        <EmptyState icon={UtensilsCrossed} title="Nothing on the menu yet" />
      )}

      {outlet.open && (
        <ul className="space-y-3">
          {dishes.map((dish) => {
            const line = { itemId: dish._id, vendorLink: outlet.vendorLink };
            const quantity = cart.lines.find((l) => l.key === lineKey(line))?.quantity ?? 0;
            return (
              <li key={dish._id} className={cn(styles.card, 'flex gap-3 p-3')}>
                {dish.images?.[0] && (
                  <img
                    src={dish.images[0]}
                    alt=""
                    loading="lazy"
                    className="size-24 shrink-0 rounded-res-sm object-cover"
                  />
                )}
                <div className="flex min-w-0 flex-1 flex-col">
                  <p className="type-res-h3 text-res-ink">{dish.name}</p>
                  {dish.description && (
                    <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">{dish.description}</p>
                  )}
                  <div className="mt-auto flex items-center justify-between gap-2 pt-2">
                    <p className="text-base font-bold text-res-ink">{money(dish.price)}</p>
                    <AddControl
                      name={dish.name}
                      quantity={quantity}
                      max={dish.maxPerOrder}
                      onAdd={() =>
                        cart.addLine({
                          ...line,
                          name: dish.name,
                          price: dish.price,
                          kind: 'dish',
                          outletName: outlet.outletName,
                        })
                      }
                      onRemove={() => cart.updateQty(lineKey(line), quantity - 1)}
                    />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Screen>
  );
};

export default StayFoodView;
