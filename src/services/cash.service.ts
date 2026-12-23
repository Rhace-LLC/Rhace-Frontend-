import api from '@/lib/axios';

export interface CashSessionDto {
  _id: string;
  staff?: { _id: string; name?: string; role?: string } | string;
  status: 'open' | 'closed';
  openingFloat: number;
  openedAt: string;
  drops: { amount: number; note?: string; at: string }[];
  closedAt?: string | null;
  countedCash?: number;
  expectedCash?: number;
  variance?: number;
  note?: string;
}

const unwrap = <T>(res: { data: { data?: T } }): T => res.data.data as T;

export const cashApi = {
  async current(): Promise<CashSessionDto | null> {
    return unwrap<CashSessionDto | null>(await api.get('/cash/till'));
  },
  async open(openingFloat: number): Promise<CashSessionDto> {
    return unwrap<CashSessionDto>(await api.post('/cash/till/open', { openingFloat }));
  },
  async drop(amount: number, note?: string): Promise<CashSessionDto> {
    return unwrap<CashSessionDto>(await api.post('/cash/till/drop', { amount, note }));
  },
  async close(countedCash: number, note?: string): Promise<CashSessionDto> {
    return unwrap<CashSessionDto>(await api.post('/cash/till/close', { countedCash, note }));
  },
  async sessions(): Promise<CashSessionDto[]> {
    return unwrap<CashSessionDto[]>(await api.get('/cash/sessions')) ?? [];
  },
};
