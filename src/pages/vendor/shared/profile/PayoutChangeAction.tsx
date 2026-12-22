import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Pencil } from 'lucide-react';
import { toast } from 'react-toastify';
import { Modal } from '@/components/others/RhaceModal';
import { useAuth } from '@/contexts/AuthContext';
import { PROFILE_QUERY_KEY, vendorProfileService } from '@/services/vendorProfile.service';
import { PayoutAccountEditor, PayoutLockedNote } from './PayoutAccountEditor';
import { useVendorProfile } from './useVendorProfile';

/**
 * "Change payout account" for the Payments page: opens the code-protected
 * editor in a modal, or explains the 7-day wait. `onChanged` lets the page
 * reload its own copy of the account.
 */
export function PayoutChangeAction({ onChanged }: { onChanged: () => void }) {
  const { setVendor } = useAuth();
  const queryClient = useQueryClient();
  const { data } = useVendorProfile();
  const [open, setOpen] = useState(false);

  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) => vendorProfileService.save('payout', body),
    onSuccess: (res) => {
      queryClient.setQueryData(PROFILE_QUERY_KEY, res);
      setVendor(res.vendor as never);
      toast.success('Payout account updated');
      setOpen(false);
      onChanged();
    },
    onError: (error) => {
      toast.error(
        (error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Could not update your payout account.'
      );
    },
  });

  if (!data) return null;
  const { payoutChange } = data;

  if (payoutChange.nextChangeAt) {
    return (
      <div className="mt-3">
        <PayoutLockedNote nextChangeAt={payoutChange.nextChangeAt} />
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="type-res-small mt-3 inline-flex cursor-pointer items-center gap-2 rounded-full bg-res-surface px-4 py-2 font-semibold text-res-ink transition-colors hover:text-res-brand"
      >
        <Pencil className="size-3.5" strokeWidth={1.75} /> Change payout account
      </button>
      <Modal
        isOpen={open}
        onClose={() => setOpen(false)}
        title="Change payout account"
        subtitle="Confirm with the code we email you. You can change it once every 7 days."
      >
        <PayoutAccountEditor
          change={payoutChange}
          saving={save.isPending}
          onCancel={() => setOpen(false)}
          onSave={async (body) => {
            try {
              await save.mutateAsync(body);
              return true;
            } catch {
              return false;
            }
          }}
        />
      </Modal>
    </>
  );
}
