import api from '@/lib/axios';
import type { FloorPlanApiEnvelope, PaginatedData, UnitReservationDto } from '@/types';

const unwrap = <T>(response: { data: unknown }): T => {
  const body = response.data as { data?: T } & T;
  return (body?.data ?? body) as T;
};

export interface DeskCounters {
  date: string;
  timeZone: string;
  arrivals: { expected: number; checkedIn: number; noShow: number; cancelled: number; total: number };
  departures: { due: number; checkedOut: number; overdue: number; total: number };
  inHouse: number;
  pendingExtensions: number;
}

export interface DeskReservation extends UnitReservationDto {
  group?: {
    totalAmount?: number;
    amountPaid?: number;
    paymentStatus?: string;
    currency?: string;
  };
  idType?: string;
  originalEnd?: string | null;
  createdAt?: string;
}

export interface ReservationListParams {
  date?: string;
  dateField?: 'start' | 'end';
  status?: string;
  search?: string;
  sort?: string;
  order?: 'asc' | 'desc';
  from?: string;
  to?: string;
  unitId?: string;
  page?: number;
  limit?: number;
}

export interface WalkInInput {
  blueprintId: string;
  unitId?: string;
  nights: number;
  checkOutTime?: string;
  guest: { name: string; phone: string; email?: string; idType?: string; idNumber?: string };
  partySize?: number;
  notes?: string;
  payment?: {
    mode: 'pay_now' | 'deposit' | 'pay_at_checkout';
    method?: 'cash' | 'pos' | 'card' | 'bank_transfer';
    amount?: number;
    reference?: string;
  };
  rateOverride?: { total: number; reason: string };
  checkInNow?: boolean;
  idempotencyKey: string;
}

export interface WalkInResult {
  reservation: DeskReservation | null;
  group: { totalAmount: number; amountPaid: number; paymentStatus: string } | null;
  stayPin?: string;
  duplicate: boolean;
}

export type ExtensionStatus =
  | 'requested'
  | 'countered'
  | 'approved'
  | 'declined'
  | 'cancelled'
  | 'expired'
  | 'applied';

export interface ExtensionCheck {
  reservationId: string;
  unitId: string;
  unitLabel: string;
  currentEnd: string;
  requestedEnd: string;
  nightsAdded: number;
  rate: number;
  total: number;
  currency: string;
  availability: 'available' | 'partial' | 'conflict';
  maxAvailableEnd: string | null;
  reason?: string;
  alternatives: Array<{ id: string; label: string }>;
}

export interface ExtensionDto {
  _id: string;
  reservation: string;
  unitId: string;
  unitLabel?: string | null;
  guestName?: string;
  requestedBy: 'guest' | 'staff';
  originalEnd: string;
  requestedEnd: string;
  nightsAdded: number;
  quote: { rate: number; total: number; currency: string };
  availability: 'available' | 'partial' | 'conflict';
  maxAvailableEnd?: string | null;
  note?: string;
  status: ExtensionStatus;
  declineReason?: string;
  counterEnd?: string | null;
  counterQuote?: { total?: number };
  createdAt: string;
  expiresAt: string;
}

export interface RoomOverview {
  unit: {
    _id: string;
    label: string;
    state: string;
    floorPlan?: string;
    blueprint?: { _id: string; name: string; basePrice?: number; currency?: string } | string;
  };
  reservation: DeskReservation | null;
  group: {
    _id: string;
    totalAmount: number;
    amountPaid: number;
    paymentStatus: string;
    currency?: string;
    offlinePayments?: Array<{ amount: number; method: string; reference?: string; at: string }>;
  } | null;
  stay: {
    _id: string;
    status: 'active' | 'closed';
    creditLimit: number;
    checkedInAt: string;
    guestName: string;
  } | null;
  folio: {
    _id: string;
    status: string;
    totals: { balance: number; overpaid?: number; availableCredit: number };
  } | null;
  orders: Array<{
    _id: string;
    status: string;
    total?: number;
    currency?: string;
    source?: string;
    createdAt: string;
  }>;
  requests: Array<{
    _id: string;
    order: string;
    name: string;
    quantity: number;
    routeTo?: string | null;
    prepStatus: string;
    notes?: string;
    createdAt: string;
  }>;
  activity: Array<{
    _id: string;
    action: string;
    fromState?: string;
    toState?: string;
    metadata?: Record<string, unknown>;
    createdAt: string;
  }>;
  extensions: ExtensionDto[];
  nextReservation: { guestName: string; start: string; end: string; status: string } | null;
}

