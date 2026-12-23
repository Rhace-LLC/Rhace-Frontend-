import type { ReactNode } from 'react';
import { formatLongDay } from '@/utils/dateTime';
import SectionCard from './SectionCard';
import type { HubCard } from './types';

/** The landing page of a role: a title, today's date, and a grid of cards. */
export default function HubPage({
  title,
  cards,
  action,
  subtitle,
  loading,
}: {
  title: string;
  cards: HubCard[];
  /** Primary button beside the title, e.g. "New walk-in". */
  action?: ReactNode;
  subtitle?: string;
  /** Show placeholders instead of cards (the role is still resolving). */
  loading?: boolean;
}) {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="type-res-h2 text-res-ink">{title}</h1>
          <p className="type-res-small font-normal text-res-ink-muted">
            {subtitle ?? formatLongDay(new Date())}
          </p>
        </div>
        {action}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {loading
          ? Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-36 animate-pulse rounded-res-md bg-res-card shadow-res-low" />
            ))
          : cards.map((card) => <SectionCard key={card.to} {...card} />)}
      </div>
    </div>
  );
}
