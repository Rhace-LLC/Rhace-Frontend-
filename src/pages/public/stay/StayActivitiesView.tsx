import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { format } from 'date-fns';
import { Bike, CalendarClock } from 'lucide-react';
import { priceLabel } from '@/features/orders/money';
import { lineKey, type useStayCart } from '@/features/stay/cart';
import type { ServiceKind, SlotDto, StayCatalog } from '@/services/hotelService.service';
import { guestStayApi } from '@/services/stay.service';
import { cn } from '@/lib/utils';
import * as styles from './styles';
import { AddControl, Chips, EmptyState, Screen, Skeletons } from './ui';
import { formatDayMonth, formatTime } from '@/utils/dateTime';

type Cart = ReturnType<typeof useStayCart>;
type Hotel = Extract<StayCatalog['sources'][number], { type: 'hotel' }>;
type Item = Hotel['items'][number];

const KIND_LABEL: Record<ServiceKind, string> = {
  experience: 'Experiences',
  amenity: 'Amenities',
};

/** Hotel activities: bookable experiences and orderable amenities, kept apart. */
const StayActivitiesView = ({ catalog, cart }: { catalog: StayCatalog; cart: Cart }) => {
  const hotel = catalog.sources.find((s): s is Hotel => s.type === 'hotel');
  const kinds = (['experience', 'amenity'] as const).filter((k) =>
    hotel?.items.some((i) => i.kind === k)
  );
  const [chosenKind, setKind] = useState<ServiceKind>('experience');
  const [categoryId, setCategoryId] = useState('');

  if (!hotel || kinds.length === 0) {
    return (
      <Screen title="Activities">
        <EmptyState icon={Bike} title="No services right now">
          Please ask at the front desk.
        </EmptyState>
      </Screen>
    );
  }

  const kind = kinds.includes(chosenKind) ? chosenKind : kinds[0];
  const ofKind = hotel.items.filter((i) => i.kind === kind);
  const categories = hotel.categories.filter((c) => ofKind.some((i) => i.categoryId === c._id));
  const activeCategory = categories.some((c) => c._id === categoryId) ? categoryId : '';
  const items = activeCategory ? ofKind.filter((i) => i.categoryId === activeCategory) : ofKind;

  return (
    <Screen title="Activities" subtitle="From your hotel">
      {kinds.length > 1 && (
        <div
          role="group"
          aria-label="Type of service"
          className="grid grid-cols-2 gap-1 rounded-full bg-white p-1 shadow-res-high"
        >
          {kinds.map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={kind === k}
              onClick={() => {
                setKind(k);
                setCategoryId('');
              }}
              className={cn(
                'h-11 rounded-full text-sm font-semibold',
                styles.focusRing,
                kind === k ? 'bg-res-ink text-white' : 'text-slate-600'
              )}
            >
              {KIND_LABEL[k]}
            </button>
          ))}
        </div>
      )}

      {categories.length > 1 && (
        <Chips
          label="Category"
          options={[
            { value: '', label: 'All' },
            ...categories.map((c) => ({ value: c._id, label: c.name })),
          ]}
          value={activeCategory}
          onChange={setCategoryId}
        />
      )}

      <ul className="space-y-3">
        {items.map((item) =>
          item.kind === 'experience' ? (
            <ExperienceCard key={item._id} item={item} cart={cart} />
          ) : (
            <AmenityCard key={item._id} item={item} cart={cart} />
          )
        )}
      </ul>
    </Screen>
  );
};

const ItemText = ({ item }: { item: Item }) => (
  <div className="flex gap-3">
    {item.images?.[0] && (
      <img
        src={item.images[0]}
        alt=""
        loading="lazy"
        className="size-20 shrink-0 rounded-res-sm object-cover"
      />
    )}
    <div className="min-w-0 flex-1">
      <p className="type-res-h3 text-res-ink">{item.name}</p>
      {item.description && (
        <p className="mt-0.5 line-clamp-3 text-xs text-slate-600">{item.description}</p>
      )}
      <p className="mt-1 text-base font-bold text-res-ink">{priceLabel(item.price)}</p>
    </div>
  </div>
);

const AmenityCard = ({ item, cart }: { item: Item; cart: Cart }) => {
  const key = lineKey({ itemId: item._id });
  const quantity = cart.lines.find((l) => l.key === key)?.quantity ?? 0;
  return (
    <li className={cn(styles.card, 'p-3')}>
      <ItemText item={item} />
      <div className="mt-2 flex justify-end">
        <AddControl
          name={item.name}
          quantity={quantity}
          max={item.maxPerOrder}
          onAdd={() =>
            cart.addLine({ itemId: item._id, name: item.name, price: item.price, kind: 'amenity' })
          }
          onRemove={() => cart.updateQty(key, quantity - 1)}
        />
      </div>
    </li>
  );
};

const ExperienceCard = ({ item, cart }: { item: Item; cart: Cart }) => {
  const today = format(new Date(), 'yyyy-MM-dd');
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(today);
  const [slots, setSlots] = useState<SlotDto[]>([]);
  const [loading, setLoading] = useState(false);
  const booked = cart.lines.filter((l) => l.itemId === item._id).length;

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    guestStayApi
      .slots(item._id, date)
      .then((rows) => !cancelled && setSlots(rows))
      .catch(() => {
        if (cancelled) return;
        setSlots([]);
        toast.error('Could not load times.');
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [open, date, item._id]);

  return (
    <li className={cn(styles.card, 'p-3')}>
      <ItemText item={item} />
      <div className="mt-2 flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-res-brand">
          {booked > 0 && `${booked} time${booked === 1 ? '' : 's'} in your cart`}
        </p>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-label={`${open ? 'Close times for' : 'Pick a time for'} ${item.name}`}
          className={cn(open ? styles.secondaryButton : styles.primaryButton, 'px-5')}
        >
          <CalendarClock className="size-4" />
          {open ? 'Close' : 'Pick a time'}
        </button>
      </div>

      {open && (
        <div className="mt-3 rounded-res-sm bg-res-surface p-3">
          <label className="block text-xs font-semibold text-slate-700">
            Date
            <input
              type="date"
              min={today}
              value={date}
              onChange={(e) => e.target.value && setDate(e.target.value)}
              className={cn(styles.field, 'mt-1')}
            />
          </label>
          {loading ? (
            <div className="mt-2">
              <Skeletons label="Loading times" />
            </div>
          ) : slots.length === 0 ? (
            <p className="py-4 text-center text-sm text-slate-600">No open times on this day.</p>
          ) : (
            <div className="mt-3 grid grid-cols-3 gap-2">
              {slots.map((slot) => (
                <button
                  key={slot.start}
                  type="button"
                  disabled={slot.remaining <= 0}
                  onClick={() => {
                    cart.addLine({
                      itemId: item._id,
                      name: `${item.name} · ${formatDayMonth(slot.start)}, ${formatTime(slot.start)}`,
                      price: item.price,
                      kind: 'experience',
                      serviceStart: slot.start,
                    });
                    setOpen(false);
                    toast.success('Added to cart');
                  }}
                  className={cn(
                    'min-h-12 rounded-res-sm bg-white px-1 py-1.5 text-sm font-semibold text-res-ink disabled:opacity-40',
                    styles.focusRing
                  )}
                >
                  {formatTime(slot.start)}
                  <span className="block text-xs font-normal text-slate-600">
                    {slot.remaining > 0 ? `${slot.remaining} left` : 'Full'}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </li>
  );
};

export default StayActivitiesView;
