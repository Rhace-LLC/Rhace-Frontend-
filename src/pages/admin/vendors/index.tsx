import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, RefreshCw, Search, Users } from 'lucide-react';
import DashboardPageHeader from '@/components/dashboard/DashboardPageHeader';
import { Input } from '@/components/ui/input';
import { getVendorOverview, type AdminVendorDto } from '@/services/admin.service';
import { formatDate } from '@/utils/dateTime';
import { cn } from '@/lib/utils';
import VendorDialog from './VendorDialog';
import { count, stageOf, STAGES, toCsv, TYPES, typeOf, type StageId } from './vendorStage';

const PAGE_SIZE = 10;

const headerButton =
  'type-res-small inline-flex cursor-pointer items-center gap-2 rounded-full bg-res-card px-4 py-2.5 font-semibold text-res-ink shadow-res-low outline-none hover:text-res-brand focus-visible:ring-2 focus-visible:ring-res-brand disabled:cursor-not-allowed disabled:opacity-50';

const pageButton =
  'type-res-small inline-flex min-h-10 cursor-pointer items-center gap-1 rounded-full bg-res-surface px-4 py-2 font-semibold text-res-ink outline-none hover:text-res-brand focus-visible:ring-2 focus-visible:ring-res-brand disabled:cursor-not-allowed disabled:opacity-40';

const joinedOn = (v: AdminVendorDto) => formatDate(v.createdAt, { fallback: '' });

const download = (vendors: AdminVendorDto[]) => {
  const url = URL.createObjectURL(
    // The byte-order mark makes Excel read accented names correctly.
    new Blob(['﻿', toCsv(vendors, joinedOn)], { type: 'text/csv;charset=utf-8' })
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = 'vendors.csv';
  link.click();
  URL.revokeObjectURL(url);
};

function VendorRow({ vendor, onOpen }: { vendor: AdminVendorDto; onOpen: () => void }) {
  const type = typeOf(vendor);
  const stage = STAGES[stageOf(vendor)];
  const TypeIcon = type.icon;
  const StageIcon = stage.icon;
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="flex w-full cursor-pointer flex-wrap items-center gap-x-4 gap-y-2 rounded-res-md px-3 py-4 text-left outline-none hover:bg-res-surface focus-visible:ring-2 focus-visible:ring-res-brand md:flex-nowrap"
      >
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-res-secondary text-res-brand">
          <TypeIcon className="size-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="type-res-body block truncate font-semibold text-res-ink">
            {vendor.businessName || 'Unnamed business'}
          </span>
          <span className="type-res-caption block text-res-ink-muted">
            {type.label} · Joined {joinedOn(vendor) || 'unknown'}
          </span>
        </span>
        <span className="type-res-small order-last w-full pl-15 text-res-ink-muted md:order-none md:w-48 md:pl-0">
          {count(vendor.bookings, 'booking')} · {count(vendor.orders, 'order')}
        </span>
        <span className="w-full pl-15 md:w-44 md:pl-0">
          <span
            className={cn(
              'type-res-caption inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold',
              stage.tone
            )}
          >
            <StageIcon className="size-3.5" aria-hidden /> {stage.label}
          </span>
        </span>
        <ChevronRight className="hidden size-4 text-res-ink-muted md:block" aria-hidden />
      </button>
    </li>
  );
}

