import { useRef } from 'react';
import QRCode from 'react-qr-code';
import { toast } from 'react-toastify';
import { Check, Download, RefreshCcw } from 'lucide-react';
import { downloadRoomQr } from '@/features/stay/qrDownload';
import type { RoomQr } from '@/services/stay.service';
import { formatDate } from '@/utils/dateTime';

interface Props {
  qr: RoomQr;
  selected: boolean;
  onToggle: () => void;
  onRotate: () => void;
}

const RoomQrCard = ({ qr, selected, onToggle, onRotate }: Props) => {
  const codeRef = useRef<HTMLDivElement>(null);
  const generated = formatDate(qr.generatedAt, { fallback: '' });

  const download = async () => {
    const svg = codeRef.current?.querySelector('svg');
    if (!svg) return;
    try {
      await downloadRoomQr(svg, qr.label);
    } catch {
      toast.error(`Failed to download the QR code for ${qr.label}`);
    }
  };

  return (
    <article
      data-room-qr={qr.unitId}
      className={`overflow-hidden rounded-res-lg bg-res-card shadow-res-high ring-2 transition ${
        selected ? 'ring-res-brand' : 'ring-transparent hover:ring-res-secondary'
      }`}
    >
      <div className="relative bg-res-brand px-5 pt-4 pb-14 text-res-ink-inverted">
        <p className="type-res-small font-semibold tracking-widest uppercase opacity-80">Room</p>
        <h3 className="type-res-h2 truncate pr-9">{qr.label}</h3>
        <button
          type="button"
          role="checkbox"
          aria-checked={selected}
          aria-label={`Select room ${qr.label}`}
          onClick={onToggle}
          className={`absolute top-4 right-4 flex size-7 items-center justify-center rounded-full border-2 border-white outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-res-brand print:hidden ${
            selected ? 'bg-white text-res-brand' : 'bg-transparent'
          }`}
        >
          {selected && <Check className="size-4" strokeWidth={3} />}
        </button>
      </div>

      <div className="relative -mt-10 flex flex-col items-center px-5 pb-5">
        <div ref={codeRef} data-qr-code className="rounded-res-md bg-res-card p-4 shadow-res-high">
          <QRCode value={`${window.location.origin}${qr.path}`} size={128} fgColor="#0f172a" />
        </div>
        <p className="type-res-body mt-3 font-semibold text-res-ink">Scan to order</p>
        <p className="type-res-small text-slate-500">
          {generated ? `Generated ${generated}` : 'Not yet printed'}
        </p>

        <div className="mt-4 flex w-full gap-2 print:hidden">
          <button
            type="button"
            onClick={() => void download()}
            aria-label={`Download QR code for room ${qr.label}`}
            className="type-res-body flex flex-1 items-center justify-center gap-1.5 rounded-full bg-res-brand px-4 py-2.5 font-semibold text-res-ink-inverted transition-colors outline-none hover:bg-res-brand-hover focus-visible:ring-2 focus-visible:ring-res-brand focus-visible:ring-offset-2"
          >
            <Download className="size-4" /> Download
          </button>
          <button
            type="button"
            onClick={onRotate}
            aria-label={`Rotate QR code for room ${qr.label}`}
            title="Rotate: old prints stop working"
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-res-surface text-res-ink transition-colors outline-none hover:text-res-brand focus-visible:ring-2 focus-visible:ring-res-brand"
          >
            <RefreshCcw className="size-4" />
          </button>
        </div>
      </div>
    </article>
  );
};

export default RoomQrCard;
