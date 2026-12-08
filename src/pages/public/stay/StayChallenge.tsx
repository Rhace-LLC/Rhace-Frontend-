import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp';
import { guestStayApi, type ChallengeResult, type ResolvedRoom } from '@/services/stay.service';
import { cn } from '@/lib/utils';
import * as styles from './styles';
import { CentredPage } from './ui';

interface Props {
  room: ResolvedRoom | null;
  roomToken: string;
  onVerified: (result: ChallengeResult) => void;
}

/** Phase 1 identity challenge: last name and/or 4-digit guest PIN. */
const StayChallenge = ({ room, roomToken, onVerified }: Props) => {
  const [mode, setMode] = useState<'lastName' | 'pin'>(() =>
    room?.challenge.includes('lastName') ? 'lastName' : 'pin'
  );
  const [lastName, setLastName] = useState('');
  const [pin, setPin] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit =
    mode === 'lastName' ? lastName.trim().length > 0 : pin.replace(/\D/g, '').length === 4;

  const submit = async () => {
    if (!canSubmit || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const result = await guestStayApi.challenge({
        roomToken,
        ...(mode === 'lastName' ? { lastName: lastName.trim() } : { pin }),
        deviceLabel:
          typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 120) : undefined,
      });
      onVerified(result);
    } catch {
      setError('Could not verify your stay. Check the details and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <CentredPage>
      <div className="rounded-res-lg bg-res-brand p-6 text-center text-white">
        <span className="mx-auto mb-3 flex size-14 items-center justify-center rounded-full bg-white/15">
          <KeyRound className="size-6" />
        </span>
        <p className="text-sm font-semibold tracking-widest uppercase">
          {room?.hotelName ?? 'Welcome'}
        </p>
        <h1 className="mt-1 text-3xl font-bold">{room ? `Room ${room.roomLabel}` : 'Your stay'}</h1>
        <p className="mt-1 text-sm">Verify it&apos;s you to unlock ordering and your bill.</p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
        className={cn(styles.card, 'space-y-4 p-5')}
      >
        {room && room.challenge.length > 1 && (
          <div className="grid grid-cols-2 gap-1 rounded-full bg-res-surface p-1">
            {(['lastName', 'pin'] as const).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                onClick={() => {
                  setMode(m);
                  setError(null);
                }}
                className={cn(
                  'h-11 rounded-full text-sm font-semibold',
                  styles.focusRing,
                  mode === m ? 'bg-res-ink text-white' : 'text-slate-600'
                )}
              >
                {m === 'lastName' ? 'Last name' : 'Guest PIN'}
              </button>
            ))}
          </div>
        )}

        {mode === 'lastName' ? (
          <input
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            aria-label="Last name on the reservation"
            placeholder="Last name on the reservation"
            autoComplete="family-name"
            className={styles.field}
          />
        ) : (
          <>
            <div className="flex justify-center">
              <InputOTP
                maxLength={4}
                value={pin}
                onChange={setPin}
                inputMode="numeric"
                aria-label="4-digit guest PIN"
              >
                <InputOTPGroup>
                  {[0, 1, 2, 3].map((i) => (
                    <InputOTPSlot key={i} index={i} className="size-14 text-xl font-bold" />
                  ))}
                </InputOTPGroup>
              </InputOTP>
            </div>
            <p className="text-center text-xs text-slate-600">
              The 4-digit PIN from check-in (ask the front desk if you lost it).
            </p>
          </>
        )}

        {error && (
          <p role="alert" className="text-center text-sm text-red-700">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={!canSubmit || submitting}
          className={cn(styles.primaryButton, 'h-12 w-full')}
        >
          {submitting ? 'Verifying…' : 'Unlock my stay'}
        </button>
      </form>
    </CentredPage>
  );
};

export default StayChallenge;
