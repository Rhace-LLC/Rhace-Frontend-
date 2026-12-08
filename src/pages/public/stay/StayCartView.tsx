import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { Building2, CreditCard, ShoppingBag } from 'lucide-react';
import { money, priceLabel } from '@/features/orders/money';
import { guestStayApi, type StayLocation } from '@/services/stay.service';
import type { useStayCart, StayCartLine } from '@/features/stay/cart';
import { cn } from '@/lib/utils';
import * as styles from './styles';
import { AddControl, EmptyState, Screen } from './ui';

type Cart = ReturnType<typeof useStayCart>;

interface Props {
  /** The cart tab is showing. The view stays mounted while hidden. */
  active: boolean;
  /** Leave the cart to add more things. */
  onBrowse: (tab: 'food' | 'activities') => void;
  roomLabel: string;
  availableCredit: number;
  cart: Cart;
  roomToken: string;
  /** Phase 8: ordering needs a connection. */
  online?: boolean;
  onDone: () => void;
}

const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

/**
 * Guest cart and checkout. It stays mounted while another tab is open, so an
 * order being placed can't be submitted a second time. The cart may mix hotel services and dishes from linked
 * outlets; the server splits it into one order per fulfilling vendor, adds
 * the hotel's fees and runs the credit check. Paying online is ONE Paystack
 * payment for the whole cart, split between the hotel and each outlet.
 */
