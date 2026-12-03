export interface QuoteInput {
  quotedPrice?: number | null;
}

export interface MilestoneInput {
  percentage?: number | null;
}

/**
 * Formats a numeric INR value using Indian grouping separators cleanly.
 */
export const formatINR = (amount?: number | null, fallback = '₹0'): string => {
  if (amount === null || amount === undefined || !Number.isFinite(Number(amount))) {
    return fallback;
  }
  return `₹${Math.round(Number(amount)).toLocaleString('en-IN')}`;
};

export const formatDateShort = (dateStr?: string | null, fallback = 'TBA'): string => {
  if (!dateStr) return fallback;
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return fallback;
  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

export const formatDateTimeShort = (dateStr?: string | null, fallback = 'TBA'): string => {
  if (!dateStr) return fallback;
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return fallback;
  return parsed.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
};

/**
 * Detects whether an Axios/Fetch error came from AbortController cancellation.
 */
export const isRequestCanceled = (err: unknown): boolean => {
  if (!err || typeof err !== 'object') return false;
  const candidate = err as { code?: string; name?: string; __CANCEL__?: boolean };
  return (
    candidate.code === 'ERR_CANCELED' ||
    candidate.name === 'CanceledError' ||
    candidate.name === 'AbortError' ||
    Boolean(candidate.__CANCEL__)
  );
};

export const calculateItemizedTotal = (quotes: QuoteInput[]): number =>
  quotes.reduce((sum, item) => sum + Math.max(0, Number(item?.quotedPrice) || 0), 0);

export const calculateMilestoneSum = (milestones: MilestoneInput[]): number =>
  milestones.reduce((sum, item) => sum + (Number(item?.percentage) || 0), 0);

export const areMilestonesValid = (milestones: MilestoneInput[]): boolean => {
  if (!Array.isArray(milestones) || milestones.length === 0) return false;
  const allPositive = milestones.every((m) => (Number(m?.percentage) || 0) > 0);
  if (!allPositive) return false;
  return Math.abs(calculateMilestoneSum(milestones) - 100) <= 0.01;
};

export const computeGrossWithGst = (netAmount: number, gstPercent = 18): number => {
  const safeNet = Math.max(0, Number(netAmount) || 0);
  const safeGst = Math.min(28, Math.max(0, Number(gstPercent) || 0));
  return Math.round(safeNet * (1 + safeGst / 100));
};
