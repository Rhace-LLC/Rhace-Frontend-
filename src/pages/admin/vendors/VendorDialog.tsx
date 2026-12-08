import { useState, type FormEvent, type ReactNode } from 'react';
import { toast } from 'react-toastify';
import { Check, Mail, MapPin, Pencil, Phone, Trash2, X } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { deleteVendor, updateVendor, type AdminVendorDto } from '@/services/admin.service';
import { formatDate } from '@/utils/dateTime';
import { cn } from '@/lib/utils';
import { count, stageOf, STAGES, typeOf } from './vendorStage';

const button =
  'type-res-small inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-full px-5 font-semibold outline-none focus-visible:ring-2 focus-visible:ring-res-brand disabled:cursor-not-allowed disabled:opacity-50';

const errorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } })?.response?.data?.message ?? fallback;

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section>
    <h3 className="type-res-small mb-2 font-semibold text-res-ink">{title}</h3>
    <div className="type-res-small space-y-2 rounded-res-md bg-res-surface p-4 text-res-ink">
      {children}
    </div>
  </section>
);

const Step = ({ done, children }: { done: boolean; children: ReactNode }) => (
  <p className="flex items-center gap-2">
    <span
      className={cn(
        'flex size-5 shrink-0 items-center justify-center rounded-full',
        done ? 'bg-res-brand text-white' : 'bg-amber-100 text-amber-800'
      )}
    >
      {done ? <Check className="size-3" aria-hidden /> : <X className="size-3" aria-hidden />}
    </span>
    {children}
    <span className="sr-only">{done ? ', done' : ', missing'}</span>
  </p>
);

/** Only the fields the server saves for an existing business. */
const FIELDS = [
  ['businessName', 'Business name'],
  ['phone', 'Phone'],
  ['address', 'Address'],
  ['website', 'Website'],
  ['businessDescription', 'Description'],
] as const;

type Draft = Record<(typeof FIELDS)[number][0], string>;

function EditForm({
  vendor,
  onCancel,
  onSaved,
}: {
  vendor: AdminVendorDto;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const [draft, setDraft] = useState<Draft>(
    () => Object.fromEntries(FIELDS.map(([key]) => [key, vendor[key]])) as Draft
  );
  const [saving, setSaving] = useState(false);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    // Blank values are ignored by the server, so only send real changes.
    const changes = Object.fromEntries(
      FIELDS.map(([key]) => [key, draft[key].trim()] as const).filter(
        ([key, value]) => value && value !== vendor[key]
      )
    );
    if (!Object.keys(changes).length) return onCancel();
    setSaving(true);
    try {
      await updateVendor(vendor._id, changes);
      toast.success('Details saved.');
      onSaved();
    } catch (err) {
      toast.error(errorMessage(err, 'Could not save the details.'));
      setSaving(false);
    }
  };

  return (
    <form onSubmit={(e) => void save(e)} className="space-y-3">
      {FIELDS.map(([key, label]) => (
        <label key={key} className="type-res-small block font-semibold text-res-ink">
          {label}
          {key === 'businessDescription' ? (
            <Textarea
              className="mt-1 font-normal"
              value={draft[key]}
              onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
            />
          ) : (
            <Input
              className="mt-1 font-normal"
              value={draft[key]}
              onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
            />
          )}
        </label>
      ))}
      <div className="flex justify-end gap-2 pt-2">
        <button type="button" onClick={onCancel} className={cn(button, 'bg-res-surface')}>
          Cancel
        </button>
        <button type="submit" disabled={saving} className={cn(button, 'bg-res-brand text-white')}>
          {saving ? 'Saving…' : 'Save changes'}
        </button>
      </div>
    </form>
  );
}

