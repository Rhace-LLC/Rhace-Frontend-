import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { Clock, History, LayoutDashboard, LogOut, Loader2, UserRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { useAuth } from '@/contexts/AuthContext';
import { staffService, type StaffShiftDto } from '@/services/staff.service';
import { staffRoleLabel } from './roles';
import { formatTime } from '@/utils/dateTime';
import ClockInGate from './ClockInGate';

const SKIP_KEY = 'rhace_staff_clockin_skipped';

export default function StaffLayout() {
  const { staff, logout } = useAuth();
  const navigate = useNavigate();
  const [shift, setShift] = useState<StaffShiftDto | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  // Until we know, show neither the gate nor the dashboard, so neither flashes.
  const [shiftKnown, setShiftKnown] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [skipped, setSkipped] = useState(() => {
    try {
      return sessionStorage.getItem(SKIP_KEY) === '1';
    } catch {
      return false;
    }
  });
  const { pathname } = useLocation();
  const hadShift = useRef(false);

  const loadShift = useCallback(async () => {
    try {
      const res = await staffService.getCurrentShift();
      // On shift a moment ago and not now, without pressing Clock out: the venue's auto clock-out.
      if (hadShift.current && !res.shift) setNote('You were clocked out automatically. Clock in to carry on.');
      hadShift.current = Boolean(res.shift);
      setShift(res.shift);
    } catch {
      // ignore
    } finally {
      setShiftKnown(true);
    }
  }, []);

  useEffect(() => {
    loadShift();
    // Catches an automatic clock-out while the page stays open.
    const timer = setInterval(loadShift, 5 * 60_000);
    return () => clearInterval(timer);
  }, [loadShift]);

  const handleClockToggle = async () => {
    try {
      setIsBusy(true);
      if (shift) {
        await staffService.clockOut();
        toast.success('Clocked out');
        hadShift.current = false;
        setNote(null);
        setShift(null);
      } else {
        const created = await staffService.clockIn();
        toast.success('Clocked in');
        hadShift.current = true;
        setNote(null);
        setShift(created);
      }
    } catch (error) {
      toast.error(
        (error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Clock action failed'
      );
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="sticky top-0 z-40 border-b bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <Link to="/staff" className="flex items-center gap-2 font-semibold text-[#0A6C6D]">
              <LayoutDashboard className="w-5 h-5" />
              Staff Workspace
            </Link>
            <Badge variant="outline" className="gap-1">
              <UserRound className="w-3 h-3" />
              {staff?.name ?? 'Staff'} · {staffRoleLabel(staff?.role)}
            </Badge>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/staff/activity"
              aria-label="My activity"
              title="My activity"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground hover:bg-gray-100 hover:text-foreground"
            >
              <History className="h-4 w-4" />
            </Link>
            <NotificationBell allHref="/staff/notifications" />
            {shift && (
              <span className="hidden sm:flex items-center gap-1 text-xs text-muted-foreground">
                <span className="w-2 h-2 rounded-full bg-green-500" />
                On shift since {formatTime(shift.clockInAt)}
              </span>
            )}
            <Button
              size="sm"
              variant={shift ? 'outline' : 'default'}
              onClick={handleClockToggle}
              disabled={isBusy}
              className={shift ? '' : 'bg-[#0A6C6D] hover:bg-[#085a5b]'}
            >
              {isBusy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Clock className="w-4 h-4 mr-1" />
              )}
              {shift ? 'Clock out' : 'Clock in'}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={async () => {
                // Revoke the refresh token before tearing the local session down.
                await staffService.logout();
                logout('staff');
                navigate('/auth/staff/login');
              }}
            >
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl p-4 md:p-6">
        {!shiftKnown ? (
          <div className="mx-auto mt-24 h-40 max-w-md animate-pulse rounded-res-md bg-res-surface" />
        ) : !shift && !skipped && !pathname.startsWith('/staff/activity') && !pathname.startsWith('/staff/notifications') ? (
          <ClockInGate
            name={staff?.name ?? ''}
            roleLabel={staffRoleLabel(staff?.role)}
            busy={isBusy}
            note={note}
            onClockIn={handleClockToggle}
            onSkip={
              staff?.role === 'manager'
                ? () => {
                    try {
                      sessionStorage.setItem(SKIP_KEY, '1');
                    } catch {
                      // ignore
                    }
                    setSkipped(true);
                  }
                : undefined
            }
          />
        ) : (
          <Outlet context={{ shift, reloadShift: loadShift }} />
        )}
      </main>
    </div>
  );
}
