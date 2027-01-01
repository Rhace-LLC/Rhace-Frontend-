import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, Loader2 } from 'lucide-react';

const TIME = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const DATE = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

const greeting = (hour: number) => (hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening');

/** Shown instead of the workspace until the person clocks in. */
export default function ClockInGate({
  name,
  roleLabel,
  busy,
  note,
  onClockIn,
  onSkip,
}: {
  name: string;
  roleLabel: string;
  busy: boolean;
  /** For example: they were clocked out automatically. */
  note?: string | null;
  onClockIn: () => void;
  /** Managers can look at the dashboard first. */
  onSkip?: () => void;
}) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  const first = name.trim().split(/\s+/)[0] || 'there';

  return (
    <section
      aria-labelledby="clock-in-title"
      className="mx-auto flex min-h-[70vh] w-full max-w-md flex-col items-center justify-center gap-6 text-center"
    >
      <div className="space-y-1">
        <p className="type-res-body font-normal text-res-ink-muted">{greeting(now.getHours())}</p>
        <h1 id="clock-in-title" className="type-res-h2 text-res-ink">
          Welcome, {first}
        </h1>
        <p className="type-res-small font-normal text-res-ink-muted">{roleLabel}</p>
      </div>

      <div className="w-full rounded-res-lg border border-res-line bg-res-card px-6 py-8 shadow-res-low">
        <p className="type-res-small font-normal text-res-ink-muted">The time is</p>
        <p className="mt-1 text-5xl font-semibold tabular-nums tracking-tight text-res-ink" aria-live="off">
          {TIME.format(now)}
        </p>
        <p className="type-res-small mt-2 font-normal text-res-ink-muted">{DATE.format(now)}</p>
      </div>

      {note && (
        <p role="status" className="type-res-small w-full rounded-res-sm bg-amber-50 px-3 py-2 font-medium text-amber-800">
          {note}
        </p>
      )}

      <button
        type="button"
        onClick={onClockIn}
        disabled={busy}
        className="type-res-body flex h-14 w-full cursor-pointer items-center justify-center gap-2 rounded-res-md bg-res-brand font-semibold text-res-ink-inverted shadow-res-low outline-none hover:bg-res-brand-hover focus-visible:ring-2 focus-visible:ring-res-brand focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {busy ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <Clock className="size-5" aria-hidden />}
        {busy ? 'Clocking in…' : 'Clock in to start your shift'}
      </button>

      <div className="flex flex-col items-center gap-2">
        {onSkip && (
          <button
            type="button"
            onClick={onSkip}
            className="type-res-small cursor-pointer font-semibold text-res-ink-muted underline-offset-2 hover:underline"
          >
            Skip for now
          </button>
        )}
        <Link to="/staff/activity" className="type-res-small font-semibold text-res-brand underline-offset-2 hover:underline">
          See my activity
        </Link>
      </div>
    </section>
  );
}
