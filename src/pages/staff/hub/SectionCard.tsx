import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import type { HubCard } from './types';

/** The card every staff hub shares: icon, number, title, one line, a way in. */
export default function SectionCard({
  to,
  icon: Icon,
  title,
  description,
  value,
  hint,
  alert,
}: HubCard) {
  const needsAttention = Boolean(alert) && Number(value) > 0;
  return (
    <Link
      to={to}
      className={`group flex flex-col gap-3 rounded-res-md border bg-res-card p-4 shadow-res-low outline-none transition-shadow hover:shadow-res-high focus-visible:ring-2 focus-visible:ring-res-brand ${
        needsAttention ? 'border-res-danger' : 'border-res-line'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span
          className={`flex h-10 w-10 items-center justify-center rounded-res-md ${
            needsAttention ? 'bg-red-50 text-res-danger' : 'bg-res-secondary text-res-brand'
          }`}
        >
          <Icon className="h-5 w-5" aria-hidden />
        </span>
        {value !== undefined && (
          <span className={`type-res-h1 ${needsAttention ? 'text-res-danger' : 'text-res-ink'}`}>
            {value}
          </span>
        )}
      </div>
      <div className="space-y-0.5">
        <h2 className="type-res-body font-semibold text-res-ink">{title}</h2>
        <p className="type-res-small font-normal text-res-ink-muted">{description}</p>
      </div>
      <p className="type-res-small mt-auto flex items-center gap-1 font-semibold text-res-brand">
        {hint ?? 'Open'}{' '}
        <ArrowRight
          className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
          aria-hidden
        />
      </p>
    </Link>
  );
}
