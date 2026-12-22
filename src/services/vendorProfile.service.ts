import api from '@/lib/axios';

export type ProfileSection = 'brand' | 'business' | 'payout' | 'venue';
export type VenueType = 'hotel' | 'restaurant' | 'club';

export interface ProfileCompletion {
  percent: number;
  sections: Record<ProfileSection, boolean>;
  missing: Array<{ section: ProfileSection; label: string }>;
  isLive: boolean;
}

/** The vendor document as the profile page edits it (loose on purpose: fields vary by venue type). */
export type ProfileVendor = Record<string, any> & {
  _id: string;
  vendorType?: VenueType;
  businessName?: string;
};

export interface ProfileResponse {
  vendor: ProfileVendor;
  completion: ProfileCompletion;
  /** Whether a payout account is on file and when it may next change. */
  payoutChange: { hasAccount: boolean; nextChangeAt: string | null };
}

export const PROFILE_QUERY_KEY = ['vendor-profile'] as const;

export const vendorProfileService = {
  async get(): Promise<ProfileResponse> {
    const res = await api.get('/vendors/me/profile');
    return res.data;
  },
  async save(
    section: ProfileSection,
    body: Record<string, unknown>
  ): Promise<ProfileResponse & { message: string }> {
    const res =
      section === 'payout'
        ? await api.put('/vendors/me/profile/payout', body)
        : await api.patch(`/vendors/me/profile/${section}`, body);
    return res.data;
  },
  async setType(vendorType: VenueType): Promise<ProfileResponse> {
    const res = await api.put('/vendors/me/profile-type', { vendorType });
    return res.data;
  },
  /** Email a one-time code needed to change an existing payout account. */
  async requestPayoutCode(): Promise<{ message: string }> {
    const res = await api.post('/vendors/me/payout/code');
    return res.data;
  },
  async banks(): Promise<Array<{ name: string; code: string }>> {
    const res = await api.get('/payments/banks');
    return res.data.data;
  },
  async verifyAccount(accountNumber: string, bankCode: string): Promise<string> {
    const res = await api.get('/payments/verify-account', {
      params: { account_number: accountNumber, bank_code: bankCode },
    });
    return res.data.accountName;
  },
};
