import { Modal } from '@/components/others/RhaceModal';
import type { UnitReservationDto } from '@/types';
import { formatDateTimeRange } from '@/utils/dateTime';
import { formatPrice } from '@/utils/money';

interface ReservationDetailModalProps {
  reservation: UnitReservationDto | null;
  /** Friendly name of the booked unit, when the API did not supply one. */
  unitName?: string;
  /** Blueprint (room / table type) name. */
  blueprintName?: string;
  onClose: () => void;
}

const STATUS_LABEL: Record<string, string> = {
  pending_payment: 'Awaiting payment',
  upcoming: 'Upcoming',
  active: 'In progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
  no_show: 'No-show',
};

const STATUS_STYLE: Record<string, string> = {
  pending_payment: 'bg-amber-50 text-amber-700',
  upcoming: 'bg-res-secondary text-res-brand',
  active: 'bg-green-50 text-green-700',
  completed: 'bg-res-surface text-res-ink-muted',
  cancelled: 'bg-red-50 text-red-600',
  no_show: 'bg-red-50 text-red-600',
};

function Row({ label, value }: { label: string; value?: string | number | null }) {
  if (value === undefined || value === null || value === '') return null;
  return (
    <div className="flex items-start justify-between gap-4 py-2.5">
      <dt className="type-res-small text-res-ink-muted">{label}</dt>
      <dd className="type-res-body text-right font-medium text-res-ink">{value}</dd>
    </div>
  );
}

/** Read-only details for a booking opened from the timeline. */
export function ReservationDetailModal({
  reservation,
  unitName,
  blueprintName,
  onClose,
}: ReservationDetailModalProps) {
  if (!reservation) return null;
  const r = reservation;
  const amount = r.amount ?? r.unitPrice;

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={r.guestName || 'Reservation'}
      subtitle={[blueprintName, r.unitLabel ?? unitName].filter(Boolean).join(' · ') || undefined}
      footer={
        <button
          type="button"
          onClick={onClose}
          className="type-res-small cursor-pointer rounded-full bg-res-surface px-4 py-2 font-semibold text-res-ink transition-colors hover:text-res-brand"
        >
          Close
        </button>
      }
    >
      <div className="space-y-3">
        <span
          className={`type-res-small inline-block rounded-full px-3 py-1 font-semibold ${
            STATUS_STYLE[r.status] ?? 'bg-res-surface text-res-ink-muted'
          }`}
        >
          {STATUS_LABEL[r.status] ?? r.status}
        </span>
        <dl className="divide-y divide-res-line">
          <Row label="When" value={formatDateTimeRange(r.start, r.end)} />
          <Row label="Party size" value={r.partySize ? `${r.partySize} guests` : undefined} />
          <Row label="Phone" value={r.guestPhone} />
          <Row label="Email" value={r.guestEmail} />
          <Row label="Booked via" value={r.source?.replace(/_/g, ' ')} />
          <Row label="Payment" value={r.paymentStatus?.replace(/_/g, ' ')} />
          <Row label="Amount" value={amount ? formatPrice(amount, r.currency) : undefined} />
          <Row
            label="Spend so far"
            value={r.posSpend ? formatPrice(r.posSpend, r.currency) : undefined}
          />
          <Row label="Special requests" value={r.specialRequests} />
          <Row label="Notes" value={r.notes} />
          <Row label="Reservation ID" value={`#${(r._id ?? r.id ?? '').slice(-8).toUpperCase()}`} />
        </dl>
      </div>
    </Modal>
  );
}