export interface FrontDeskSettings {
  autoApproveExtensions: boolean;
  maxExtensionNights: number;
  requireGuestId: boolean;
  defaultCheckOutTime: string;
}

class FrontDeskService {
  async counters(date: string) {
    const res = await api.get('/front-desk/counters', { params: { date } });
    return unwrap<DeskCounters>(res);
  }

  async listReservations(params: ReservationListParams) {
    const res = await api.get<FloorPlanApiEnvelope<PaginatedData<DeskReservation>>>(
      '/reservations/unit',
      { params }
    );
    return res.data?.data?.items ?? [];
  }

  async roomOverview(unitId: string) {
    const res = await api.get(`/front-desk/rooms/${unitId}/overview`);
    return unwrap<RoomOverview>(res);
  }

  /** Rooms that have a room-service / service order still in flight. */
  async pendingRoomOrders() {
    const res = await api.get('/front-desk/rooms/pending-orders');
    return unwrap<Record<string, { count: number; status: string }>>(res);
  }

  async walkInRoomTypes(nights: number) {
    const res = await api.get('/front-desk/walk-in/room-types', { params: { nights } });
    return unwrap<WalkInRoomType[]>(res);
  }

  async walkIn(input: WalkInInput) {
    const res = await api.post('/front-desk/walk-in', input);
    return unwrap<WalkInResult>(res);
  }

  async recordPayment(
    reservationId: string,
    body: {
      amount: number;
      method: 'cash' | 'pos' | 'card' | 'bank_transfer';
      reference?: string;
      confirmDuplicate?: boolean;
    }
  ) {
    const res = await api.post(`/front-desk/reservations/${reservationId}/payments`, body);
    return unwrap<{ outstanding: number; amountPaid: number; paymentStatus: string }>(res);
  }

  async deskPayments(params: DeskPaymentParams) {
    const res = await api.get('/front-desk/payments', { params });
    return unwrap<DeskPaymentRow[]>(res);
  }

  async deskPaymentsCsv(params: DeskPaymentParams) {
    const res = await api.get('/front-desk/payments', { params: { ...params, format: 'csv' }, responseType: 'blob' });
    return res.data as Blob;
  }

  async checkExtension(reservationId: string, newEnd: string) {
    const res = await api.get(`/front-desk/reservations/${reservationId}/extend/check`, {
      params: { newEnd },
    });
    return unwrap<ExtensionCheck>(res);
  }

  async extend(
    reservationId: string,
    body: { newEnd: string; totalOverride?: number; reason?: string }
  ) {
    const res = await api.post(`/front-desk/reservations/${reservationId}/extend`, body);
    return unwrap<{ check: ExtensionCheck }>(res);
  }

  async listExtensions(status?: string) {
    const res = await api.get('/front-desk/extensions', { params: status ? { status } : undefined });
    return unwrap<ExtensionDto[]>(res);
  }

  async approveExtension(id: string, body: { totalOverride?: number; reason?: string } = {}) {
    const res = await api.post(`/front-desk/extensions/${id}/approve`, body);
    return unwrap<unknown>(res);
  }

  async declineExtension(id: string, reason?: string) {
    const res = await api.post(`/front-desk/extensions/${id}/decline`, { reason });
    return unwrap<unknown>(res);
  }

  async counterExtension(id: string, counterEnd: string) {
    const res = await api.post(`/front-desk/extensions/${id}/counter`, { counterEnd });
    return unwrap<unknown>(res);
  }

  async settings() {
    const res = await api.get('/front-desk/settings');
    return unwrap<FrontDeskSettings>(res);
  }

  async updateSettings(patch: Partial<FrontDeskSettings>) {
    const res = await api.patch('/front-desk/settings', patch);
    return unwrap<FrontDeskSettings>(res);
  }
}

export interface DeskPaymentRow {
  at: string;
  kind: 'Room' | 'Tab';
  guest: string;
  room: string;
  method: string;
  amount: number;
  reference: string;
  recordedBy: string;
}
export interface DeskPaymentParams {
  from?: string;
  to?: string;
  method?: string;
}

export const frontDeskService = new FrontDeskService();

export interface WalkInRoomType {
  _id: string;
  name: string;
  description: string;
  images: string[];
  basePrice: number;
  currency: string;
  capacity: number | null;
  maxCapacity: number | null;
  amenities: string[];
  totalUnits: number;
  availableUnits: number;
}

export const apiMessage = (error: unknown): string | undefined =>
  (error as { response?: { data?: { message?: string } } })?.response?.data?.message;
