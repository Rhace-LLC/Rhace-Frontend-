import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { toast } from 'react-toastify';
import {
  Bike,
  Menu,
  ReceiptText,
  ShoppingBag,
  UtensilsCrossed,
  WifiOff,
  type LucideIcon,
} from 'lucide-react';
import UniversalLoader from '@/components/user/ui/LogoLoader';
import { money, priceLabel } from '@/features/orders/money';
import type { OrderDto } from '@/features/orders/types';
import type { StayCatalog } from '@/services/hotelService.service';
import {
  guestStayApi,
  setGuestToken,
  type GuestMe,
  type ResolvedRoom,
  type StayFolio,
} from '@/services/stay.service';
import { priceKey, useStayCart } from '@/features/stay/cart';
import { useGuestRealtime } from '@/features/stay/realtime';
import { useOnlineStatus } from '@/features/stay/pwa';
import { getReturnedReference, PAYMENT_RETURN_PARAMS } from '@/lib/paymentReturn';
import { cn } from '@/lib/utils';
import * as styles from './styles';
import { isFinished } from './orderProgress';
import StayActivitiesView from './StayActivitiesView';
import StayBillView from './StayBillView';
import StayCartView from './StayCartView';
import StayFoodView from './StayFoodView';
import StayMoreView from './StayMoreView';
import { EmptyState, Skeletons } from './ui';

interface Props {
  roomToken: string;
  room: ResolvedRoom | null;
}

const TABS = [
  { id: 'food', label: 'Food', icon: UtensilsCrossed },
  { id: 'activities', label: 'Activities', icon: Bike },
  { id: 'cart', label: 'Cart', icon: ShoppingBag },
  { id: 'bill', label: 'Bill', icon: ReceiptText },
  { id: 'more', label: 'More', icon: Menu },
] as const satisfies ReadonlyArray<{ id: string; label: string; icon: LucideIcon }>;

type Tab = (typeof TABS)[number]['id'];

/**
 * The guest app shell: stay header, one screen per bottom-nav tab, and the
 * shared cart, bill and order state behind them.
 */
