import { apiClient } from '@/api/client';
import type { ApiResponse, Sponsor, VendorProfile, VendorReview } from '@/types';

export interface VendorsQuery {
  search?: string;
  category?: string;
  city?: string;
  verificationStatus?: 'pending' | 'verified' | 'rejected';
  page?: number;
  limit?: number;
}

export const listVendors = async (
  params: VendorsQuery = {},
  signal?: AbortSignal
): Promise<{
  vendors: VendorProfile[];
  pagination: { total: number; page: number; pages: number };
}> => {
  const res = await apiClient.get<
    ApiResponse<{
      vendors: VendorProfile[];
      pagination?: { total: number; page: number; pages: number };
    }>
  >('/vendors', { params, signal });

  return {
    vendors: res.data?.data?.vendors || [],
    pagination: res.data?.data?.pagination || { total: 0, page: 1, pages: 1 },
  };
};

export const getVendorDetail = async (
  vendorId: string,
  signal?: AbortSignal
): Promise<{ vendor: VendorProfile | null; reviews: VendorReview[] }> => {
  const res = await apiClient.get<ApiResponse<{ vendor: VendorProfile; reviews: VendorReview[] }>>(
    `/vendors/${vendorId}`,
    { signal }
  );
  return {
    vendor: res.data?.data?.vendor || null,
    reviews: res.data?.data?.reviews || [],
  };
};

export const getSponsorsByEvent = async (
  eventId: string,
  signal?: AbortSignal
): Promise<Sponsor[]> => {
  const res = await apiClient.get<ApiResponse<{ sponsors: Sponsor[] }>>(
    `/vendors/sponsors/${eventId}`,
    { signal }
  );
  return res.data?.data?.sponsors || [];
};
