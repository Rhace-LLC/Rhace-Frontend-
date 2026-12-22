import { useEffect, useState } from 'react';
import { BadgeCheck, Loader2, Lock, Mail, ShieldCheck } from 'lucide-react';
import { toast } from 'react-toastify';
import { FormField, fieldClass } from '@/components/ui/form-field';
import { formatDate } from '@/utils/dateTime';
import { vendorProfileService } from '@/services/vendorProfile.service';
import { ACCOUNT_NUMBER_REGEX } from './options';

export interface PayoutChangeInfo {
  hasAccount: boolean;
  /** Earliest time the account may change again (ISO), or null when free to change. */
  nextChangeAt: string | null;
}

const messageOf = (error: unknown, fallback: string) =>
  (error as { response?: { data?: { message?: string; error?: string } } })?.response?.data
    ?.message ||
  (error as { response?: { data?: { error?: string } } })?.response?.data?.error ||
  fallback;

/**
 * Add or change the payout account. Adding the first account is open; changing
 * an existing one needs a 6-digit code emailed to the vendor, and is limited to
 * once every 7 days (the server enforces both).
 */
export function PayoutAccountEditor({
  change,
  saving,
  onSave,
  onCancel,
}: {
  change: PayoutChangeInfo;
  saving: boolean;
  /** Resolves true when the server accepted the new account. */
  onSave: (body: Record<string, unknown>) => Promise<boolean>;
  onCancel?: () => void;
}) {
  const needsCode = change.hasAccount;
  const [banks, setBanks] = useState<Array<{ name: string; code: string }>>([]);
  const [bankCode, setBankCode] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [otp, setOtp] = useState('');

  useEffect(() => {
    vendorProfileService
      .banks()
      .then(setBanks)
      .catch(() => toast.error('Could not load the bank list'));
  }, []);

  const verify = async () => {
    if (!bankCode) return setError('Select a bank');
    if (!ACCOUNT_NUMBER_REGEX.test(accountNumber.trim())) {
      return setError('Account number must be exactly 10 digits');
    }
    setError('');
    setVerifying(true);
    setAccountName('');
    try {
      setAccountName(await vendorProfileService.verifyAccount(accountNumber.trim(), bankCode));
    } catch (err) {
      setError(messageOf(err, 'Verification failed. Please check the details and try again.'));
    } finally {
      setVerifying(false);
    }
  };

  const sendCode = async () => {
    setSending(true);
    try {
      const res = await vendorProfileService.requestPayoutCode();
      setCodeSent(true);
      toast.success(res.message);
    } catch (err) {
      toast.error(messageOf(err, 'Could not send the code. Please try again.'));
    } finally {
      setSending(false);
    }
  };

  const save = () =>
    onSave({
      bankCode,
      accountNumber: accountNumber.trim(),
      accountName,
      bankName: banks.find((b) => b.code === bankCode)?.name ?? '',
      ...(needsCode ? { otp: otp.trim() } : {}),
    });

  const canSave = Boolean(accountName) && (!needsCode || /^\d{6}$/.test(otp.trim()));

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <FormField label="Bank" required>
          <select
            className={fieldClass}
            value={bankCode}
            onChange={(e) => {
              setBankCode(e.target.value);
              setAccountName('');
            }}
          >
            <option value="">{banks.length ? 'Select your bank' : 'Loading banks…'}</option>
            {banks.map((b) => (
              <option key={b.code} value={b.code}>
                {b.name}
              </option>
            ))}
          </select>
        </FormField>
        <FormField label="Account number" required hint="10 digits">
          <input
            inputMode="numeric"
            maxLength={10}
            className={fieldClass}
            placeholder="0123456789"
            value={accountNumber}
            onChange={(e) => {
              setAccountNumber(e.target.value.replace(/\D/g, ''));
              setAccountName('');
            }}
          />
        </FormField>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => void verify()}
          disabled={verifying || !bankCode || !accountNumber}
          className="type-res-body inline-flex cursor-pointer items-center gap-2 rounded-full bg-res-surface px-5 py-2.5 font-semibold text-res-ink transition-colors hover:text-res-brand disabled:cursor-not-allowed disabled:opacity-60"
        >
          {verifying ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <ShieldCheck className="size-4" strokeWidth={1.75} />
          )}
          Verify account
        </button>
        {accountName && (
          <span className="type-res-body inline-flex items-center gap-1.5 font-semibold text-res-brand">
            <BadgeCheck className="size-4" strokeWidth={1.75} /> {accountName}
          </span>
        )}
      </div>
      {error && <p className="type-res-small text-red-600">{error}</p>}

      {needsCode && (
        <div className="space-y-3 rounded-res-sm bg-res-surface p-4">
          <p className="type-res-small text-res-ink-muted">
            To protect your earnings, changing your payout account needs a code we email to you. You
            can change it once every 7 days.
          </p>
          <div className="flex flex-wrap items-end gap-3">
            <button
              type="button"
              onClick={() => void sendCode()}
              disabled={sending || !accountName}
              className="type-res-body inline-flex cursor-pointer items-center gap-2 rounded-full bg-res-card px-5 py-2.5 font-semibold text-res-ink shadow-res-low transition-colors hover:text-res-brand disabled:cursor-not-allowed disabled:opacity-60"
            >
              {sending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Mail className="size-4" strokeWidth={1.75} />
              )}
              {codeSent ? 'Resend code' : 'Email me a code'}
            </button>
            <FormField
              label="6-digit code"
              hint={codeSent ? 'Check your email' : 'Verify the account first'}
            >
              <input
                inputMode="numeric"
                maxLength={6}
                autoComplete="one-time-code"
                className={`${fieldClass} w-40 tracking-[0.3em]`}
                placeholder="000000"
                value={otp}
                disabled={!codeSent}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
              />
            </FormField>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-3">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="type-res-body cursor-pointer rounded-full px-5 py-2.5 font-semibold text-res-ink-muted transition-colors hover:text-res-ink"
          >
            Cancel
          </button>
        )}
        <button
          type="button"
          onClick={() => void save()}
          disabled={saving || !canSave}
          className="type-res-body inline-flex cursor-pointer items-center gap-2 rounded-full bg-res-brand px-6 py-2.5 font-semibold text-res-ink-inverted shadow-res-low transition-all outline-none hover:bg-res-brand-hover focus-visible:ring-2 focus-visible:ring-res-brand focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {saving ? 'Saving…' : 'Save payout account'}
        </button>
      </div>
    </div>
  );
}

/** Shown instead of the editor while the 7-day wait is running. */
export function PayoutLockedNote({ nextChangeAt }: { nextChangeAt: string }) {
  return (
    <p className="type-res-small flex items-center gap-2 text-res-ink-muted">
      <Lock className="size-4 shrink-0" strokeWidth={1.75} />
      Your payout account was changed recently. You can change it again on{' '}
      {formatDate(nextChangeAt)}.
    </p>
  );
}
