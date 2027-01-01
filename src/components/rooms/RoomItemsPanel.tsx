import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ban, Minus, Plus, RefreshCw, RotateCcw, Trash2 } from 'lucide-react';
import { toast } from 'react-toastify';
import { apiMessage } from '@/services/frontdesk.service';
import { roomItemsService, type RoomItem } from '@/services/roomItems.service';
import { useAuth } from '@/contexts/AuthContext';
import { formatTimestamp } from '@/utils/dateTime';

const input =
  'rounded-res-sm border border-res-line bg-res-surface px-3 py-2 type-res-small font-normal text-res-ink outline-none placeholder:text-res-ink-muted focus:border-res-brand';
const chip =
  'type-res-small inline-flex cursor-pointer items-center gap-1 rounded-full bg-res-card px-3 py-1.5 font-semibold text-res-ink shadow-res-low outline-none hover:text-res-brand focus-visible:ring-2 focus-visible:ring-res-brand disabled:cursor-not-allowed disabled:opacity-50';

const who = (p?: { name?: string | null; role?: string | null } | null) =>
  p?.name ? `${p.name}${p.role ? ` (${p.role})` : ''}` : null;

/**
 * The items a room holds (towels, kettle…): the room type's shared list plus
 * anything peculiar to this room. `canUpdate` lets housekeeping and managers
 * count, replace, add and remove (a shared item is set aside for this room, with a
 * reason, and can be restored). Every change is attributed and lands in the staff
 * activity and the room's history.
 */
