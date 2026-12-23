import api from '@/lib/axios';
import { getStaffRefreshToken, setStaffRefreshToken } from '@/lib/storage';

export type StaffRole =
  | 'manager'
  | 'waiter'
  | 'chef'
  | 'bartender'
  | 'vip_host'
  | 'bar_staff'
  | 'front_desk'
  | 'housekeeping'
  | 'service_staff'
  | 'cashier'
  | 'staff';

export interface StaffMember {
  _id: string;
  id?: string;
  name: string;
  email: string;
  phone?: string;
  staffId?: string;
  jobTitle?: string;
  role: StaffRole | string;
  status: 'invited' | 'active' | 'suspended';
  photo?: string;
  branch?: { _id: string; name?: string } | string;
  vendor?: string;
  /** Department codes a service_staff member works (e.g. 'spa'). */
  serviceDepartments?: string[];
  lastLoginAt?: string;
  createdAt?: string;
  permissions?: Record<string, boolean>;
}

export interface StaffListParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  role?: string;
  branch?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface InviteStaffInput {
  name: string;
  email: string;
  role: StaffRole | string;
  phone?: string;
  branch?: string;
  validHours?: number;
  serviceDepartments?: string[];
}

export interface StaffShiftDto {
  _id: string;
  staff: string | { _id: string; name?: string; role?: string; staffId?: string; photo?: string };
  date: string;
  clockInAt: string;
  clockOutAt?: string | null;
  minutesWorked?: number;
  status: 'open' | 'closed';
  note?: string;
}

/** Populated unit details returned on an assignment's `refId`. */
export interface StaffAssignmentUnit {
  _id: string;
  label?: string;
  floorId?: string;
  sectionId?: string;
  blueprint?: string;
  vertical?: string;
  state?: string;
  isReservable?: boolean;
}

/** Slot role on a unit's roster — exactly one active `lead` per unit (plan §3). */
export type StaffAssignmentRole = 'lead' | 'support';
export type StaffAssignmentStatus = 'active' | 'released';
export type StaffAssignmentWindow = 'day' | 'lunch' | 'dinner';

export interface StaffAssignmentDto {
  _id: string;
  staff: string | { _id: string; name?: string; role?: string; staffId?: string; photo?: string };
  date: string;
  type: 'table' | 'room' | 'zone';
  /** Unit id, or the populated unit document (backend enriches this on list). */
  refId: string | StaffAssignmentUnit | null;
  /** Slot semantics (plan §4.1) — absent on legacy rows (treated as lead/active). */
  role?: StaffAssignmentRole;
  status?: StaffAssignmentStatus;
  window?: StaffAssignmentWindow;
  releasedAt?: string | null;
  releaseReason?: string;
  label?: string;
  floorPlan?: string;
  note?: string;
  assignedBy?: string | null;
  createdAt?: string;
}

/** The unit id regardless of whether `refId` is an id string or a populated unit. */
export const assignmentUnitId = (refId: StaffAssignmentDto['refId']): string => {
  if (!refId) return '';
  return typeof refId === 'string' ? refId : refId._id;
};

/** The populated unit document, or null when the API returned a bare id. */
export const assignmentUnit = (refId: StaffAssignmentDto['refId']): StaffAssignmentUnit | null =>
  refId && typeof refId === 'object' ? refId : null;

/** Legacy rows predate the role field — they were all leads (plan §6.3). */
export const assignmentRole = (a: Pick<StaffAssignmentDto, 'role'>): StaffAssignmentRole =>
  a.role ?? 'lead';

/** Legacy rows predate the status field — they were all active (plan §6.3). */
export const assignmentIsActive = (a: Pick<StaffAssignmentDto, 'status'>): boolean =>
  (a.status ?? 'active') === 'active';

/** The staff display name whether the row is populated or a bare id. */
export const assignmentStaffName = (staff: StaffAssignmentDto['staff']): string =>
  typeof staff === 'object' && staff ? staff.name || 'Staff' : 'Staff';

/** The staff id whether the row is populated or a bare id. */
export const assignmentStaffId = (staff: StaffAssignmentDto['staff']): string => {
  if (typeof staff === 'object') return staff?._id ?? '';
  return staff ?? '';
};

