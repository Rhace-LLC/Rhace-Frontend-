import { useQuery } from '@tanstack/react-query';
import { PROFILE_QUERY_KEY, vendorProfileService } from '@/services/vendorProfile.service';

/** The signed-in vendor's profile and how complete it is. Shared by the page and the nudges. */
export function useVendorProfile(enabled = true) {
  return useQuery({
    queryKey: PROFILE_QUERY_KEY,
    queryFn: () => vendorProfileService.get(),
    enabled,
    staleTime: 60_000,
  });
}