export default function RoomItemsPanel({ unitId, canUpdate = false }: { unitId: string; canUpdate?: boolean }) {
  const qc = useQueryClient();
  const { isVendor, staff } = useAuth();
  const isManager = isVendor || staff?.role === 'manager';
  const catalogQuery = useQuery({ queryKey: ['room-items-catalog'], queryFn: () => roomItemsService.catalog(), enabled: canUpdate });
  const catalog = catalogQuery.data ?? [];
  // Housekeeping picks from the hotel's list; managers can type anything (the list only suggests).
  const pickFromList = !isManager && catalog.length > 0;
  const [removing, setRemoving] = useState<string | null>(null);
  const [removeReason, setRemoveReason] = useState('');
  const q = useQuery({ queryKey: ['room-items', unitId], queryFn: () => roomItemsService.list(unitId) });
  const [draft, setDraft] = useState<Record<string, number>>({});
  const [replacing, setReplacing] = useState<string | null>(null);
  const [replaceCount, setReplaceCount] = useState(1);
  const [name, setName] = useState('');
  const [qty, setQty] = useState(1);

  const done = (data: unknown) => {
    qc.setQueryData(['room-items', unitId], data);
    void qc.invalidateQueries({ queryKey: ['desk-room-history', unitId] });
    void qc.invalidateQueries({ queryKey: ['staff-activity'] });
  };
  const fail = (e: unknown) => toast.error(apiMessage(e) ?? 'Could not save that change');

  const save = useMutation({
    mutationFn: (v: { key: string; quantity: number }) => roomItemsService.update(unitId, v.key, { action: 'set', quantity: v.quantity }),
    onSuccess: (data, v) => {
      done(data);
      setDraft((d) => {
        const { [v.key]: _gone, ...rest } = d;
        return rest;
      });
      toast.success('Saved');
    },
    onError: fail,
  });
  const replace = useMutation({
    mutationFn: (v: { key: string; count: number }) => roomItemsService.update(unitId, v.key, { action: 'replace', count: v.count }),
    onSuccess: (data) => {
      done(data);
      setReplacing(null);
      toast.success('Marked as replaced');
    },
    onError: fail,
  });
  const add = useMutation({
    mutationFn: () => roomItemsService.add(unitId, { name: name.trim(), quantity: qty }),
    onSuccess: (data) => {
      done(data);
      setName('');
      setQty(1);
    },
    onError: fail,
  });
  const remove = useMutation({
    mutationFn: (v: { key: string; reason: string }) => roomItemsService.remove(unitId, v.key, v.reason || undefined),
    onSuccess: (data) => {
      done(data);
      setRemoving(null);
      setRemoveReason('');
      toast.success('Done');
    },
    onError: fail,
  });
  const restore = useMutation({
    mutationFn: (key: string) => roomItemsService.update(unitId, key, { action: 'restore' }),
    onSuccess: (data) => {
      done(data);
      toast.success('Back on this room’s list');
    },
    onError: fail,
  });

  if (q.isLoading) return <div className="h-24 animate-pulse rounded-res-md bg-res-surface" />;
  if (q.isError || !q.data) return <p className="type-res-small text-res-ink-muted">Couldn’t load this room’s items.</p>;
  const items = q.data.items;
  const busy = save.isPending || replace.isPending || add.isPending || remove.isPending || restore.isPending;

  const row = (item: RoomItem) => {
    if (item.setAside) {
      return (
        <li key={item.key} className="flex flex-wrap items-center justify-between gap-2 py-3 opacity-80">
          <div className="min-w-0">
            <p className="type-res-body font-semibold text-res-ink-muted line-through">{item.name}</p>
            <p className="type-res-caption font-normal text-res-ink-muted">
              Not in this room{item.setAsideReason ? ` · ${item.setAsideReason}` : ''}
              {item.updatedBy?.name ? ` · set aside by ${who(item.updatedBy)}` : ''}
            </p>
          </div>
          {canUpdate && (
            <button type="button" disabled={busy} onClick={() => restore.mutate(item.key)} className={chip}>
              <RotateCcw className="h-3.5 w-3.5" /> Put back
            </button>
          )}
        </li>
      );
    }
    const current = draft[item.key] ?? item.quantity;
    const dirty = current !== item.quantity;
    const low = item.par != null && item.quantity < item.par;
    return (
      <li key={item.key} className="space-y-2 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="type-res-body font-semibold text-res-ink">
              {item.name}{' '}
              <span className="type-res-caption rounded-full bg-res-surface px-2 py-0.5 font-medium text-res-ink-muted">
                {item.shared ? 'Room type list' : 'This room only'}
              </span>
              {low && (
                <span className="type-res-caption ml-1 rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-800">
                  Below {item.par}
                </span>
              )}
            </p>
            <p className="type-res-caption font-normal text-res-ink-muted">
              {item.par != null ? `Should have ${item.par}` : 'Extra item'}
              {item.updatedBy?.name && item.updatedAt ? ` · counted by ${who(item.updatedBy)} ${formatTimestamp(item.updatedAt)}` : ''}
              {!item.updatedBy?.name && item.addedBy?.name ? ` · added by ${who(item.addedBy)}` : ''}
              {item.lastReplacedAt ? ` · replaced ${formatTimestamp(item.lastReplacedAt)}${item.lastReplacedBy?.name ? ` by ${who(item.lastReplacedBy)}` : ''}` : ''}
            </p>
          </div>
          {canUpdate ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <button type="button" aria-label={`Fewer ${item.name}`} disabled={busy || current <= 0} onClick={() => setDraft((d) => ({ ...d, [item.key]: current - 1 }))} className={chip}>
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="type-res-body min-w-8 text-center font-bold text-res-ink">{current}</span>
              <button type="button" aria-label={`More ${item.name}`} disabled={busy} onClick={() => setDraft((d) => ({ ...d, [item.key]: current + 1 }))} className={chip}>
                <Plus className="h-3.5 w-3.5" />
              </button>
              {dirty && (
                <button type="button" disabled={busy} onClick={() => save.mutate({ key: item.key, quantity: current })} className="type-res-small cursor-pointer rounded-full bg-res-brand px-3.5 py-1.5 font-semibold text-res-ink-inverted hover:bg-res-brand-hover disabled:opacity-50">
                  Save
                </button>
              )}
              <button type="button" disabled={busy} onClick={() => { setReplacing(replacing === item.key ? null : item.key); setReplaceCount(1); }} className={chip}>
                <RefreshCw className="h-3.5 w-3.5" /> Replaced
              </button>
              <button
                type="button"
                aria-label={item.shared ? `${item.name} is not in this room` : `Remove ${item.name}`}
                title={item.shared ? 'This room does not have it' : 'Remove from this room'}
                disabled={busy}
                onClick={() => { setRemoving(removing === item.key ? null : item.key); setRemoveReason(''); }}
                className={chip}
              >
                {item.shared ? <Ban className="h-3.5 w-3.5" /> : <Trash2 className="h-3.5 w-3.5" />}
              </button>
            </div>
          ) : (
            <span className="type-res-body font-bold text-res-ink">{item.quantity}</span>
          )}
        </div>
        {removing === item.key && canUpdate && (
          <div className="flex flex-wrap items-center gap-2 rounded-res-sm bg-res-surface p-2.5">
            <input
              aria-label="Reason"
              autoFocus
              value={removeReason}
              onChange={(e) => setRemoveReason(e.target.value)}
              placeholder={item.shared ? 'Why does this room not have it?' : 'Why is it being removed? (optional)'}
              className={`${input} min-w-48 flex-1`}
            />
            <button
              type="button"
              disabled={busy || (item.shared && removeReason.trim().length < 3)}
              onClick={() => remove.mutate({ key: item.key, reason: removeReason.trim() })}
              className="type-res-small cursor-pointer rounded-full bg-red-600 px-3.5 py-1.5 font-semibold text-white disabled:opacity-50"
            >
              {item.shared ? 'Set aside for this room' : 'Remove'}
            </button>
          </div>
        )}
        {replacing === item.key && canUpdate && (
          <div className="flex flex-wrap items-center gap-2 rounded-res-sm bg-res-surface p-2.5">
            <label className="type-res-small text-res-ink-muted" htmlFor={`rc-${item.key}`}>How many were replaced?</label>
            <input id={`rc-${item.key}`} type="number" min={0} value={replaceCount} onChange={(e) => setReplaceCount(Math.max(0, Number(e.target.value) || 0))} className={`${input} w-20`} />
            <button type="button" disabled={busy} onClick={() => replace.mutate({ key: item.key, count: replaceCount })} className="type-res-small cursor-pointer rounded-full bg-res-brand px-3.5 py-1.5 font-semibold text-res-ink-inverted hover:bg-res-brand-hover disabled:opacity-50">
              Confirm — back to full count
            </button>
          </div>
        )}
      </li>
    );
  };

  return (
    <div className="space-y-3">
      {items.length === 0 ? (
        <p className="type-res-small font-normal text-res-ink-muted">No items listed for this room yet.</p>
      ) : (
        <ul className="divide-y divide-res-line">{items.map(row)}</ul>
      )}
      {canUpdate && (
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) add.mutate();
          }}
        >
          {pickFromList ? (
            <select aria-label="Item to add" value={name} onChange={(e) => setName(e.target.value)} className={`${input} min-w-48 flex-1`}>
              <option value="">Pick an item to add…</option>
              {catalog.map((c) => (
                <option key={c._id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          ) : (
            <>
              <input
                aria-label="New item name"
                list="room-item-catalog"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Add an item only this room has (e.g. Baby cot)"
                className={`${input} min-w-48 flex-1`}
              />
              <datalist id="room-item-catalog">
                {catalog.map((c) => (
                  <option key={c._id} value={c.name} />
                ))}
              </datalist>
            </>
          )}
          <input aria-label="Quantity" type="number" min={0} value={qty} onChange={(e) => setQty(Math.max(0, Number(e.target.value) || 0))} className={`${input} w-20`} />
          <button type="submit" disabled={busy || !name.trim()} className="type-res-small cursor-pointer rounded-full bg-res-brand px-4 py-2 font-semibold text-res-ink-inverted hover:bg-res-brand-hover disabled:opacity-50">
            Add
          </button>
        </form>
      )}
    </div>
  );
}