export default function Vendors() {
  const [vendors, setVendors] = useState<AdminVendorDto[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [stage, setStage] = useState<StageId | null>(null);
  const [type, setType] = useState('');
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setVendors(await getVendorOverview());
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const totals = useMemo(() => {
    const out: Record<StageId, number> = { ready: 0, noBank: 0, setup: 0, blocked: 0 };
    for (const v of vendors ?? []) out[stageOf(v)] += 1;
    return out;
  }, [vendors]);

  const shown = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return (vendors ?? []).filter(
      (v) =>
        (!stage || stageOf(v) === stage) &&
        (!type || v.vendorType === type) &&
        (!needle ||
          [v.businessName, v.email, v.phone, v.address].some((f) =>
            f.toLowerCase().includes(needle)
          ))
    );
  }, [vendors, stage, type, search]);

  const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  // A refresh can shorten the list while a later page is open.
  const current = Math.min(page, pages);
  const first = (current - 1) * PAGE_SIZE;
  const onPage = shown.slice(first, first + PAGE_SIZE);

  const open = vendors?.find((v) => v._id === openId);
  // "Suspended" only earns a card when there is someone in it.
  const cards = (Object.keys(STAGES) as StageId[]).filter(
    (id) => id !== 'blocked' || totals.blocked > 0
  );

  return (
    <div className="space-y-5 p-4 md:p-6">
      <DashboardPageHeader
        title="Vendors"
        subtitle="The hotels, restaurants and clubs on Rhace. Select one to see its details."
        actions={
          <div className="flex gap-2">
            <button type="button" onClick={() => void load()} className={headerButton}>
              <RefreshCw className={cn('size-4', loading && 'animate-spin')} aria-hidden /> Refresh
            </button>
            <button
              type="button"
              onClick={() => download(shown)}
              disabled={!shown.length}
              className={headerButton}
            >
              <Download className="size-4" aria-hidden /> Download list
            </button>
          </div>
        }
      />

      {failed && (
        <p role="alert" className="type-res-small rounded-res-md bg-red-50 p-4 text-red-800">
          We couldn't load the vendors. Use Refresh to try again.
        </p>
      )}

      {/* Summary cards double as filters */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[null, ...cards].map((id) => {
          const info = id ? STAGES[id] : null;
          const Icon = info?.icon ?? Users;
          const active = stage === id;
          return (
            <button
              key={id ?? 'all'}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setStage(id);
                setPage(1);
              }}
              className={cn(
                'cursor-pointer rounded-res-md bg-res-card p-4 text-left shadow-res-low outline-none focus-visible:ring-2 focus-visible:ring-res-brand',
                active && 'ring-2 ring-res-brand'
              )}
            >
              <span
                className={cn(
                  'flex size-9 items-center justify-center rounded-full',
                  info?.tone ?? 'bg-res-secondary text-res-brand'
                )}
              >
                <Icon className="size-4" aria-hidden />
              </span>
              <span className="mt-3 block text-[28px] leading-none font-bold text-res-ink">
                {vendors ? (id ? totals[id] : vendors.length) : '–'}
              </span>
              <span className="type-res-small mt-1 block font-semibold text-res-ink">
                {info?.label ?? 'All vendors'}
              </span>
              <span className="type-res-caption block text-res-ink-muted">
                {info?.meaning ?? 'Everyone who has signed up'}
              </span>
            </button>
          );
        })}
      </div>

      <section className="rounded-res-lg bg-res-card p-4 shadow-res-low">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="group" aria-label="Business type" className="flex flex-wrap gap-2">
            {[['', 'All types'], ...Object.entries(TYPES).map(([k, t]) => [k, t.plural])].map(
              ([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={type === value}
                  onClick={() => {
                    setType(value);
                    setPage(1);
                  }}
                  className={cn(
                    'type-res-small cursor-pointer rounded-full px-4 py-2 font-semibold outline-none focus-visible:ring-2 focus-visible:ring-res-brand',
                    type === value
                      ? 'bg-res-ink text-res-ink-inverted'
                      : 'bg-res-surface text-res-ink-muted hover:text-res-ink'
                  )}
                >
                  {label}
                </button>
              )
            )}
          </div>
          <label className="relative w-full md:w-72">
            <span className="sr-only">Search vendors</span>
            <Search
              className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-res-ink-muted"
              aria-hidden
            />
            <Input
              className="h-11 pl-9"
              placeholder="Search name, email or phone"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </label>
        </div>

        {!vendors && loading ? (
          <p className="type-res-small py-10 text-center text-res-ink-muted">Loading vendors…</p>
        ) : shown.length === 0 ? (
          <p className="type-res-small py-10 text-center text-res-ink-muted">
            {vendors?.length ? 'No vendors match these filters.' : 'No vendors yet.'}
          </p>
        ) : (
          <>
            <ul className="mt-3 divide-y divide-res-line">
              {onPage.map((v) => (
                <VendorRow key={v._id} vendor={v} onOpen={() => setOpenId(v._id)} />
              ))}
            </ul>
            <nav
              aria-label="Vendor pages"
              className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-res-line pt-3"
            >
              <p className="type-res-small text-res-ink-muted">
                Showing {first + 1}–{first + onPage.length} of {count(shown.length, 'vendor')}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage(current - 1)}
                  disabled={current === 1}
                  className={pageButton}
                >
                  <ChevronLeft className="size-4" aria-hidden /> Previous
                </button>
                <span className="type-res-small font-semibold text-res-ink tabular-nums">
                  Page {current} of {pages}
                </span>
                <button
                  type="button"
                  onClick={() => setPage(current + 1)}
                  disabled={current === pages}
                  className={pageButton}
                >
                  Next <ChevronRight className="size-4" aria-hidden />
                </button>
              </div>
            </nav>
          </>
        )}
      </section>

      {open && (
        <VendorDialog
          key={open._id}
          vendor={open}
          onClose={() => setOpenId(null)}
          onChanged={() => void load()}
        />
      )}
    </div>
  );
}