const StayCartView = ({
  active,
  onBrowse,
  roomLabel,
  availableCredit,
  cart,
  roomToken,
  online = true,
  onDone,
}: Props) => {
  const [paying, setPaying] = useState<'room' | 'online'>('room');
  const [submitting, setSubmitting] = useState(false);
  const [locations, setLocations] = useState<StayLocation[]>([]);
  // One key per attempt: a double tap or network retry returns the same result.
  const attemptKey = useRef<string>(uid());
  const inFlight = useRef(false);

  useEffect(() => {
    if (!active) return;
    // An order still being placed keeps its key.
    if (!inFlight.current) attemptKey.current = uid();
    guestStayApi
      .locations()
      .then(setLocations)
      .catch(() => setLocations([]));
  }, [active]);

  const groups = useMemo(() => {
    const map = new Map<string, { title: string; lines: StayCartLine[] }>();
    for (const line of cart.lines) {
      const key = line.vendorLink ?? 'hotel';
      if (!map.has(key)) {
        map.set(key, {
          title: line.vendorLink ? line.outletName || 'Restaurant' : 'Hotel services',
          lines: [],
        });
      }
      map.get(key)!.lines.push(line);
    }
    return [...map.entries()];
  }, [cart.lines]);

  const outletLinks = useMemo(
    () => [...new Set(cart.lines.map((l) => l.vendorLink).filter(Boolean) as string[])],
    [cart.lines]
  );

  // Locations an outlet in the cart can deliver to; hotel-only carts can use any.
  const eligibleLocations = useMemo(
    () =>
      outletLinks.length
        ? locations.filter((loc) => outletLinks.every((id) => loc.vendorLinks.includes(id)))
        : locations,
    [locations, outletLinks]
  );

  // A cart of complimentary items has nothing to pay, so it is simply requested.
  const free = cart.subtotal === 0;
  const method = free ? 'room' : paying;
  const overCredit = !free && cart.subtotal > availableCredit;
  const canRoom = !overCredit && cart.lines.length > 0;
  const canOnline = cart.lines.length > 0;
  const needsLocation =
    cart.fulfillment.mode === 'location' && cart.hasOutletItems && !cart.fulfillment.zoneId;

  const submit = async () => {
    if (cart.lines.length === 0 || submitting) return;
    if (needsLocation) {
      toast.error('Pick where we should bring your restaurant order.');
      return;
    }
    setSubmitting(true);
    inFlight.current = true;
    try {
      const zone = locations.find((l) => l._id === cart.fulfillment.zoneId);
      const result = await guestStayApi.checkout({
        items: cart.lines.map((l) => ({
          itemType: l.kind === 'dish' ? 'dish' : 'hotel_service',
          itemId: l.itemId,
          quantity: l.quantity,
          notes: l.notes,
          serviceStart: l.serviceStart,
          ...(l.vendorLink ? { vendorLink: l.vendorLink } : {}),
        })),
        fulfillment: {
          mode: cart.fulfillment.mode,
          ...(cart.fulfillment.mode === 'location'
            ? {
                ...(zone ? { zoneId: zone._id } : {}),
                locationLabel: cart.fulfillment.locationLabel || (zone ? '' : 'Property location'),
              }
            : {}),
          ...(cart.fulfillment.scheduledFor
            ? { scheduledFor: new Date(cart.fulfillment.scheduledFor).toISOString() }
            : {}),
        },
        paymentMethod: method,
        idempotencyKey: attemptKey.current,
      });
      cart.clear();
      attemptKey.current = uid();
      if (method === 'online') {
        // One split payment covers every order in the cart. If the redirect
        // is abandoned, the tracker offers to pay the cart again.
        const intent = result.cart
          ? await guestStayApi.cartIntent(result.cart, roomToken)
          : await guestStayApi.orderIntent(result.orderId, roomToken);
        window.location.href = intent.authorization_url;
        return;
      }
      const pending = (result.orders ?? []).filter((o) => o.status === 'awaiting_confirmation');
      toast.success(
        pending.length
          ? `Sent to ${pending.map((o) => o.outletName || 'the restaurant').join(' & ')} — we'll confirm shortly`
          : free
            ? 'Request sent'
            : 'Charged to your room'
      );
      onDone();
    } catch (e) {
      const message =
        (e as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Checkout failed. Please try again.';
      toast.error(message);
    } finally {
      setSubmitting(false);
      inFlight.current = false;
    }
  };

  if (cart.lines.length === 0) {
    return (
      <Screen title="Cart">
        <EmptyState icon={ShoppingBag} title="Your cart is empty">
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => onBrowse('food')} className={styles.primaryButton}>
              Order food
            </button>
            <button
              type="button"
              onClick={() => onBrowse('activities')}
              className={styles.secondaryButton}
            >
              Activities
            </button>
          </div>
        </EmptyState>
      </Screen>
    );
  }

  const sectionTitle = 'type-res-h3 text-res-ink';
  const payOptions = [
    {
      value: 'room' as const,
      icon: Building2,
      title: 'Charge to room tab',
      detail: overCredit
        ? `Over your available credit (${money(availableCredit)} left). Pay online or top up at the front desk.`
        : `Available credit: ${money(availableCredit)}`,
      disabled: !canRoom,
    },
    {
      value: 'online' as const,
      icon: CreditCard,
      title: 'Pay online now',
      detail: `Card, transfer or USSD via Paystack${cart.hasOutletItems ? '. One payment covers the hotel and the restaurant.' : '.'}`,
      disabled: !canOnline,
    },
  ];

  return (
    <Screen title="Cart" subtitle="Check your order, then place it">
      {groups.map(([key, group]) => (
        <div key={key} className={cn(styles.card, 'p-4')}>
          <h3 className={sectionTitle}>{group.title}</h3>
          <ul className="mt-1 divide-y divide-res-line">
            {group.lines.map((l) => (
              <li key={l.key} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-res-ink">{l.name}</p>
                  <p className="text-xs text-slate-600">
                    {l.price > 0 ? `${money(l.price)} each` : 'Complimentary'}
                  </p>
                </div>
                <div className="shrink-0">
                  <AddControl
                    name={l.name}
                    quantity={l.quantity}
                    onAdd={() => cart.updateQty(l.key, l.quantity + 1)}
                    onRemove={() => cart.updateQty(l.key, l.quantity - 1)}
                  />
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}

      <div className={cn(styles.card, 'space-y-3 p-4')}>
        <h3 className={sectionTitle}>Deliver to</h3>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ['room', `Room ${roomLabel}`],
              ['location', 'Somewhere else'],
            ] as const
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              aria-pressed={cart.fulfillment.mode === mode}
              onClick={() => cart.setFulfillment({ ...cart.fulfillment, mode })}
              className={cn(
                'min-h-11 rounded-full px-3 text-sm font-semibold',
                styles.focusRing,
                cart.fulfillment.mode === mode
                  ? 'bg-res-ink text-white'
                  : 'bg-res-surface text-slate-700'
              )}
            >
              {label}
            </button>
          ))}
        </div>
        {cart.fulfillment.mode === 'location' && (
          <>
            {eligibleLocations.length > 0 ? (
              <select
                aria-label="Delivery location"
                value={cart.fulfillment.zoneId}
                onChange={(e) =>
                  cart.setFulfillment({ ...cart.fulfillment, zoneId: e.target.value })
                }
                className={styles.field}
              >
                <option value="">Choose a location…</option>
                {eligibleLocations.map((loc) => (
                  <option key={loc._id} value={loc._id}>
                    {loc.name}
                  </option>
                ))}
              </select>
            ) : (
              cart.hasOutletItems && (
                <p className="text-sm text-amber-800">
                  The restaurant only delivers to your room right now.
                </p>
              )
            )}
            <input
              aria-label="Location detail"
              value={cart.fulfillment.locationLabel}
              onChange={(e) =>
                cart.setFulfillment({ ...cart.fulfillment, locationLabel: e.target.value })
              }
              placeholder={
                cart.fulfillment.zoneId ? 'Detail (e.g. Cabana 3)' : 'e.g. Lobby Table 4'
              }
              className={styles.field}
            />
          </>
        )}
        <label className="block text-sm font-semibold text-slate-700">
          When (optional)
          <input
            type="datetime-local"
            value={cart.fulfillment.scheduledFor}
            onChange={(e) =>
              cart.setFulfillment({ ...cart.fulfillment, scheduledFor: e.target.value })
            }
            className={cn(styles.field, 'mt-1')}
          />
        </label>
      </div>

      <div hidden={free} className={cn(styles.card, 'space-y-2 p-4')}>
        <h3 className={sectionTitle}>Payment</h3>
        {payOptions.map(({ value, icon: Icon, title, detail, disabled }) => {
          const chosen = paying === value && !disabled;
          return (
            <button
              key={value}
              type="button"
              aria-pressed={chosen}
              disabled={disabled}
              onClick={() => setPaying(value)}
              className={cn(
                'flex w-full items-center gap-3 rounded-res-sm border-2 p-3 text-left disabled:opacity-50',
                styles.focusRing,
                chosen ? 'border-res-brand bg-res-secondary' : 'border-transparent bg-res-surface'
              )}
            >
              <Icon className="size-5 shrink-0 text-res-brand" />
              <span>
                <span className="block text-sm font-semibold text-res-ink">{title}</span>
                <span className="block text-xs text-slate-600">{detail}</span>
              </span>
            </button>
          );
        })}
      </div>

      <div className={cn(styles.card, 'p-4')}>
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold text-slate-600">Items total</p>
          <p className="type-res-h2 text-res-ink">{priceLabel(cart.subtotal)}</p>
        </div>
        <p className="mt-1 text-xs text-slate-600">
          {free
            ? 'There is nothing to pay.'
            : 'Hotel service charges, if any, are added at checkout.'}
          {cart.hasOutletItems ? ' Restaurant items are confirmed by the restaurant.' : ''}
        </p>
        <button
          type="button"
          onClick={submit}
          disabled={
            !online ||
            submitting ||
            (method === 'room' && !canRoom) ||
            (method === 'online' && !canOnline)
          }
          className={cn(styles.primaryButton, 'mt-3 h-12 w-full')}
        >
          {!online
            ? 'Offline, reconnect to order'
            : submitting
              ? 'Placing…'
              : free
                ? 'Send request'
                : method === 'room'
                  ? 'Charge to room'
                  : 'Continue to pay'}
        </button>
      </div>
    </Screen>
  );
};

export default StayCartView;