/** One unit's roster group — the Roster Board payload (plan §5.3 `grouped=true`). */
export interface StaffAssignmentGroupDto {
  refId: string;
  unit: StaffAssignmentUnit | null;
  type: 'table' | 'room' | 'zone';
  capacity: number;
  count: number;
  lead: StaffAssignmentDto | null;
  support: StaffAssignmentDto[];
}

export interface StaffActivityDto {
  _id: string;
  staff: { _id: string; name?: string; role?: string } | string;
  staffName?: string;
  action: string;
  entity?: string;
  entityId?: string;
  subjectLabel?: string;
  category?: ActivityCategory;
  severity?: ActivitySeverity;
  metadata?: Record<string, unknown>;
  at: string;
}

export type ActivityCategory =
  | 'orders'
  | 'floor'
  | 'stays'
  | 'service'
  | 'housekeeping'
  | 'cash'
  | 'team'
  | 'security'
  | 'catalogue';
export type ActivitySeverity = 'info' | 'notable' | 'sensitive';

export interface ActivityQuery {
  from?: string;
  to?: string;
  staffId?: string;
  category?: string;
  severity?: string;
  role?: string;
  q?: string;
  page?: number;
  limit?: number;
}

export interface ActivitySummary {
  total: number;
  sensitive: number;
  byCategory: Record<ActivityCategory, number>;
}

/** Floor events a staff member reports themselves. */
export type FloorEventAction =
  | 'waiter_call_answered'
  | 'guest_arrived'
  | 'issue_reported'
  | 'item_delayed'
  | 'ticket_bumped';

export interface StaffReportRow {
  _id: string | null;
  salesVolume?: number;
  orderCount?: number;
  totalPrepMs?: number;
  voidCount?: number;
  refundCount?: number;
  refundAmount?: number;
  turnoverCount?: number;
  avgTurnoverMs?: number | null;
}

export interface StaffAttendanceRow {
  _id: string;
  shifts: number;
  /** Finished shifts only. */
  minutesWorked: number;
}

export interface StaffFloorWorkRow {
  _id: string;
  checkIns: number;
  checkOuts: number;
  madeReady: number;
  statusChanges: number;
  paymentCount: number;
  paymentAmount: number;
}

export interface StaffReports {
  attendance: StaffAttendanceRow[];
  floorWork: StaffFloorWorkRow[];
  sales: StaffReportRow[];
  prepSpeed: StaffReportRow[];
  voids: StaffReportRow[];
  refunds: StaffReportRow[];
  turnover: StaffReportRow[];
  dateRange: { from?: string; to?: string };
}

export interface StaffBranchOption {
  _id: string;
  name: string;
}

class StaffService {
  /** Stores the access + rotating refresh tokens a staff session runs on. */
  private persistSession(data: {
    accessToken?: string;
    token?: string;
    refreshToken?: string;
  }): void {
    const token = data.accessToken || data.token;
    if (token) sessionStorage.setItem('token', token);
    if (data.refreshToken) setStaffRefreshToken(data.refreshToken);
  }

  // ── Staff auth (public) ────────────────────────────────────────────────────
  async login(email: string, password: string) {
    const res = await api.post('/staff/auth/login', { email, password });
    this.persistSession(res.data);
    return res.data;
  }

  /** Revokes the refresh token server-side; safe to call with no session. */
  async logout() {
    const refreshToken = getStaffRefreshToken();
    try {
      if (refreshToken) await api.post('/staff/auth/logout', { refreshToken });
    } catch {
      // Logging out locally must succeed even if the server call fails.
    } finally {
      setStaffRefreshToken(null);
    }
  }

  async acceptInvite(inviteToken: string) {
    const res = await api.post('/staff/auth/accept-invite', { inviteToken });
    return res.data;
  }

  async setPassword(resetToken: string, password: string) {
    const res = await api.post('/staff/auth/set-password', { resetToken, password });
    this.persistSession(res.data);
    return res.data;
  }

  async forgotPassword(email: string) {
    const res = await api.post('/staff/auth/forgot-password', { email });
    return res.data;
  }

