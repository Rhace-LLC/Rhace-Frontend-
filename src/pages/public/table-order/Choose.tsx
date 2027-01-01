import { Armchair, UserPlus, X } from 'lucide-react';
import type { TablePreview } from '@/services/tableOrdering.service';

export interface SavedGuest {
  token: string;
  nickname: string;
}

interface Props {
  table: TablePreview;
  guests: SavedGuest[];
  onPick: (token: string) => void;
  onLeave: (guest: SavedGuest) => void;
  onSomeoneElse: () => void;
}

/** Shown when this phone already has guests at the table: carry on as one of them, or add someone new. */
export default function Choose({ table, guests, onPick, onLeave, onSomeoneElse }: Props) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-5 py-10">
      <div className="space-y-3 text-center">
        <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-res-secondary text-res-brand">
          <Armchair className="size-7" aria-hidden />
        </span>
        <div>
          <h1 className="type-res-h2 text-res-ink">{table.vendorName || 'Welcome back'}</h1>
          <p className="type-res-body font-normal text-res-ink-muted">
            You&apos;re at <span className="font-semibold text-res-ink">{table.unitLabel}</span>. Who is ordering?
          </p>
        </div>
      </div>

      <ul className="space-y-2">
        {guests.map((guest) => (
          <li key={guest.token} className="flex items-stretch gap-2">
            <button
              type="button"
              onClick={() => onPick(guest.token)}
              className="type-res-body h-14 flex-1 cursor-pointer rounded-res-md border border-res-line bg-res-card px-4 text-left font-semibold text-res-ink shadow-res-low outline-none hover:border-res-brand focus-visible:ring-2 focus-visible:ring-res-brand"
            >
              Continue as {guest.nickname}
            </button>
            <button
              type="button"
              onClick={() => onLeave(guest)}
              aria-label={`Leave this table as ${guest.nickname}`}
              className="flex w-12 cursor-pointer items-center justify-center rounded-res-md border border-res-line bg-res-card text-res-ink-muted outline-none hover:text-red-700 focus-visible:ring-2 focus-visible:ring-res-brand"
            >
              <X className="size-4" aria-hidden />
            </button>
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={onSomeoneElse}
        className="type-res-body flex h-14 w-full cursor-pointer items-center justify-center gap-2 rounded-res-md bg-res-brand font-semibold text-res-ink-inverted shadow-res-low outline-none focus-visible:ring-2 focus-visible:ring-res-brand focus-visible:ring-offset-2"
      >
        <UserPlus className="size-5" aria-hidden /> I&apos;m someone else
      </button>
    </div>
  );
}
