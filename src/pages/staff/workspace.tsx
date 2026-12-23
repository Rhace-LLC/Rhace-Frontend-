import { useEffect, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { ClipboardList } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/contexts/AuthContext';
import { staffService, assignmentUnitId, type StaffAssignmentDto } from '@/services/staff.service';
import { slugForStaffRole, staffRoleLabel } from './roles';
import MyStationsCard from './components/MyStationsCard';
import { formatLongDay } from '@/utils/dateTime';

const assignmentTypeLabel = (type: string) =>
  type === 'room' ? 'Room' : type === 'zone' ? 'Zone' : 'Table';

/**
 * Fallback for a role without a hub of its own (today only the retired
 * General Staff role). Every other role has a card hub with sub-pages; see
 * `pages/staff/hubs`. A role that lands here shows what it is assigned to.
 */
export default function StaffWorkspace() {
  const { staff } = useAuth();
  const { role: roleParam } = useParams();
  // UX-level gate: a staff member only ever sees their own workspace. Every write
  // is still authorised server-side, so this is not the security boundary.
  const ownSlug = slugForStaffRole(staff?.role);
  const isOwnWorkspace = Boolean(ownSlug) && roleParam === ownSlug;
  const role = staff?.role ?? 'staff';

  const [assignments, setAssignments] = useState<StaffAssignmentDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!isOwnWorkspace) return;
    staffService
      .getAssignments()
      .then((res) => setAssignments(res.docs || []))
      .catch(() => toast.error('Failed to load workspace data'))
      .finally(() => setIsLoading(false));
  }, [isOwnWorkspace]);

  if (!isOwnWorkspace) {
    return <Navigate to={ownSlug ? `/staff/${ownSlug}` : '/staff'} replace />;
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{staffRoleLabel(role)} Workspace</h1>
        <p className="text-sm text-muted-foreground">{formatLongDay(new Date())}</p>
      </div>

      <MyStationsCard unitType="table" />

      {assignments.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ClipboardList className="w-4 h-4" /> Assigned today
              <Badge variant="secondary">{assignments.length}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {assignments.map((a) => (
                <Badge key={a._id} variant="outline" className="capitalize">
                  {assignmentTypeLabel(a.type)}: {a.label || assignmentUnitId(a.refId)}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <p className="text-sm text-muted-foreground">
        This role has no workspace of its own. Ask your manager to move you to a role that fits your
        job. Use the clock in the header to start and end your shift.
      </p>
    </div>
  );
}
