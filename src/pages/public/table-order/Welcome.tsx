import { useState } from 'react';
import { Armchair } from 'lucide-react';
import type { TablePreview } from '@/services/tableOrdering.service';

interface Props {
  table: TablePreview;
  busy: boolean;
  error?: string;
  onStart: (nickname: string) => void;
}

/** First screen after a scan: who the venue is, which table, and a nickname. Nothing else. */
export default function Welcome({ table, busy, error, onStart }: Props) {
  const [nickname, setNickname] = useState('');
  const ok = [...nickname.trim()].length >= 2;

  return (
    <form
      className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-5 py-10"
      onSubmit={(event) => {
        event.preventDefault();
        if (ok && !busy) onStart(nickname.trim());
      }}
    >
      <div className="space-y-3 text-center">
        <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-res-secondary text-res-brand">
          <Armchair className="size-7" aria-hidden />
        </span>
        <div>
          <h1 className="type-res-h2 text-res-ink">{table.vendorName || 'Welcome'}</h1>
          <p className="type-res-body font-normal text-res-ink-muted">
            You&apos;re at <span className="font-semibold text-res-ink">{table.unitLabel}</span>
          </p>
        </div>
      </div>

      <label className="block space-y-2">
        <span className="type-res-h3 block text-res-ink">What should we call you?</span>
        <input
          value={nickname}
          onChange={(event) => setNickname(event.target.value)}
          maxLength={20}
          autoComplete="nickname"
          autoCapitalize="words"
          autoFocus
          placeholder="e.g. Tobi"
          className="type-res-body h-14 w-full rounded-res-md border border-res-line bg-res-card px-4 text-lg font-normal text-res-ink shadow-res-low outline-none placeholder:text-res-ink-muted focus:border-res-brand focus:ring-2 focus:ring-res-brand/30"
        />
        <span className="type-res-small block font-normal text-res-ink-muted">
          Your orders will show up under this name. No account needed.
        </span>
      </label>

      {error && (
        <p role="alert" className="type-res-small rounded-res-sm bg-red-50 px-3 py-2 font-medium text-red-700">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={!ok || busy}
        className="type-res-body h-14 w-full cursor-pointer rounded-res-md bg-res-brand font-semibold text-res-ink-inverted shadow-res-low outline-none transition-opacity focus-visible:ring-2 focus-visible:ring-res-brand focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {busy ? 'One moment…' : 'Start ordering'}
      </button>
    </form>
  );
}
