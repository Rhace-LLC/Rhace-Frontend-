import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router';
import { toast } from 'react-toastify';
import { Armchair, LogOut } from 'lucide-react';
import { OrderBuilder, type CreateOrderLineInput } from '@/features/orders';
import {
  apiMessage,
  forgetTableGuest,
  readStoredTableSession,
  releaseTab,
  savedGuestsFor,
  switchTableGuest,
  tabHasChosenGuest,
  tableGuestService,
  type TablePreview,
  type TableSessionInfo,
} from '@/services/tableOrdering.service';
import Welcome from './Welcome';
import Choose, { type SavedGuest } from './Choose';
import TableOrders from './TableOrders';

type Phase =
  | { name: 'loading' }
  | { name: 'invalid' }
  | { name: 'off'; table: TablePreview }
  | { name: 'welcome'; table: TablePreview; canGoBack?: boolean }
  | { name: 'choose'; table: TablePreview; guests: SavedGuest[] }
  | { name: 'ready'; session: TableSessionInfo };

const newKey = () => globalThis.crypto?.randomUUID?.() ?? `t-${Date.now()}-${Math.random().toString(36).slice(2)}`;

const Message = ({ title, body }: { title: string; body: string }) => (
  <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-2 px-6 text-center">
    <h1 className="type-res-h2 text-res-ink">{title}</h1>
    <p className="type-res-body font-normal text-res-ink-muted">{body}</p>
  </div>
);

