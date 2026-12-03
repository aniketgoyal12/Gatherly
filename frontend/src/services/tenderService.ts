import { apiClient } from '@/api/client';
import type { ApiResponse, Tender, TenderBid, TenderQuestion } from '@/types';

export interface OpenTendersQuery {
  search?: string;
  city?: string;
  serviceCategory?: string;
  biddingType?: 'turnkey' | 'lot_wise';
  page?: number;
  limit?: number;
}

export const listOpenTenders = async (
  params: OpenTendersQuery = {},
  signal?: AbortSignal
): Promise<{ tenders: Tender[]; total: number; page: number; pages: number }> => {
  const res = await apiClient.get<
    ApiResponse<{
      tenders: Tender[];
      pagination?: { total: number; page: number; pages: number };
    }>
  >('/tenders', { params, signal });

  return {
    tenders: res.data?.data?.tenders || [],
    total: res.data?.data?.pagination?.total || 0,
    page: res.data?.data?.pagination?.page || 1,
    pages: res.data?.data?.pagination?.pages || 1,
  };
};

export const getMyHostTenders = async (signal?: AbortSignal): Promise<Tender[]> => {
  const res = await apiClient.get<ApiResponse<{ tenders: Tender[] }>>('/tenders/my', { signal });
  return res.data?.data?.tenders || [];
};

export const getTenderDetail = async (
  tenderId: string,
  signal?: AbortSignal
): Promise<{
  tender: Tender | null;
  myBid: TenderBid | null;
  questions: TenderQuestion[];
}> => {
  const [tenderRes, qRes] = await Promise.all([
    apiClient.get<ApiResponse<{ tender: Tender; myBid?: TenderBid | null }>>(
      `/tenders/${tenderId}`,
      { signal }
    ),
    apiClient.get<ApiResponse<{ questions: TenderQuestion[] }>>(
      `/tenders/${tenderId}/questions`,
      { signal }
    ),
  ]);

  return {
    tender: tenderRes.data?.data?.tender || null,
    myBid: tenderRes.data?.data?.myBid || null,
    questions: qRes.data?.data?.questions || [],
  };
};