function Details({
  vendor,
  onEdit,
  onDeleted,
}: {
  vendor: AdminVendorDto;
  onEdit: () => void;
  onDeleted: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const stage = STAGES[stageOf(vendor)];
  const StageIcon = stage.icon;
  const hasHistory = vendor.bookings + vendor.orders > 0;

  const remove = async () => {
    setDeleting(true);
    try {
      await deleteVendor(vendor._id);
      toast.success(`${vendor.businessName} was deleted.`);
      onDeleted();
    } catch (err) {
      toast.error(errorMessage(err, 'Could not delete this business.'));
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <p className={cn('type-res-small flex items-start gap-2 rounded-res-md p-3', stage.tone)}>
        <StageIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          <strong>{stage.label}.</strong> {stage.meaning}.
        </span>
      </p>

      <Section title="Setup checklist">
        <Step done={vendor.isOnboarded}>Profile completed</Step>
        <Step done={vendor.photoCount > 0}>Photos added</Step>
        <Step done={Boolean(vendor.bank)}>Bank account for payments</Step>
      </Section>

      <Section title="Contact">
        {vendor.email && (
          <a href={`mailto:${vendor.email}`} className="flex items-center gap-2 hover:underline">
            <Mail className="size-4 shrink-0" aria-hidden /> {vendor.email}
          </a>
        )}
        {vendor.phone && (
          <a href={`tel:${vendor.phone}`} className="flex items-center gap-2 hover:underline">
            <Phone className="size-4 shrink-0" aria-hidden /> {vendor.phone}
          </a>
        )}
        <p className="flex items-center gap-2">
          <MapPin className="size-4 shrink-0" aria-hidden /> {vendor.address || 'No address yet'}
        </p>
      </Section>

      <Section title="Money and activity">
        <p>
          Paid into:{' '}
          {vendor.bank
            ? `${vendor.bank.bankName}, account ending ${vendor.bank.accountLast4} (${vendor.bank.accountName})`
            : 'no bank account yet'}
        </p>
        <p>
          Pays Rhace:{' '}
          {vendor.billingModel === 'subscription' ? 'a monthly plan' : 'a percentage of each sale'}
        </p>
        <p>
          So far: {count(vendor.bookings, 'booking')} and {count(vendor.orders, 'order')}
        </p>
      </Section>

      {confirming ? (
        <div role="alert" className="type-res-small rounded-res-md bg-red-50 p-4 text-red-900">
          <p>
            Delete <strong>{vendor.businessName}</strong>? This removes the account for good.
          </p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className={cn(button, 'bg-white text-res-ink')}
            >
              Keep it
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={() => void remove()}
              className={cn(button, 'bg-red-600 text-white')}
            >
              {deleting ? 'Deleting…' : 'Delete for good'}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            disabled={hasHistory}
            onClick={() => setConfirming(true)}
            className={cn(button, 'px-3 text-red-700')}
          >
            <Trash2 className="size-4" aria-hidden /> Delete
          </button>
          <button type="button" onClick={onEdit} className={cn(button, 'bg-res-brand text-white')}>
            <Pencil className="size-4" aria-hidden /> Edit details
          </button>
          {hasHistory && (
            <p className="type-res-caption w-full text-res-ink-muted">
              Businesses with bookings or orders cannot be deleted, so their records are kept.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/** Everything about one business, with edit and delete. */
const VendorDialog = ({
  vendor,
  onClose,
  onChanged,
}: {
  vendor: AdminVendorDto;
  onClose: () => void;
  onChanged: () => void;
}) => {
  const [editing, setEditing] = useState(false);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{vendor.businessName || 'Unnamed business'}</DialogTitle>
          <p className="type-res-small text-res-ink-muted">
            {typeOf(vendor).label} · Joined {formatDate(vendor.createdAt, { fallback: 'unknown' })}
          </p>
        </DialogHeader>
        {editing ? (
          <EditForm
            vendor={vendor}
            onCancel={() => setEditing(false)}
            onSaved={() => {
              setEditing(false);
              onChanged();
            }}
          />
        ) : (
          <Details
            vendor={vendor}
            onEdit={() => setEditing(true)}
            onDeleted={() => {
              onClose();
              onChanged();
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
};

export default VendorDialog;
