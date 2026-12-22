import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router';
import { toast } from 'react-toastify';
import { Armchair, LogOut } from 'lucide-react';
import { OrderBuilder, type CreateOrderLineInput } from '@/features/orders';
import {
  apiMessage,
  readStoredTableSession,
  tableGuestService,
  type TablePreview,
  type TableSessionInfo,
} from '@/services/tableOrdering.service';
import Welcome from './Welcome';
import TableOrders from './TableOrders';

type Phase =
  | { name: 'loading' }
  | { name: 'invalid' }
  | { name: 'off'; table: TablePreview }
  | { name: 'welcome'; table: TablePreview }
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

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const table = await tableGuestService.preview(token);
        if (!active) return;
        if (!table.enabled) return setPhase({ name: 'off', table });
        // Same device, same table, session still alive: skip the welcome step.
        const stored = readStoredTableSession();
        if (stored && stored.unitId === table.unitId) {
          try {
            const session = await tableGuestService.me();
            if (active && session.unitId === table.unitId) return setPhase({ name: 'ready', session });
          } catch {
            // Expired or replaced: fall through to the welcome step.
          }
        }
        if (active) setPhase({ name: 'welcome', table });
      } catch {
        if (active) setPhase({ name: 'invalid' });
      }
    })();
    return () => {
      active = false;
    };
  }, [token]);

  const start = async (nickname: string, table: TablePreview) => {
    setStarting(true);
    setStartError(undefined);
    try {
      const session = await tableGuestService.start(token, nickname);
      setPhase({ name: 'ready', session });
      setTab('menu');
    } catch (error) {
      setStartError(apiMessage(error) ?? 'Could not start. Please try again.');
      setPhase({ name: 'welcome', table });
    } finally {
      setStarting(false);
    }
  };

  const changeName = async (session: TableSessionInfo) => {
    await tableGuestService.leave().catch(() => undefined);
    setPhase({
      name: 'welcome',
      table: {
        vendorId: session.vendorId,
        vendorName: session.vendorName,
        unitId: session.unitId,
        unitLabel: session.unitLabel,
        vertical: session.vertical,
        enabled: true,
      },
    });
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
      toast.success('Order sent');
      setTab('orders');
    } catch (error) {
      const message = apiMessage(error) ?? 'Could not place your order.';
      toast.error(message);
      // The table was reset or the code replaced: start over from the welcome step.
      if ((error as { response?: { status?: number } })?.response?.status === 401) {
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
  if (phase.name === 'welcome') {
    const { table } = phase;
    return <Welcome table={table} busy={starting} error={startError} onStart={(name) => void start(name, table)} />;
  }

  const { session } = phase;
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
          </div>
          <button
            type="button"
            onClick={() => void changeName(session)}
            className="type-res-small flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 font-semibold text-res-ink-muted outline-none hover:bg-res-surface focus-visible:ring-2 focus-visible:ring-res-brand"
          >
            <LogOut className="size-3.5" aria-hidden /> Not you?
          </button>
        </div>
        <div className="mx-auto flex max-w-2xl gap-1 px-4 pb-2" role="tablist">
          {(
            [
              ['menu', 'Menu'],
              ['orders', 'My table'],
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
            onSubmit={(lines) => void place(lines)}
          />
        ) : (
          <TableOrders onOrderMore={() => setTab('menu')} />
        )}
      </main>
    </div>
  );
}