/** The guest app behind a table QR code: nickname, menu, orders. No account. */
export default function TableOrderPage() {
  const { token = '' } = useParams();
  const [phase, setPhase] = useState<Phase>({ name: 'loading' });
  const [tab, setTab] = useState<'menu' | 'orders'>('menu');
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string>();
  const [placing, setPlacing] = useState(false);
  // One key per cart, so a double tap or a retry can never order twice.
  const attempt = useRef(newKey());
  // Where this guest's unsent cart is kept, so a refresh does not empty it.
  const cartKey = useRef('');

  /**
   * Works out where a scan lands. A tab that already chose a guest (a refresh)
   * resumes silently. A fresh tab with guests saved on this phone asks who is
   * ordering; with none it shows the welcome step.
   */
  const enter = useCallback(async (table: TablePreview, isActive: () => boolean) => {
    if (tabHasChosenGuest()) {
      const stored = readStoredTableSession();
      if (stored && stored.unitId === table.unitId) {
        try {
          const session = await tableGuestService.me();
          if (isActive() && session.unitId === table.unitId) return setPhase({ name: 'ready', session });
        } catch (error) {
          if ((error as { response?: { status?: number } })?.response?.status === 401) forgetTableGuest(stored.token);
          releaseTab();
        }
      }
    }
    const checked = await Promise.all(
      savedGuestsFor(table.unitId).map(async (guest) => {
        try {
          const session = await tableGuestService.check(guest.token);
          return { token: guest.token, nickname: session.nickname };
        } catch (error) {
          // Only forget a guest whose session has really ended, not one we just couldn't reach.
          if ((error as { response?: { status?: number } })?.response?.status === 401) forgetTableGuest(guest.token);
          return null;
        }
      })
    );
    if (!isActive()) return;
    const guests = checked.filter((g): g is SavedGuest => g !== null);
    setPhase(guests.length ? { name: 'choose', table, guests } : { name: 'welcome', table });
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const table = await tableGuestService.preview(token);
        if (!active) return;
        if (!table.enabled) return setPhase({ name: 'off', table });
        await enter(table, () => active);
      } catch {
        if (active) setPhase({ name: 'invalid' });
      }
    })();
    return () => {
      active = false;
    };
  }, [token, enter]);

  const start = async (nickname: string, table: TablePreview, canGoBack?: boolean) => {
    setStarting(true);
    setStartError(undefined);
    try {
      const session = await tableGuestService.start(token, nickname);
      setPhase({ name: 'ready', session });
      setTab('menu');
    } catch (error) {
      setStartError(apiMessage(error) ?? 'Could not start. Please try again.');
      setPhase({ name: 'welcome', table, canGoBack });
    } finally {
      setStarting(false);
    }
  };

  const rejoin = async (nickname: string, code: string, table: TablePreview, canGoBack?: boolean) => {
    setStarting(true);
    setStartError(undefined);
    try {
      const session = await tableGuestService.rejoin(token, nickname, code);
      setPhase({ name: 'ready', session });
      setTab('orders');
    } catch (error) {
      setStartError(apiMessage(error) ?? 'Could not find that session. Please try again.');
      setPhase({ name: 'welcome', table, canGoBack });
    } finally {
      setStarting(false);
    }
  };

  const pick = async (guestToken: string, table: TablePreview) => {
    switchTableGuest(guestToken);
    try {
      const session = await tableGuestService.me();
      setPhase({ name: 'ready', session });
      setTab('menu');
    } catch {
      forgetTableGuest(guestToken);
      await enter(table, () => true);
    }
  };

  /** Ends one guest's session after a check, so nobody loses their orders by a stray tap. */
  const leaveGuest = async (guest: SavedGuest, table: TablePreview) => {
    if (!window.confirm(`Leave this table as ${guest.nickname}? You won't be able to come back to this session without your table code.`)) return;
    switchTableGuest(guest.token);
    await tableGuestService.leave().catch(() => undefined);
    await enter(table, () => true);
  };

  // Lets another person on this phone take over. Nobody's session ends.
  const switchGuest = async (session: TableSessionInfo) => {
    releaseTab();
    await enter(
      {
        vendorId: session.vendorId,
        vendorName: session.vendorName,
        unitId: session.unitId,
        unitLabel: session.unitLabel,
        vertical: session.vertical,
        enabled: true,
      },
      () => true
    );
  };

  const place = useCallback(async (lines: CreateOrderLineInput[]) => {
    if (!lines.length) return;
    setPlacing(true);
    try {
      await tableGuestService.placeOrder({
        lines: lines.map((l) => ({
          itemType: l.itemType,
          itemId: l.itemId,
          quantity: l.quantity,
          notes: l.notes,
          addonIds: l.addonIds,
        })),
        idempotencyKey: attempt.current,
      });
      attempt.current = newKey();
      // The sent items are in the order now, so the saved cart is done with.
      try {
        sessionStorage.removeItem(cartKey.current);
      } catch {
        // ignore
      }
      toast.success('Order sent');
      setTab('orders');
    } catch (error) {
      const message = apiMessage(error) ?? 'Could not place your order.';
      toast.error(message);
      // The table was reset or the code replaced: start over from the welcome step.
      if ((error as { response?: { status?: number } })?.response?.status === 401) {
        releaseTab();
        window.location.reload();
      }
    } finally {
      setPlacing(false);
    }
  }, []);

  if (phase.name === 'loading') {
    return <div className="mx-auto mt-24 h-40 max-w-md animate-pulse rounded-res-md bg-res-surface" />;
  }
  if (phase.name === 'invalid') {
    return <Message title="This code isn't valid" body="It may have been replaced. Please ask a team member for help." />;
  }
  if (phase.name === 'off') {
    return (
      <Message
        title={phase.table.vendorName || 'Ordering unavailable'}
        body="Ordering from the table isn't switched on here. Please ask a team member."
      />
    );
  }
  if (phase.name === 'choose') {
    const { table, guests } = phase;
    return (
      <Choose
        table={table}
        guests={guests}
        onPick={(guestToken) => void pick(guestToken, table)}
        onLeave={(guest) => void leaveGuest(guest, table)}
        onSomeoneElse={() => setPhase({ name: 'welcome', table, canGoBack: true })}
      />
    );
  }
  if (phase.name === 'welcome') {
    const { table, canGoBack } = phase;
    return (
      <Welcome
        table={table}
        busy={starting}
        error={startError}
        onStart={(name) => void start(name, table, canGoBack)}
        onRejoin={(name, code) => void rejoin(name, code, table, canGoBack)}
        onBack={canGoBack ? () => void enter(table, () => true) : undefined}
      />
    );
  }

  const { session } = phase;
  cartKey.current = `rhace_table_cart:${session.unitId}:${session.nickname}`;
  return (
    <div className="min-h-dvh bg-res-surface pb-10">
      <header className="sticky top-0 z-20 border-b border-res-line bg-res-card/95 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <p className="type-res-small truncate font-normal text-res-ink-muted">{session.vendorName}</p>
            <p className="type-res-body flex items-center gap-1.5 font-semibold text-res-ink">
              <Armchair className="size-4 shrink-0 text-res-brand" aria-hidden />
              <span className="truncate">
                {session.unitLabel} · {session.nickname}
              </span>
            </p>
            {session.recoveryCode && (
              <p className="type-res-small font-normal text-res-ink-muted">
                Table code <span className="font-semibold tracking-widest text-res-ink">{session.recoveryCode}</span>
                <span className="hidden sm:inline"> · use it to get back in from another phone</span>
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => void switchGuest(session)}
            className="type-res-small flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 font-semibold text-res-ink-muted outline-none hover:bg-res-surface focus-visible:ring-2 focus-visible:ring-res-brand"
          >
            <LogOut className="size-3.5" aria-hidden /> Switch
          </button>
        </div>
        <div className="mx-auto flex max-w-2xl gap-1 px-4 pb-2" role="tablist">
          {(
            [
              ['menu', 'Menu'],
              ['orders', 'Orders'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`type-res-small flex-1 cursor-pointer rounded-full px-4 py-2 font-semibold outline-none focus-visible:ring-2 focus-visible:ring-res-brand ${tab === id ? 'bg-res-brand text-res-ink-inverted' : 'text-res-ink hover:bg-res-surface'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 pt-4">
        {!session.ordering.enabled && (
          <p className="type-res-small mb-3 rounded-res-sm bg-amber-50 px-3 py-2 font-medium text-amber-800">
            Ordering is paused right now. Please ask a team member.
          </p>
        )}
        {tab === 'menu' ? (
          <OrderBuilder
            vendorId={session.vendorId}
            vertical={session.vertical}
            submitLabel="Place order"
            submitting={placing}
            persistKey={cartKey.current}
            onSubmit={(lines) => void place(lines)}
          />
        ) : (
          <TableOrders onOrderMore={() => setTab('menu')} />
        )}
      </main>
    </div>
  );
}
