import api from '@/lib/axios';

const unwrap = <T>(response: { data: unknown }): T => {
  const body = response.data as { data?: T } & T;
  return (body?.data ?? body) as T;
};

export interface ItemPerson {
  id?: string | null;
  name?: string | null;
  role?: string | null;
}

export interface RoomItem {
  key: string;
  name: string;
  quantity: number;
  /** Par level from the room type's shared list; null for items peculiar to this room. */
  par: number | null;
  shared: boolean;
  /** A shared item this room does not have. It can be restored. */
  setAside?: boolean;
  setAsideReason?: string;
  notes?: string;
  addedBy?: ItemPerson | null;
  updatedBy?: ItemPerson | null;
  updatedAt?: string | null;
  lastReplacedAt?: string | null;
  lastReplacedBy?: ItemPerson | null;
}

export interface RoomItemsResult {
  unit: { _id: string; label: string };
  items: RoomItem[];
}

export interface SharedItem {
  _id?: string;
  name: string;
  quantity: number;
  notes?: string;
}

export interface CatalogItem {
  _id: string;
  name: string;
  defaultQuantity: number;
  category: string;
}

export interface RoomStay {
  id: string;
  guestName: string;
  status: string;
  checkedInAt: string;
  checkedOutAt: string | null;
  current: boolean;
}

export interface RoomHistoryItem {
  id: string;
  at: string;
  category: 'room' | 'stay' | 'billing' | 'orders' | 'housekeeping';
  title: string;
  detail?: string;
  actor?: { name: string; role: string } | null;
  guest?: string | null;
}

export const roomItemsService = {
  async list(unitId: string) {
    return unwrap<RoomItemsResult>(await api.get(`/room-items/unit/${unitId}`));
  },
  async add(unitId: string, input: { name: string; quantity: number; notes?: string }) {
    return unwrap<RoomItemsResult>(await api.post(`/room-items/unit/${unitId}`, input));
  },
  async update(
    unitId: string,
    key: string,
    input: { action?: 'set' | 'replace' | 'restore'; quantity?: number; count?: number; notes?: string }
  ) {
    return unwrap<RoomItemsResult>(
      await api.patch(`/room-items/unit/${unitId}/${encodeURIComponent(key)}`, input)
    );
  },
  /** An item only this room has is removed; a shared item is set aside for this room (needs a reason). */
  async remove(unitId: string, key: string, reason?: string) {
    return unwrap<RoomItemsResult>(
      await api.delete(`/room-items/unit/${unitId}/${encodeURIComponent(key)}`, { data: { reason } })
    );
  },
  async catalog() {
    return unwrap<CatalogItem[]>(await api.get('/room-items/catalog'));
  },
  async addToCatalog(input: { name: string; defaultQuantity?: number; category?: string }) {
    return unwrap<CatalogItem[]>(await api.post('/room-items/catalog', input));
  },
  async retireFromCatalog(id: string) {
    return unwrap<CatalogItem[]>(await api.delete(`/room-items/catalog/${id}`));
  },
  async shared(blueprintId: string) {
    return unwrap<{ blueprint: { _id: string; name: string }; items: SharedItem[] }>(
      await api.get(`/room-items/blueprint/${blueprintId}`)
    );
  },
  async saveShared(blueprintId: string, items: SharedItem[]) {
    return unwrap<{ blueprint: { _id: string; name: string }; items: SharedItem[] }>(
      await api.put(`/room-items/blueprint/${blueprintId}`, { items })
    );
  },
  async history(
    unitId: string,
    params: { before?: string; limit?: number; stay?: string; category?: string } = {}
  ) {
    const res = await api.get(`/front-desk/rooms/${unitId}/history`, { params });
    return unwrap<{ items: RoomHistoryItem[]; nextBefore: string | null }>(res);
  },
  async stays(unitId: string) {
    return unwrap<RoomStay[]>(await api.get(`/front-desk/rooms/${unitId}/stays`));
  },
};
