import React, { useEffect, useState } from 'react';
import { apiClient } from '@/api/client';
import { useToast } from '@/context/ToastContext';
import type { ApiResponse, BiddingType, Tender, TenderRequirement } from '@/types';
import { RequirementBuilder } from '@/components/organizer/RequirementBuilder';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { AlertCircle, Lock } from 'lucide-react';

interface EditTenderModalProps {
  isOpen: boolean;
  tender: Tender | null;
  hasActiveBids: boolean;
  onClose: () => void;
  onSaved: (updatedTender: Tender) => void;
}

const toLocalDatetimeValue = (iso?: string): string => {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  return new Date(dt.getTime() - dt.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

export const EditTenderModal: React.FC<EditTenderModalProps> = ({
  isOpen,
  tender,
  hasActiveBids,
  onClose,
  onSaved,
}) => {
  const toast = useToast();

  const [title, setTitle] = useState('');
  const [city, setCity] = useState('');
  const [biddingType, setBiddingType] = useState<BiddingType>('turnkey');
  const [budgetMin, setBudgetMin] = useState<number>(0);
  const [budgetMax, setBudgetMax] = useState<number>(0);
  const [bidDeadline, setBidDeadline] = useState('');
  const [showBudgetToVendors, setShowBudgetToVendors] = useState(true);
  const [isSealedBid, setIsSealedBid] = useState(false);
  const [minYearsExperience, setMinYearsExperience] = useState<number>(0);
  const [gstRequired, setGstRequired] = useState<boolean>(false);
  const [requirements, setRequirements] = useState<TenderRequirement[]>([]);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !tender) return;
    setError(null);
    setTitle(tender.title || '');
    setCity(tender.city || '');
    setBiddingType(tender.biddingType || 'turnkey');
    setBudgetMin(Number(tender.budgetMin) || 0);
    setBudgetMax(Number(tender.budgetMax) || 0);
    setBidDeadline(toLocalDatetimeValue(tender.bidDeadline));
    setShowBudgetToVendors(tender.showBudgetToVendors !== false);
    setIsSealedBid(Boolean(tender.isSealedBid));
    setMinYearsExperience(Number(tender.eligibility?.minYearsExperience) || 0);
    setGstRequired(Boolean(tender.eligibility?.gstRequired));
    setRequirements(
      (tender.requirements || []).map((r) => ({
        title: r.title,
        serviceCategory: r.serviceCategory,
        specifications: r.specifications,
        quantity: Number(r.quantity) || 1,
        unit: r.unit || 'package',
        targetBudget: Number(r.targetBudget) || 0,
        deliverablesRequired: r.deliverablesRequired || [],
        isMandatory: r.isMandatory !== false,
      }))
    );
  }, [isOpen, tender]);

  if (!tender) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!bidDeadline) {
      setError('Please select a valid bid submission deadline.');
      return;
    }

    const tId = tender._id || tender.id || '';
    if (!tId) return;

    const basePayload = {
      title: title.trim(),
      bidDeadline: new Date(bidDeadline).toISOString(),
      showBudgetToVendors,
      eligibility: {
        minYearsExperience: Math.max(0, Number(minYearsExperience) || 0),
        gstRequired,
      },
    };

    let payload: Record<string, unknown> = basePayload;

    if (!hasActiveBids) {
      if (Number(budgetMax) <= 0 || Number(budgetMax) < Number(budgetMin)) {
        setError('Maximum budget must be positive and >= minimum budget.');
        return;
      }
      if (requirements.length === 0) {
        setError('Include at least one requirement package.');
        return;
      }
      payload = {
        ...basePayload,
        city: city.trim(),
        biddingType,
        budgetMin: Math.max(0, Number(budgetMin) || 0),
        budgetMax: Number(budgetMax),
        isSealedBid,
        requirements: requirements.map((req) => ({
          title: req.title.trim(),
          serviceCategory: req.serviceCategory,
          specifications: req.specifications.trim(),
          quantity: Math.max(1, Number(req.quantity) || 1),
          unit: req.unit.trim() || 'package',
          targetBudget: Math.max(0, Number(req.targetBudget) || 0),
          deliverablesRequired: req.deliverablesRequired || [],
          isMandatory: Boolean(req.isMandatory),
        })),
      };
    }

    setSaving(true);
    try {
      const res = await apiClient.put<ApiResponse<{ tender: Tender }>>(`/tenders/${tId}`, payload);
      const updated = res.data?.data?.tender;
      toast.success('Tender brief updated cleanly!');
      if (updated) {
        onSaved(updated);
      }
      onClose();
    } catch (err: unknown) {
      const eObj = err as { response?: { data?: { message?: string } } };
      setError(eObj.response?.data?.message || 'Unable to update tender brief.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="2xl"
      title="Edit Tender Solicitation Brief"
      description={
        hasActiveBids
          ? 'Organisations have already submitted bids. Core scope & ceiling are frozen, but you may extend deadlines or adjust visibility.'
          : 'Modify deadline, budget range, sealed-bid policy, or lot packages before bids arrive.'
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {hasActiveBids && (
          <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2">
            <Lock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>
              <strong>Active Bid Lock:</strong> Bidding mode, city, budget bounds, and lots cannot change once offers exist. You can extend the bid deadline and refine eligibility or title.
            </span>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <Input
            label="Tender Headline"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />

          <Input
            label="Bid Submission Deadline"
            type="datetime-local"
            value={bidDeadline}
            onChange={(e) => setBidDeadline(e.target.value)}
            required
          />

          <Input
            label="Target City"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            disabled={hasActiveBids}
            required
          />

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-navy-800 mb-1.5">
              Bidding Format
            </label>
            <select
              value={biddingType}
              onChange={(e) => setBiddingType(e.target.value as BiddingType)}
              disabled={hasActiveBids}
              className="w-full px-3.5 py-2.5 rounded-xl bg-cream-100 border border-cream-300 text-xs font-semibold text-navy-950 focus:outline-none focus:border-coral-500 disabled:opacity-60"
            >
              <option value="turnkey">Full Turnkey (Single Agency)</option>
              <option value="lot_wise">Lot-Wise Multi-Vendor Split</option>
            </select>
          </div>

          <Input
            label="Minimum Budget (INR)"
            type="number"
            min={0}
            value={budgetMin}
            onChange={(e) => setBudgetMin(Number(e.target.value))}
            disabled={hasActiveBids}
          />

          <Input
            label="Maximum Budget Ceiling (INR)"
            type="number"
            min={1}
            value={budgetMax}
            onChange={(e) => setBudgetMax(Number(e.target.value))}
            disabled={hasActiveBids}
            required
          />

          <Input
            label="Min Years Org Experience"
            type="number"
            min={0}
            value={minYearsExperience}
            onChange={(e) => setMinYearsExperience(Number(e.target.value))}
          />

          <div className="flex flex-col justify-end gap-2 pb-1 text-xs font-semibold text-navy-800">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={showBudgetToVendors}
                onChange={(e) => setShowBudgetToVendors(e.target.checked)}
                className="rounded accent-coral-500"
              />
              <span>Show target budget range to bidders</span>
            </label>

            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isSealedBid}
                onChange={(e) => setIsSealedBid(e.target.checked)}
                disabled={hasActiveBids}
                className="rounded accent-coral-500"
              />
              <span>Sealed-bid mode (hide quotes until close)</span>
            </label>

            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={gstRequired}
                onChange={(e) => setGstRequired(e.target.checked)}
                className="rounded accent-coral-500"
              />
              <span>Require GST registration for bidders</span>
            </label>
          </div>
        </div>

        {!hasActiveBids && (
          <div className="pt-2 border-t border-cream-200 space-y-2">
            <span className="text-xs font-black uppercase tracking-wider text-navy-900 block">
              Requirement Lots ({requirements.length})
            </span>
            <RequirementBuilder requirements={requirements} onChange={setRequirements} />
          </div>
        )}

        <div className="flex justify-end gap-2 pt-3 border-t border-cream-200">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" size="sm" isLoading={saving}>
            Save Tender Brief
          </Button>
        </div>
      </form>
    </Modal>
  );
};

export default EditTenderModal;
