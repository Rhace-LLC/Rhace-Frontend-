import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { formatFloor } from '@/features/floor-plan/domain/floorLabel';
import { toast } from 'react-toastify';
import { ChevronLeft, Download, Printer, QrCode, RefreshCcw, Settings2 } from 'lucide-react';
import { downloadRoomQr } from '@/features/stay/qrDownload';
import { floorPlanService } from '@/services/floorPlan.service';
import { stayService, type GuestOrderingSettings, type RoomQr } from '@/services/stay.service';
import type { FloorPlanDto } from '@/types';
import OrderingSettingsDialog from './OrderingSettingsDialog';
import RoomQrCard from './RoomQrCard';

const filterSelect =
  'type-res-body h-10 rounded-res-sm bg-res-surface px-3 font-normal text-res-ink outline-none focus-visible:ring-2 focus-visible:ring-res-brand';

const secondaryButton =
  'type-res-body flex items-center gap-1.5 rounded-full bg-res-card px-5 py-2.5 font-semibold text-res-ink shadow-res-high transition-colors outline-none hover:text-res-brand focus-visible:ring-2 focus-visible:ring-res-brand disabled:opacity-60';

const ALL = '__all__';

/** Room QR generation/printing per floor plan, plus guest-ordering settings. */
const GuestOrderingSection = ({ onBack }: { onBack: () => void }) => {
  const [settings, setSettings] = useState<GuestOrderingSettings | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [plans, setPlans] = useState<FloorPlanDto[]>([]);
  const [planId, setPlanId] = useState('');
  const [qrs, setQrs] = useState<RoomQr[]>([]);
  const [generating, setGenerating] = useState(false);
  // Section / floor filters start on "All" so every room's QR is visible.
  const [sectionFilter, setSectionFilter] = useState(ALL);
  const [floorFilter, setFloorFilter] = useState(ALL);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkRotating, setBulkRotating] = useState(false);
  const gridRef = useRef<HTMLDivElement>(null);
  const selectAllRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    stayService
      .getSettings()
      .then(setSettings)
      .catch(() => null);
    floorPlanService
      .list()
      .then((res) => {
        const docs = res.data?.items ?? [];
        setPlans(docs);
        if (docs.length > 0) setPlanId(docs[0]._id);
      })
      .catch(() => null);
  }, []);

  // Load existing QRs whenever the floor plan changes.
  const loadQrs = useCallback(async () => {
    setSelected(new Set());
    setSectionFilter(ALL);
    setFloorFilter(ALL);
    if (!planId) {
      setQrs([]);
      return;
    }
    try {
      setQrs(await stayService.listRoomQrs(planId));
    } catch {
      setQrs([]);
    }
  }, [planId]);

  useEffect(() => {
    void loadQrs();
  }, [loadQrs]);

  const sections = useMemo(
    () => Array.from(new Set(qrs.map((q) => q.sectionId).filter((v): v is string => !!v))).sort(),
    [qrs]
  );
  const floors = useMemo(
    () => Array.from(new Set(qrs.map((q) => q.floorId).filter((v): v is string => !!v))).sort(),
    [qrs]
  );
  const visibleQrs = useMemo(
    () =>
      qrs.filter(
        (q) =>
          (sectionFilter === ALL || q.sectionId === sectionFilter) &&
          (floorFilter === ALL || q.floorId === floorFilter)
      ),
    [qrs, sectionFilter, floorFilter]
  );

  const allSelected = visibleQrs.length > 0 && visibleQrs.every((q) => selected.has(q.unitId));
  const hasSelection = selected.size > 0;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = hasSelection && !allSelected;
    }
  }, [hasSelection, allSelected]);

  const generate = async () => {
    if (!planId) return;
    setGenerating(true);
    try {
      setQrs(await stayService.bulkRoomQr(planId));
      setSelected(new Set());
      toast.success('Room QR codes generated');
    } catch {
      toast.error('Failed to generate room QR codes');
    } finally {
      setGenerating(false);
    }
  };

  const rotate = async (unitId: string) => {
    try {
      const next = await stayService.rotateRoomQr(unitId);
      setQrs((list) => list.map((q) => (q.unitId === unitId ? { ...q, ...next } : q)));
      toast.success('QR rotated — old prints stop working');
    } catch {
      toast.error('Failed to rotate the QR code');
    }
  };

  const bulkRotate = async () => {
    const ids = Array.from(selected);
    if (ids.length === 0) return;
    setBulkRotating(true);
    try {
      const rows = await stayService.bulkRotateRoomQrs(ids);
      setQrs((list) =>
        list.map((q) => {
          const updated = rows.find((r) => r.unitId === q.unitId);
          return updated ? { ...q, ...updated } : q;
        })
      );
      setSelected(new Set());
      toast.success(`${ids.length} QR code${ids.length === 1 ? '' : 's'} rotated`);
    } catch {
      toast.error('Failed to rotate QR codes');
    } finally {
      setBulkRotating(false);
    }
  };

  const downloadSelected = async () => {
    try {
      for (const qr of qrs.filter((q) => selected.has(q.unitId))) {
        const svg = gridRef.current?.querySelector<SVGSVGElement>(
          `[data-room-qr="${qr.unitId}"] [data-qr-code] svg`
        );
        if (svg) await downloadRoomQr(svg, qr.label);
        // Browsers drop downloads fired in the same tick.
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    } catch {
      toast.error('Failed to download the QR codes');
    }
  };

  const toggle = (unitId: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(unitId)) next.delete(unitId);
      else next.add(unitId);
      return next;
    });

  return (
    <div className="min-h-screen bg-res-surface p-4 md:p-6">
      <div className="mx-auto max-w-7xl space-y-5">
        <header className="flex flex-wrap items-end justify-between gap-3 print:hidden">
          <div>
            <button
              type="button"
              onClick={onBack}
              className="type-res-body mb-1 flex items-center gap-0.5 rounded-full text-slate-500 outline-none hover:text-res-brand focus-visible:ring-2 focus-visible:ring-res-brand"
            >
              <ChevronLeft className="size-4" /> Inventory
            </button>
            <h1 className="type-res-h2 text-res-ink">Stay QR codes</h1>
            <p className="type-res-body mt-1 font-normal text-slate-500">
              Print one per room. Guests scan it to order and see their bill.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              disabled={!settings}
              className={secondaryButton}
            >
              <Settings2 className="size-4" /> Ordering settings
              {settings && (
                <span
                  className={`type-res-small rounded-full px-2 py-0.5 font-semibold ${
                    settings.enabled
                      ? 'bg-res-secondary text-res-brand'
                      : 'bg-res-surface text-slate-500'
                  }`}
                >
                  {settings.enabled ? 'On' : 'Off'}
                </span>
              )}
            </button>
            {qrs.length > 0 && (
              <button type="button" onClick={() => window.print()} className={secondaryButton}>
                <Printer className="size-4" /> Print sheet
              </button>
            )}
            <button
              type="button"
              onClick={generate}
              disabled={generating || !planId}
              className="type-res-body flex items-center gap-1.5 rounded-full bg-res-brand px-5 py-2.5 font-semibold text-res-ink-inverted shadow-res-low transition-colors outline-none hover:bg-res-brand-hover focus-visible:ring-2 focus-visible:ring-res-brand focus-visible:ring-offset-2 disabled:opacity-60"
            >
              <QrCode className="size-4" />
              {generating ? 'Generating…' : 'Generate QR codes'}
            </button>
          </div>
        </header>

        <div className="flex min-h-[68px] flex-wrap items-center justify-between gap-3 rounded-res-md bg-res-card px-4 py-3 shadow-res-low print:hidden">
          <div className="flex flex-wrap items-center gap-4">
            {plans.length > 1 && (
              <select
                aria-label="Building"
                value={planId}
                onChange={(e) => setPlanId(e.target.value)}
                className={filterSelect}
              >
                {plans.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name}
                  </option>
                ))}
              </select>
            )}
            {qrs.length > 0 && (
              <>
                <label className="type-res-body flex items-center gap-2 font-semibold text-res-ink">
                  Section
                  <select
                    value={sectionFilter}
                    onChange={(e) => setSectionFilter(e.target.value)}
                    className={filterSelect}
                  >
                    <option value={ALL}>All sections</option>
                    {sections.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="type-res-body flex items-center gap-2 font-semibold text-res-ink">
                  Floor
                  <select
                    value={floorFilter}
                    onChange={(e) => setFloorFilter(e.target.value)}
                    className={filterSelect}
                  >
                    <option value={ALL}>All floors</option>
                    {floors.map((f) => (
                      <option key={f} value={f}>
                        {formatFloor(f)}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}
            {qrs.length > 0 && (
              <label className="type-res-body flex cursor-pointer items-center gap-2 text-res-ink">
                <input
                  ref={selectAllRef}
                  type="checkbox"
                  checked={allSelected}
                  onChange={() =>
                    setSelected(allSelected ? new Set() : new Set(visibleQrs.map((q) => q.unitId)))
                  }
                  className="size-4 cursor-pointer accent-res-brand"
                />
                {hasSelection ? `${selected.size} of ${visibleQrs.length} selected` : 'Select all'}
              </label>
            )}
          </div>
          {hasSelection && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void downloadSelected()}
                className="type-res-body flex items-center gap-1.5 rounded-full bg-res-secondary px-4 py-2 font-semibold text-res-brand outline-none focus-visible:ring-2 focus-visible:ring-res-brand"
              >
                <Download className="size-4" /> Download {selected.size}
              </button>
              <button
                type="button"
                onClick={bulkRotate}
                disabled={bulkRotating}
                className="type-res-body flex items-center gap-1.5 rounded-full bg-res-surface px-4 py-2 font-semibold text-res-ink outline-none focus-visible:ring-2 focus-visible:ring-res-brand disabled:opacity-60"
              >
                <RefreshCcw className="size-4" /> Rotate {selected.size}
              </button>
            </div>
          )}
        </div>

        {visibleQrs.length === 0 ? (
          <div className="rounded-res-lg bg-res-card px-6 py-14 text-center shadow-res-low">
            <span className="mb-3 inline-flex size-12 items-center justify-center rounded-full bg-res-secondary">
              <QrCode className="size-6 text-res-brand" />
            </span>
            <p className="type-res-h3 text-res-ink">
              {qrs.length > 0 ? 'Nothing to show' : 'No QR codes yet'}
            </p>
            <p className="type-res-body mt-1 font-normal text-slate-500">
              {qrs.length > 0
                ? 'No rooms match these filters.'
                : 'Generate QR codes for your rooms.'}
            </p>
          </div>
        ) : (
          <div
            ref={gridRef}
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
          >
            {visibleQrs.map((q) => (
              <RoomQrCard
                key={q.unitId}
                qr={q}
                selected={selected.has(q.unitId)}
                onToggle={() => toggle(q.unitId)}
                onRotate={() => void rotate(q.unitId)}
              />
            ))}
          </div>
        )}
      </div>

      {settings && (
        <OrderingSettingsDialog
          open={settingsOpen}
          onOpenChange={setSettingsOpen}
          settings={settings}
          onSaved={setSettings}
        />
      )}
    </div>
  );
};

export default GuestOrderingSection;
