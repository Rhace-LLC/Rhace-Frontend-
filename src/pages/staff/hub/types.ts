import type { LucideIcon } from 'lucide-react';

/** One card on a role's hub. A hub is a list of these and nothing else. */
export interface HubCard {
  /** Absolute path, or a path relative to the hub home. */
  to: string;
  icon: LucideIcon;
  title: string;
  description: string;
  /** Headline number. Leave undefined when the card has nothing worth counting. */
  value?: number | string;
  hint?: string;
  /** Turns the card red while `value` is above zero. */
  alert?: boolean;
}

export interface CrumbConfig {
  /** Label of the hub itself, e.g. "Front desk". */
  homeLabel: string;
  /** Hub path, e.g. "/staff/frontdesk". */
  home: string;
  /** First path segment under the hub -> label. */
  sections: Record<string, string>;
  /** Label for a third level (`rooms/:id`), by section. Defaults to "Details". */
  detailLabels?: Record<string, string>;
  /** Sections whose own URL is not a page: `/lane/:code` shows as one crumb, never a dead link. */
  flatSections?: string[];
  /** A query-driven level, e.g. `?view=overdue`. Return the label or null. */
  queryLabel?: (section: string, search: URLSearchParams) => string | null;
}