  async resetPassword(token: string, password: string) {
    const res = await api.post('/staff/auth/reset-password', { token, password });
    return res.data;
  }

  // ── Staff management (vendor admin) ────────────────────────────────────────
  async createStaff(data: Record<string, unknown>) {
    const res = await api.post('/staff', data);
    return res.data;
  }

  async inviteStaff(data: InviteStaffInput) {
    const res = await api.post('/staff/invite', data);
    return res.data as { staff: StaffMember; acceptUrl?: string };
  }

  async getStaff(params: StaffListParams = {}) {
    const res = await api.get('/staff', { params });
    return res.data as { docs: StaffMember[]; total: number; page: number; pages: number };
  }

  async getStaffById(id: string) {
    const res = await api.get(`/staff/${id}`);
    return res.data as StaffMember;
  }

  async updateStaff(id: string, data: Record<string, unknown>) {
    const res = await api.put(`/staff/${id}`, data);
    return res.data as StaffMember;
  }

  async updateStaffRole(id: string, role: string, serviceDepartments?: string[]) {
    const res = await api.patch(`/staff/${id}/roles`, { role, serviceDepartments });
    return res.data as StaffMember;
  }

  async toggleStatus(id: string, status?: 'active' | 'suspended' | 'invited') {
    const res = await api.patch(`/staff/${id}/status`, status ? { status } : {});
    return res.data as StaffMember;
  }

  async deleteStaff(id: string) {
    const res = await api.delete(`/staff/${id}`);
    return res.data;
  }

  async resendInvite(staffId: string) {
    const res = await api.post(`/staff/${staffId}/resend-invite`);
    return res.data as { message: string; acceptUrl?: string };
  }

  async revokeStaff(staffId: string) {
    const res = await api.post(`/staff/${staffId}/revoke`);
    return res.data;
  }

  async exportCsv(format: 'csv' | 'xlsx' = 'csv') {
    const res = await api.get('/staff/export-csv', { params: { format }, responseType: 'blob' });
    return res.data as Blob;
  }

  // ── Shifts / attendance ────────────────────────────────────────────────────
  async clockIn(note?: string) {
    const res = await api.post('/staff/shifts/clock-in', { note });
    return res.data as StaffShiftDto;
  }

  async clockOut() {
    const res = await api.post('/staff/shifts/clock-out');
    return res.data as StaffShiftDto;
  }

  async getCurrentShift() {
    const res = await api.get('/staff/shifts/current');
    return res.data as { shift: StaffShiftDto | null };
  }

  async getLiveShifts() {
    const res = await api.get('/staff/shifts/live');
    return res.data as { docs: StaffShiftDto[]; total: number };
  }

  async getShifts(params: { date?: string; staffId?: string; status?: string } = {}) {
    const res = await api.get('/staff/shifts', { params });
    return res.data as { docs: StaffShiftDto[]; total: number };
  }

  /** Auto clock-out limit; `null` means off. */
  async getShiftSettings() {
    const res = await api.get('/staff/shifts/settings');
    return res.data as { maxShiftHours: number | null };
  }

  async updateShiftSettings(maxShiftHours: number | null) {
    const res = await api.put('/staff/shifts/settings', { maxShiftHours });
    return res.data as { maxShiftHours: number | null; closed: number };
  }

  // ── Roster assignments ─────────────────────────────────────────────────────
  async createAssignment(data: {
    staff: string;
    date?: string;
    type: 'table' | 'room' | 'zone';
    refId: string;
    label?: string;
    note?: string;
    /** Slot role — defaults to lead (the unit's owner). */
    role?: StaffAssignmentRole;
    /** One-click takeover: release the current lead first (plan §9.2). */
    reassign?: boolean;
  }) {
    const res = await api.post('/staff/assignments', data);
    return res.data as StaffAssignmentDto;
  }

  async getAssignments(
    params: {
      date?: string;
      staffId?: string;
      type?: string;
      unitId?: string;
      status?: 'active' | 'released' | 'all';
      window?: StaffAssignmentWindow;
    } = {}
  ) {
    const res = await api.get('/staff/assignments', { params });
    return res.data as { docs: StaffAssignmentDto[]; total: number };
  }

