import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, X } from 'lucide-react';
import { toast } from 'react-toastify';
import { apiMessage } from '@/services/frontdesk.service';
import { roomItemsService, type SharedItem } from '@/services/roomItems.service';

const input =
  'rounded-res-sm border border-res-line bg-res-surface px-3 py-2 type-res-small font-normal text-res-ink outline-none placeholder:text-res-ink-muted focus:border-res-brand';

/** The hotel-wide list of items housekeeping may add to a room. Managers only. */
function CatalogManager() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['room-items-catalog'], queryFn: () => roomItemsService.catalog() });
  const [name, setName] = useState('');
  const refresh = (data: unknown) => qc.setQueryData(['room-items-catalog'], data);
  const add = useMutation({
    mutationFn: () => roomItemsService.addToCatalog({ name: name.trim() }),
    onSuccess: (d) => {
      refresh(d);
      setName('');
    },
    onError: (e) => toast.error(apiMessage(e) ?? 'Could not add it'),
  });
  const retire = useMutation({
    mutationFn: (id: string) => roomItemsService.retireFromCatalog(id),
    onSuccess: refresh,
    onError: (e) => toast.error(apiMessage(e) ?? 'Could not remove it'),
  });
  return (
    <div className="space-y-3 border-t border-res-line pt-4">
      <div>
        <p className="type-res-body font-semibold text-res-ink">Items housekeeping can add to a room</p>
        <p className="type-res-small font-normal text-res-ink-muted">
          Housekeeping can only add items from this list (and remove or replace what a room already has). Leave it empty to let them type any item.
        </p>
      </div>
      <ul className="flex flex-wrap gap-2">
        {(q.data ?? []).map((c) => (
          <li key={c._id} className="type-res-small inline-flex items-center gap-1 rounded-full bg-res-surface px-3 py-1.5 font-semibold text-res-ink">
            {c.name}
            <button type="button" aria-label={`Remove ${c.name} from the list`} disabled={retire.isPending} onClick={() => retire.mutate(c._id)} className="cursor-pointer text-res-ink-muted hover:text-res-danger">
              <X className="h-3.5 w-3.5" />
            </button>
          </li>
        ))}
      </ul>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim().length >= 2) add.mutate();
        }}
      >
        <input aria-label="New allowed item" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Extra pillow" className={`${input} min-w-0 flex-1`} />
        <button type="submit" disabled={add.isPending || name.trim().length < 2} className="type-res-small cursor-pointer rounded-full bg-res-brand px-4 py-2 font-semibold text-res-ink-inverted disabled:opacity-50">
          Add to list
        </button>
      </form>
    </div>
  );
}

/** The list every room of this type should hold, with par levels. Managers only. */
export default function SharedItemsEditor({ blueprintId, readOnly = false }: { blueprintId: string; readOnly?: boolean }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['room-items-shared', blueprintId], queryFn: () => roomItemsService.shared(blueprintId) });
  const [rows, setRows] = useState<SharedItem[]>([]);
  useEffect(() => {
    if (q.data) setRows(q.data.items);
  }, [q.data]);

  const save = useMutation({
    mutationFn: () => roomItemsService.saveShared(blueprintId, rows.filter((r) => r.name.trim())),
    onSuccess: (data) => {
      qc.setQueryData(['room-items-shared', blueprintId], data);
      void qc.invalidateQueries({ queryKey: ['room-items'] });
      void qc.invalidateQueries({ queryKey: ['staff-activity'] });
      toast.success('Item list saved');
    },
    onError: (e) => toast.error(apiMessage(e) ?? 'Could not save the list'),
  });

  if (q.isLoading) return <div className="h-16 animate-pulse rounded-res-md bg-res-surface" />;
  const dirty = JSON.stringify(rows) !== JSON.stringify(q.data?.items ?? []);
  const patch = (i: number, p: Partial<SharedItem>) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...p } : x)));

  return (
    <div className="space-y-3">
      <p className="type-res-small font-normal text-res-ink-muted">
        Every room of this type should have these. Housekeeping counts and replaces them room by room; you can still give one room extra items from its own page.
      </p>
      {rows.length === 0 && <p className="type-res-small text-res-ink-muted">Nothing listed yet.</p>}
      <ul className="space-y-2">
        {rows.map((r, i) => (
          <li key={r._id ?? `new-${i}`} className="flex items-center gap-2">
            <input aria-label="Item name" disabled={readOnly} value={r.name} onChange={(e) => patch(i, { name: e.target.value })} placeholder="e.g. Bath towels" className={`${input} min-w-0 flex-1`} />
            <input aria-label="How many per room" disabled={readOnly} type="number" min={0} value={r.quantity} onChange={(e) => patch(i, { quantity: Math.max(0, Number(e.target.value) || 0) })} className={`${input} w-20`} />
            {!readOnly && (
              <button type="button" aria-label={`Remove ${r.name || 'item'}`} onClick={() => setRows((x) => x.filter((_, j) => j !== i))} className="cursor-pointer rounded-full p-2 text-res-ink-muted hover:text-res-danger">
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </li>
        ))}
      </ul>
      {!readOnly && (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setRows((r) => [...r, { name: '', quantity: 1 }])} className="type-res-small inline-flex cursor-pointer items-center gap-1 rounded-full bg-res-surface px-3.5 py-2 font-semibold text-res-ink hover:text-res-brand">
            <Plus className="h-3.5 w-3.5" /> Add item
          </button>
          <button type="button" disabled={!dirty || save.isPending} onClick={() => save.mutate()} className="type-res-small cursor-pointer rounded-full bg-res-brand px-4 py-2 font-semibold text-res-ink-inverted hover:bg-res-brand-hover disabled:opacity-50">
            {save.isPending ? 'Saving…' : 'Save list'}
          </button>
        </div>
      )}
      {!readOnly && <CatalogManager />}
    </div>
  );
}