const StayHub = ({ roomToken, room }: Props) => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [extensionTick, setExtensionTick] = useState(0);
  const [me, setMe] = useState<GuestMe | null>(null);
  const [folio, setFolio] = useState<StayFolio | null>(null);
  const [loading, setLoading] = useState(true);
  const [catalog, setCatalog] = useState<StayCatalog | null>(null);
  const [catalogFailed, setCatalogFailed] = useState(false);
  const [orders, setOrders] = useState<OrderDto[] | null>(null);
  const [ordersTick, setOrdersTick] = useState(0);
  const cart = useStayCart(me?.stayId ?? null);
  const online = useOnlineStatus();

  const loadCatalog = useCallback(async () => {
    setCatalogFailed(false);
    try {
      setCatalog(await guestStayApi.catalog());
    } catch {
      setCatalogFailed(true);
    }
  }, []);

  // The tab lives in the URL so a reload keeps the guest where they were.
  const requested = TABS.find((t) => t.id === searchParams.get('tab'))?.id;
  const hasDining = catalog?.sources.some((s) => s.type === 'outlet') ?? true;
  const tab: Tab = requested ?? (hasDining ? 'food' : 'activities');

  const setTab = useCallback(
    (next: Tab) => {
      setSearchParams(
        (params) => {
          params.set('tab', next);
          return params;
        },
        { replace: true }
      );
      window.scrollTo({ top: 0 });
    },
    [setSearchParams]
  );

  // Reload when a menu or the cart opens: outlets open and close during the day,
  // and prices change.
  const browsing = tab === 'food' || tab === 'activities';
  useEffect(() => {
    if (browsing || tab === 'cart') void loadCatalog();
  }, [browsing, tab, loadCatalog]);

  const { lines, reprice } = cart;
  useEffect(() => {
    if (!catalog) return;
    const prices = new Map(
      catalog.sources.flatMap((source) =>
        source.items.map(
          (item) =>
            [
              priceKey(item._id, source.type === 'outlet' ? source.vendorLink : undefined),
              item.price,
            ] as const
        )
      )
    );
    const stale = lines.some((l) => {
      const price = prices.get(priceKey(l.itemId, l.vendorLink));
      return price !== undefined && price !== l.price;
    });
    if (!stale) return;
    reprice(prices);
    toast.info('Prices in your cart have been updated.', { toastId: 'stay-cart-repriced' });
  }, [catalog, lines, reprice]);

  const refresh = useCallback(async () => {
    try {
      const [meRes, folioRes] = await Promise.all([guestStayApi.me(), guestStayApi.folio()]);
      setMe(meRes);
      setFolio(folioRes);
    } catch {
      setGuestToken(null);
      navigate('.', { replace: true });
      window.location.reload();
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    guestStayApi
      .orders()
      .then(setOrders)
      .catch(() => {
        setOrders((prev) => prev ?? []);
        toast.error('Could not load your orders.');
      });
  }, [ordersTick]);

  const reloadAll = useCallback(() => {
    setOrdersTick((t) => t + 1);
    void refresh();
  }, [refresh]);

  // Phase 6: back from the payment page (`?paid=1&reference=…`, or
  // `paymentReference=…` from Monnify). Confirm the payment
  // server-side now rather than waiting for the webhook, then tidy the URL.
  const returnedReference = getReturnedReference(searchParams);
  useEffect(() => {
    if (!returnedReference) return;
    let cancelled = false;
    guestStayApi
      .verifyPayment(returnedReference)
      .then((result) => {
        if (cancelled) return;
        if (result.status === 'success') toast.success('Payment received — thank you');
        else toast.info('Your payment is still processing. We will update your bill shortly.');
      })
      .catch(() => {
        if (!cancelled)
          toast.info('We are confirming your payment; your bill will update shortly.');
      })
      .finally(() => {
        if (cancelled) return;
        reloadAll();
        const next = new URLSearchParams(searchParams);
        ['paid', ...PAYMENT_RETURN_PARAMS].forEach((k) => next.delete(k));
        next.set('tab', 'more');
        setSearchParams(next, { replace: true });
      });
    return () => {
      cancelled = true;
    };
    // Runs once per returned reference.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [returnedReference]);

  // Live tab + tracker via socket, with polling fallback while the bill is open.
  useGuestRealtime((event, payload) => {
    reloadAll();
    if (event === 'extension:updated') {
      setExtensionTick((n) => n + 1);
      const next = (payload as { status?: string } | null)?.status;
      if (next === 'applied' || next === 'approved') toast.success('Your stay has been extended');
      else if (next === 'declined') toast.info('The front desk could not extend your stay');
      else if (next === 'countered') toast.info('The front desk offered a different date');
    }
    const status = (payload as { status?: string; rejectReason?: string } | null) ?? {};
    if (event === 'order:accepted') toast.success('The restaurant confirmed your order');
    if (event === 'order:rejected') {
      toast.error(`Order not accepted${status.rejectReason ? `: ${status.rejectReason}` : ''}`);
    }
    if (event === 'order:status' && status.status === 'out_for_delivery') {
      toast.info('Your order is on its way');
    }
  });
  useEffect(() => {
    if (tab !== 'bill') return;
    const timer = setInterval(() => void refresh(), 8000);
    return () => clearInterval(timer);
  }, [tab, refresh]);

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <UniversalLoader />
      </div>
    );
  }

  const logout = async () => {
    await guestStayApi.logout();
    navigate('/', { replace: true });
  };

  const balance = folio?.totals?.balance ?? 0;
  const cartCount = cart.lines.reduce((n, l) => n + l.quantity, 0);
  const activeOrders = orders?.filter((o) => !isFinished(o)).length ?? 0;
  const badges: Partial<Record<Tab, number>> = { cart: cartCount, more: activeOrders };

  const renderMenu = () => {
    if (!catalog) {
      return catalogFailed ? (
        <EmptyState icon={WifiOff} title="Couldn't load the menu">
          <button
            type="button"
            onClick={() => void loadCatalog()}
            className={cn(styles.primaryButton, 'mx-auto mt-3 px-6')}
          >
            Try again
          </button>
        </EmptyState>
      ) : (
        <Skeletons label="Loading the menu" />
      );
    }
    return tab === 'food' ? (
      <StayFoodView catalog={catalog} cart={cart} roomLabel={room?.roomLabel ?? ''} />
    ) : (
      <StayActivitiesView catalog={catalog} cart={cart} />
    );
  };

  return (
    <div className="min-h-dvh bg-res-surface">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex max-w-md items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <p className="truncate text-xs text-slate-600">
              {room?.hotelName} · Room {room?.roomLabel}
            </p>
            <h1 className="type-res-h3 truncate text-res-ink">
              Welcome{me?.firstName ? `, ${me.firstName}` : ''}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => setTab('bill')}
            aria-label={`Current tab ${money(balance)}, open my bill`}
            className={cn(
              'min-h-11 shrink-0 rounded-full bg-res-secondary px-4 py-1 text-right',
              styles.focusRing
            )}
          >
            <span className="block text-xs text-res-brand">Your tab</span>
            <span className="block text-sm font-bold text-res-brand">{money(balance)}</span>
          </button>
        </div>
      </header>

      {/* Bottom padding clears the floating cart bar and dock. */}
      <main className="mx-auto max-w-md space-y-4 px-4 pt-4 pb-44">
        {!online && (
          <p
            role="status"
            className="rounded-res-md bg-amber-100 px-4 py-3 text-sm font-semibold text-amber-900"
          >
            You&apos;re offline. You can browse the saved menu, but ordering and your bill need a
            connection.
          </p>
        )}

        {browsing && renderMenu()}

        <div hidden={tab !== 'cart'}>
          <StayCartView
            active={tab === 'cart'}
            onBrowse={setTab}
            roomLabel={room?.roomLabel ?? ''}
            availableCredit={folio?.totals?.availableCredit ?? me?.creditLimit ?? 0}
            cart={cart}
            roomToken={roomToken}
            online={online}
            onDone={() => {
              // Outlet orders wait for confirmation, so the tracker is the useful view.
              setTab('more');
              reloadAll();
            }}
          />
        </div>

        {tab === 'bill' && (
          <StayBillView folio={folio} roomToken={roomToken} onRefresh={() => void refresh()} />
        )}
        {tab === 'more' && (
          <StayMoreView
            orders={orders}
            roomToken={roomToken}
            me={me}
            room={room}
            onRefresh={reloadAll}
            onLock={() => void logout()}
            refreshKey={extensionTick}
          />
        )}
      </main>

      <div className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-md space-y-2">
          {browsing && cartCount > 0 && (
            <button
              type="button"
              onClick={() => setTab('cart')}
              className={cn(
                styles.primaryButton,
                'h-12 w-full justify-between px-5 shadow-[0_8px_16px_-2px_rgba(10,108,109,0.35)]'
              )}
            >
              <span>
                View cart · {cartCount} item{cartCount === 1 ? '' : 's'}
              </span>
              <span>{priceLabel(cart.subtotal)}</span>
            </button>
          )}
          <nav
            aria-label="Stay sections"
            className="grid grid-cols-5 gap-1 rounded-full border border-slate-200 bg-white p-1.5 shadow-[0_16px_32px_-6px_rgba(15,23,42,0.18)]"
          >
            {TABS.map(({ id, label, icon: Icon }) => {
              const badge = badges[id] ?? 0;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  aria-current={tab === id ? 'page' : undefined}
                  className={cn(
                    'relative flex h-14 flex-col items-center justify-center gap-1 rounded-full text-xs font-semibold transition-colors',
                    styles.focusRing,
                    tab === id ? 'bg-res-brand text-white' : 'text-slate-600'
                  )}
                >
                  <Icon className="size-5" strokeWidth={1.75} />
                  {label}
                  {badge > 0 && (
                    <span className="absolute top-1 left-1/2 ml-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-res-ink px-1 text-xs font-bold text-white ring-2 ring-white">
                      {badge}
                      <span className="sr-only">
                        {id === 'cart' ? ' items' : ' orders in progress'}
                      </span>
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </div>
    </div>
  );
};

export default StayHub;
