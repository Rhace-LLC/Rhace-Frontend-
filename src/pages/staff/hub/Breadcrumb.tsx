import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import type { CrumbConfig } from './types';

/** Role home, then the section, then a detail or query level when there is one. */
export default function Breadcrumb({
  config,
  pathname,
  search,
}: {
  config: CrumbConfig;
  pathname: string;
  search: string;
}) {
  const rest = pathname.replace(/\/+$/, '').slice(config.home.length + 1);
  const [section, detail] = rest.split('/');
  const label = section ? config.sections[section] : undefined;
  if (!label) return null;

  const trail: { label: string; to?: string }[] = [{ label: config.homeLabel, to: config.home }];
  const extra = config.queryLabel?.(section, new URLSearchParams(search));
  if (detail && config.flatSections?.includes(section)) {
    trail.push({ label });
  } else if (detail) {
    trail.push(
      { label, to: `${config.home}/${section}` },
      { label: config.detailLabels?.[section] ?? 'Details' }
    );
  } else if (extra) {
    trail.push({ label, to: `${config.home}/${section}` }, { label: extra });
  } else {
    trail.push({ label });
  }

  return (
    <nav aria-label="Breadcrumb">
      <ol className="type-res-small flex flex-wrap items-center gap-1.5 font-normal text-res-ink-muted">
        {trail.map((item, index) => (
          <li key={item.label} className="flex items-center gap-1.5">
            {index > 0 && <ChevronRight className="h-3.5 w-3.5" aria-hidden />}
            {item.to ? (
              <Link to={item.to} className="font-semibold text-res-brand hover:underline">
                {item.label}
              </Link>
            ) : (
              <span aria-current="page" className="font-semibold text-res-ink">
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
