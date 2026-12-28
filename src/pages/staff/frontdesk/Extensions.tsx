import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { Link } from 'react-router-dom';
import { apiMessage, frontDeskService, type ExtensionDto } from '@/services/frontdesk.service';
import { formatPrice } from '@/utils/money';
import { formatDayMonth } from '@/utils/dateTime';
import { Chips, EmptyBlock, Pill, ghostBtn, inputCls, primaryBtn } from './shared';
import { useSafetyPoll } from '@/realtime';
import { useDeskRealtime } from './useDeskRealtime';

const TONE: Record<string, 'amber' | 'green' | 'red' | 'grey' | 'blue'> = {
  requested: 'amber',
  countered: 'blue',
  approved: 'green',
  applied: 'green',
  declined: 'red',
  cancelled: 'grey',
  expired: 'grey',
};

export default function Extensions() {
  useDeskRealtime();
  const poll30 = useSafetyPoll(30_000);
  const [view, setView] = useState<'open' | 'history'>('open');
  const queryClient = useQueryClient();
  const list = useQuery({
    queryKey: ['desk-extensions', view],
    queryFn: () =>
      frontDeskService.listExtensions(view === 'open' ? 'requested,countered' : 'approved,applied,declined,cancelled,expired'),
    refetchInterval: poll30,
  });
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['desk-extensions'] });
    void queryClient.invalidateQueries({ queryKey: ['desk-counters'] });
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="type-res-h2 text-res-ink">Stay extensions</h1>
        <p className="type-res-small font-normal text-res-ink-muted">
          Guests ask for more nights from their stay app. Approve, decline or counter with a different date.
        </p>
      </div>
      <Chips
        value={view}
        onChange={(v) => setView(v as 'open' | 'history')}
        options={[
          { id: 'open', label: 'Needs action' },
          { id: 'history', label: 'History' },
        ]}
      />
      {list.isLoading ? (
        <div className="h-24 animate-pulse rounded-res-md bg-res-card" />
      ) : (list.data ?? []).length === 0 ? (
        <EmptyBlock title={view === 'open' ? 'No extension requests' : 'Nothing here yet'} />
      ) : (
        <ul className="space-y-3">
          {(list.data ?? []).map((e) => (
            <ExtensionCard key={e._id} ext={e} onChanged={refresh} />
          ))}
        </ul>
      )}
    </div>
  );
}

function ExtensionCard({ ext, onChanged }: { ext: ExtensionDto; onChanged: () => void }) {
  const open = ext.status === 'requested';
  const [mode, setMode] = useState<null | 'decline' | 'counter' | 'price'>(null);
  const [reason, setReason] = useState('');
  const [counterEnd, setCounterEnd] = useState('');
  const [price, setPrice] = useState('');

  const run = useMutation({
    mutationFn: async (kind: 'approve' | 'decline' | 'counter') => {
      if (kind === 'approve')
        return frontDeskService.approveExtension(ext._id, price ? { totalOverride: Number(price), reason: reason || 'Rate adjusted' } : {});
      if (kind === 'decline') return frontDeskService.declineExtension(ext._id, reason || undefined);
      return frontDeskService.counterExtension(ext._id, new Date(counterEnd).toISOString());
    },
    onSuccess: (_d, kind) => {
      toast.success(kind === 'approve' ? 'Extension approved' : kind === 'decline' ? 'Request declined' : 'Counter-offer sent');
      setMode(null);
      onChanged();
    },
    onError: (error) => toast.error(apiMessage(error) ?? 'That did not go through'),
  });

  const blocked = ext.availability === 'conflict';
  return (
    <li className="space-y-3 rounded-res-md border border-res-line bg-res-card p-4 shadow-res-low">
      <div className="flex flex-wrap items-center gap-3">
        <Link to={`/staff/frontdesk/rooms/${ext.unitId}`} className="type-res-h3 rounded-res-sm bg-res-secondary px-3 py-1.5 text-res-brand hover:underline">
          {ext.unitLabel ?? 'Room'}
        </Link>
        <div className="min-w-0 flex-1">
          <p className="type-res-body font-semibold text-res-ink">{ext.guestName ?? 'Guest'}</p>
          <p className="type-res-small font-normal text-res-ink-muted">
            Leaves {formatDayMonth(ext.originalEnd)} → asks for {formatDayMonth(ext.requestedEnd)} · +{ext.nightsAdded} night{ext.nightsAdded === 1 ? '' : 's'} ·{' '}
            {formatPrice(ext.quote.total, ext.quote.currency)}
          </p>
        </div>
        <Pill tone={TONE[ext.status] ?? 'grey'}>{ext.status}</Pill>
        {open && (
          <Pill tone={blocked ? 'red' : ext.availability === 'partial' ? 'amber' : 'green'}>
            {blocked ? 'Room taken' : ext.availability === 'partial' ? 'Only partly free' : 'Room free'}
          </Pill>
        )}
      </div>
      {ext.note && <p className="type-res-small font-normal text-res-ink-muted">“{ext.note}”</p>}
      {ext.declineReason && <p className="type-res-small font-normal text-res-ink-muted">Reason: {ext.declineReason}</p>}

      {open && mode === null && (
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={blocked || run.isPending} onClick={() => run.mutate('approve')} className={primaryBtn}>
            Approve
          </button>
          <button type="button" onClick={() => setMode('price')} disabled={blocked} className={ghostBtn}>
            Approve at a different price
          </button>
          <button type="button" onClick={() => setMode('counter')} className={ghostBtn}>
            Counter-offer
          </button>
          <button type="button" onClick={() => setMode('decline')} className={ghostBtn}>
            Decline
          </button>
        </div>
      )}

      {open && mode !== null && (
        <div className="space-y-2 rounded-res-md bg-res-surface p-3">
          {mode === 'price' && (
            <input type="number" min={0} className={inputCls} placeholder="New total for the extra nights" value={price} onChange={(e) => setPrice(e.target.value)} />
          )}
          {mode === 'counter' && (
            <input type="date" className={inputCls} value={counterEnd} onChange={(e) => setCounterEnd(e.target.value)} aria-label="Offer a different check-out date" />
          )}
          <input className={inputCls} placeholder={mode === 'decline' ? 'Reason (shown to the guest)' : 'Note (optional)'} value={reason} onChange={(e) => setReason(e.target.value)} />
          <div className="flex gap-2">
            <button
              type="button"
              disabled={run.isPending || (mode === 'counter' && !counterEnd) || (mode === 'price' && !(Number(price) >= 0 && price !== '')) || (mode === 'price' && !reason.trim())}
              onClick={() => run.mutate(mode === 'decline' ? 'decline' : mode === 'counter' ? 'counter' : 'approve')}
              className={primaryBtn}
            >
              {mode === 'decline' ? 'Decline request' : mode === 'counter' ? 'Send offer' : 'Approve'}
            </button>
            <button type="button" onClick={() => setMode(null)} className={ghostBtn}>
              Back
            </button>
          </div>
          {mode === 'price' && <p className="type-res-small font-normal text-res-ink-muted">A reason is required when you change the price.</p>}
        </div>
      )}
    </li>
  );
}