  /** Unit-grouped roster for the Roster Board (plan §5.3/§6.1). */
  async getGroupedAssignments(
    params: { date?: string; type?: string; window?: StaffAssignmentWindow } = {}
  ) {
    const res = await api.get('/staff/assignments', {
      params: { ...params, grouped: true },
    });
    return res.data as { docs: StaffAssignmentGroupDto[]; total: number; grouped: boolean };
  }

  /** Change a slot's role (lead ⇄ support) — plan §5 lifecycle. */
  async updateAssignment(id: string, role: StaffAssignmentRole) {
    const res = await api.patch(`/staff/assignments/${id}`, { role });
    return res.data as StaffAssignmentDto;
  }

  /** Soft release — staff may release their own rows (plan §5, B3/B9). */
  async releaseAssignment(id: string, reason?: 'manual' | 'reassigned' | 'released_self') {
    const res = await api.patch(`/staff/assignments/${id}/release`, reason ? { reason } : {});
    return res.data as StaffAssignmentDto;
  }

  /** Atomic lead hand-off (plan §5, B7). */
  async reassignAssignment(id: string, staffId: string) {
    const res = await api.patch(`/staff/assignments/${id}/reassign`, { staffId });
    return res.data as StaffAssignmentDto;
  }

  /** Staff self-service claim/release (plan §5, B9). */
  async selfAssign(input: {
    refId: string;
    action: 'claim' | 'release';
    role?: StaffAssignmentRole;
  }) {
    const res = await api.post('/staff/assignments/self', input);
    return res.data as StaffAssignmentDto;
  }

  /** Who holds a slot on this unit today (plan §5.3). */
  async getUnitStaff(unitId: string, date?: string) {
    const res = await api.get(`/staff/units/${unitId}/staff`, {
      params: date ? { date } : undefined,
    });
    return res.data as {
      docs: {
        _id: string;
        staff: StaffAssignmentDto['staff'];
        role: StaffAssignmentRole;
        type: string;
        date: string;
      }[];
      total: number;
    };
  }

  /** Auto-distribute open units across clocked-in staff (plan §5.3, Phase 3). */
  async balanceAssignments(date?: string) {
    const res = await api.post('/staff/assignments/balance', date ? { date } : {});
    return res.data as {
      created: { unitId: string; staffId: string; role: string }[];
      total: number;
    };
  }

  async deleteAssignment(id: string) {
    const res = await api.delete(`/staff/assignments/${id}`);
    return res.data;
  }

  // ── Activity & reports ─────────────────────────────────────────────────────
  async getActivity(params: ActivityQuery = {}) {
    const res = await api.get('/staff/activity', { params });
    return res.data as { docs: StaffActivityDto[]; total: number; page: number; pages: number };
  }

  async getActivitySummary(params: ActivityQuery = {}) {
    const res = await api.get('/staff/activity/summary', { params });
    return res.data as ActivitySummary;
  }

  /** The signed-in staff member's own entries. */
  async getMyActivity(params: ActivityQuery = {}) {
    const res = await api.get('/staff/me/activity', { params });
    return res.data as { docs: StaffActivityDto[]; total: number; page: number; pages: number };
  }

  /** Hub card numbers for the caller's own role. */
  async getMyCounters(params?: { serviceFrom?: string; serviceTo?: string }) {
    const res = await api.get('/staff/me/counters', { params });
    return (res.data?.data ?? {}) as Record<string, number | boolean | Record<string, number>>;
  }

  async reportFloorEvent(input: {
    action: FloorEventAction;
    entity?: string;
    entityId?: string;
    label?: string;
    note?: string;
  }) {
    await api.post('/staff/activity/events', input);
  }

  async getReports(
    params: { from?: string; to?: string; branchId?: string; staffId?: string } = {}
  ) {
    const res = await api.get('/staff/reports', { params });
    return res.data as StaffReports;
  }

  /** Branches present among this vendor's staff (for report/roster filters). */
  async listBranches() {
    const res = await api.get('/staff/branches');
    return res.data as { docs: StaffBranchOption[] };
  }
}

export const staffService = new StaffService();
