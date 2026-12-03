import React, { useCallback, useEffect, useState } from 'react';
import { apiClient } from '@/api/client';
import { useToast } from '@/context/ToastContext';
import type { ApiResponse, Sponsor } from '@/types';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Award, CheckCircle2, IndianRupee, Plus } from 'lucide-react';

interface SponsorsManagerModalProps {
  isOpen: boolean;
  eventId: string | null;
  eventTitle: string;
  onClose: () => void;
}

const PACKAGE_TIERS = ['Title Sponsor', 'Platinum', 'Gold', 'Silver', 'Community Partner'];

export const SponsorsManagerModal: React.FC<SponsorsManagerModalProps> = ({
  isOpen,
  eventId,
  eventTitle,
  onClose,
}) => {
  const toast = useToast();
  const [sponsors, setSponsors] = useState<Sponsor[]>([]);
  const [loading, setLoading] = useState(false);

  const [companyName, setCompanyName] = useState('');
  const [packageTier, setPackageTier] = useState('Gold');
  const [amount, setAmount] = useState<number>(50000);
  const [deliverablesText, setDeliverablesText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadSponsors = useCallback(async () => {
    if (!eventId) return;
    setLoading(true);
    try {
      const res = await apiClient.get<ApiResponse<{ sponsors: Sponsor[] }>>(
        `/vendors/sponsors/${eventId}`
      );
      setSponsors(res.data?.data?.sponsors || []);
    } catch {
      toast.error('Unable to load event sponsors.');
    } finally {
      setLoading(false);
    }
  }, [eventId, toast]);

  useEffect(() => {
    if (isOpen && eventId) {
      loadSponsors();
    }
  }, [isOpen, eventId, loadSponsors]);

  const handleAddSponsor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventId || !companyName.trim()) return;

    const deliverables = deliverablesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    setSubmitting(true);
    try {
      await apiClient.post('/vendors/sponsors', {
        eventId,
        companyName: companyName.trim(),
        package: packageTier,
        amount: Math.max(0, Number(amount) || 0),
        deliverables,
      });
      toast.success(`Sponsor "${companyName.trim()}" added!`);
      setCompanyName('');
      setAmount(50000);
      setDeliverablesText('');
      await loadSponsors();
    } catch (err: unknown) {
      const eObj = err as { response?: { data?: { message?: string } } };
      toast.error(eObj.response?.data?.message || 'Failed to add sponsor.');
    } finally {
      setSubmitting(false);
    }
  };

  const totalContribution = sponsors.reduce((sum, s) => sum + (Number(s.amount) || 0), 0);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="xl"
      title={`Event Sponsors — ${eventTitle}`}
      description="Track brand sponsorship packages and showcase confirmed sponsors on the public event page."
      footer={
        <Button variant="outline" size="sm" onClick={onClose}>
          Done
        </Button>
      }
    >
      <div className="space-y-5">
        {/* Existing Sponsors List */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-black uppercase tracking-wider text-navy-700">
              Confirmed Sponsors ({sponsors.length})
            </span>
            <span className="font-extrabold text-emerald-700 inline-flex items-center gap-0.5">
              Total: <IndianRupee className="w-3 h-3" />
              {totalContribution.toLocaleString('en-IN')}
            </span>
          </div>

          {loading ? (
            <p className="text-xs text-navy-500 py-4 text-center">Loading sponsors...</p>
          ) : sponsors.length === 0 ? (
            <p className="text-xs text-navy-500 p-4 rounded-2xl bg-cream-100 border border-cream-200 text-center">
              No sponsors attached yet. Add a brand partner below.
            </p>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {sponsors.map((sp) => (
                <div
                  key={sp._id || sp.id}
                  className="p-3 rounded-2xl bg-cream-100 border border-cream-300 flex items-start justify-between gap-3 text-xs"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-black text-navy-950 truncate">{sp.companyName}</span>
                      <Badge variant="coral" size="sm">
                        {sp.package}
                      </Badge>
                    </div>
                    {sp.deliverables && sp.deliverables.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {sp.deliverables.map((d, i) => (
                          <span
                            key={i}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-cream-50 border border-cream-300 text-[10px] font-semibold text-navy-700"
                          >
                            <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600" />
                            {d}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <span className="font-black text-navy-950 shrink-0 inline-flex items-center">
                    <IndianRupee className="w-3 h-3" />
                    {(sp.amount || 0).toLocaleString('en-IN')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Add Sponsor Form */}
        <form
          onSubmit={handleAddSponsor}
          className="p-4 rounded-2xl bg-cream-100 border border-cream-300 space-y-3"
        >
          <span className="text-xs font-black uppercase tracking-wider text-navy-900 flex items-center gap-1.5">
            <Award className="w-3.5 h-3.5 text-coral-500" />
            Add New Sponsor
          </span>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Brand / Company Name"
              placeholder="e.g. Acme Cloud Systems"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              required
            />

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-navy-800 mb-1.5">
                Sponsorship Package
              </label>
              <select
                value={packageTier}
                onChange={(e) => setPackageTier(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-cream-50 border border-cream-300 text-xs font-semibold text-navy-950 focus:outline-none focus:border-coral-500"
              >
                {PACKAGE_TIERS.map((tier) => (
                  <option key={tier} value={tier}>
                    {tier}
                  </option>
                ))}
              </select>
            </div>

            <Input
              label="Contribution Amount (INR)"
              type="number"
              min={0}
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value))}
            />

            <Input
              label="Deliverables (comma separated)"
              placeholder="Main Stage Logo, Booth 10x10"
              value={deliverablesText}
              onChange={(e) => setDeliverablesText(e.target.value)}
            />
          </div>

          <div className="flex justify-end">
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={submitting}
              leftIcon={<Plus className="w-3.5 h-3.5" />}
            >
              Add Sponsor
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  );
};

export default SponsorsManagerModal;
