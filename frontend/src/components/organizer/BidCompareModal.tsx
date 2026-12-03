import React from 'react';
import type { Tender, TenderBid, VendorProfile } from '@/types';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Award, CheckCircle2, Lock, ShieldCheck, Star } from 'lucide-react';

interface BidCompareModalProps {
  isOpen: boolean;
  tender: Tender;
  bids: TenderBid[];
  onClose: () => void;
  onSelectAward?: (bid: TenderBid) => void;
  onInspectVendor?: (vendorId: string, summary: VendorProfile | null) => void;
}

export const BidCompareModal: React.FC<BidCompareModalProps> = ({
  isOpen,
  tender,
  bids,
  onClose,
  onSelectAward,
  onInspectVendor,
}) => {
  const canAwardStatus = ['open', 'under_review', 'partially_awarded'].includes(tender.status);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="2xl"
      title={`Side-by-Side Offer Comparison (${bids.length})`}
      description="Compare pricing, budget fit, milestones, and agency track record across selected quotes."
      footer={
        <Button variant="outline" size="sm" onClick={onClose}>
          Close Comparison
        </Button>
      }
    >
      {bids.length < 2 ? (
        <p className="text-xs text-navy-600">Select at least 2 bids to compare side by side.</p>
      ) : (
        <div className="space-y-4">
          {/* Desktop Comparison Matrix */}
          <div className="hidden md:block overflow-x-auto rounded-2xl border border-cream-300 bg-cream-100">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-cream-300 bg-cream-200/70">
                  <th className="p-3 font-black uppercase tracking-wider text-[10px] text-navy-600 w-36">
                    Metric
                  </th>
                  {bids.map((bid) => {
                    const vendor =
                      typeof bid.vendorId === 'object' ? (bid.vendorId as VendorProfile) : null;
                    const vId =
                      vendor?._id ||
                      vendor?.id ||
                      (typeof bid.vendorId === 'string' ? bid.vendorId : '');
                    const bId = bid._id || bid.id || '';
                    return (
                      <th key={bId} className="p-3 align-top min-w-[180px] border-l border-cream-300">
                        <div className="space-y-1">
                          {vId && onInspectVendor ? (
                            <button
                              type="button"
                              onClick={() => onInspectVendor(vId, vendor)}
                              className="font-black text-sm text-navy-950 hover:text-coral-600 underline decoration-coral-400/50 underline-offset-4 text-left cursor-pointer"
                            >
                              {vendor?.companyName || vendor?.name || 'Agency'}
                            </button>
                          ) : (
                            <span className="font-black text-sm text-navy-950 block">
                              {vendor?.companyName || vendor?.name || 'Agency'}
                            </span>
                          )}
                          <div className="flex flex-wrap items-center gap-1.5">
                            {vendor?.verificationStatus === 'verified' && (
                              <Badge variant="success" size="sm">
                                Verified
                              </Badge>
                            )}
                            <Badge variant="navy" size="sm">
                              {bid.status.replace('_', ' ')}
                            </Badge>
                          </div>
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-300">
                <tr>
                  <td className="p-3 font-bold text-navy-700">Total Quote</td>
                  {bids.map((bid) => (
                    <td key={bid._id || bid.id} className="p-3 border-l border-cream-300 font-black text-navy-950">
                      {bid.isSealedMasked || bid.quotedTotal === null ? (
                        <span className="inline-flex items-center gap-1 text-amber-700 font-bold">
                          <Lock className="w-3.5 h-3.5" />
                          Sealed
                        </span>
                      ) : (
                        <>
                          <div>₹{bid.quotedTotal.toLocaleString('en-IN')}</div>
                          {bid.budgetFitPercent !== null && bid.budgetFitPercent !== undefined && (
                            <span
                              className={`text-[10px] font-bold ${
                                bid.budgetFitPercent <= 100 ? 'text-emerald-700' : 'text-amber-700'
                              }`}
                            >
                              {bid.budgetFitPercent}% of target ceiling
                            </span>
                          )}
                        </>
                      )}
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="p-3 font-bold text-navy-700">Rating &amp; Track Record</td>
                  {bids.map((bid) => {
                    const vendor =
                      typeof bid.vendorId === 'object' ? (bid.vendorId as VendorProfile) : null;
                    return (
                      <td key={bid._id || bid.id} className="p-3 border-l border-cream-300 text-navy-800">
                        <div className="flex items-center gap-1 font-bold">
                          <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                          <span>
                            {vendor?.rating ? vendor.rating.toFixed(1) : 'New'} (
                            {vendor?.reviewsCount || 0})
                          </span>
                        </div>
                        <span className="text-[11px] text-navy-600 block">
                          {vendor?.completedContracts || 0} completed ·{' '}
                          {vendor?.yearsOfExperience || 0}y exp
                        </span>
                      </td>
                    );
                  })}
                </tr>

                <tr>
                  <td className="p-3 font-bold text-navy-700">Lots Covered</td>
                  {bids.map((bid) => (
                    <td key={bid._id || bid.id} className="p-3 border-l border-cream-300 text-navy-800">
                      <span className="font-bold text-navy-950 block mb-1">
                        {bid.coveredRequirements?.length || bid.coveredRequirementIds?.length || 0} package(s)
                      </span>
                      <div className="space-y-0.5 text-[11px] text-navy-600">
                        {(bid.coveredRequirements || []).map((cr) => (
                          <div key={cr._id} className="flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                            <span className="truncate">{cr.title}</span>
                          </div>
                        ))}
                      </div>
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="p-3 font-bold text-navy-700">GST &amp; Validity</td>
                  {bids.map((bid) => (
                    <td key={bid._id || bid.id} className="p-3 border-l border-cream-300 text-navy-700">
                      <div>GST: {bid.gstPercent ?? 18}%</div>
                      <div className="text-[11px] text-navy-500">
                        Valid until {new Date(bid.validUntil).toLocaleDateString()}
                      </div>
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="p-3 font-bold text-navy-700">Milestones</td>
                  {bids.map((bid) => (
                    <td key={bid._id || bid.id} className="p-3 border-l border-cream-300 text-navy-700">
                      {bid.isSealedMasked ? (
                        <span className="text-[11px] text-navy-500">Hidden until reveal</span>
                      ) : (
                        <div className="space-y-1">
                          {(bid.milestones || []).map((m, idx) => (
                            <div key={idx} className="text-[11px]">
                              <span className="font-bold text-navy-950">{m.percentage}%</span> · {m.title}
                            </div>
                          ))}
                        </div>
                      )}
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="p-3 font-bold text-navy-700">Exclusions / Notes</td>
                  {bids.map((bid) => (
                    <td key={bid._id || bid.id} className="p-3 border-l border-cream-300 text-navy-600">
                      {bid.exclusions || 'No explicit exclusions listed.'}
                    </td>
                  ))}
                </tr>

                {canAwardStatus && onSelectAward && (
                  <tr>
                    <td className="p-3 font-bold text-navy-700">Action</td>
                    {bids.map((bid) => {
                      const eligible =
                        !bid.isSealedMasked &&
                        ['submitted', 'shortlisted', 'counter_offered'].includes(bid.status);
                      return (
                        <td key={bid._id || bid.id} className="p-3 border-l border-cream-300">
                          {eligible ? (
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => {
                                onClose();
                                onSelectAward(bid);
                              }}
                              leftIcon={<Award className="w-3.5 h-3.5" />}
                            >
                              Award Bid
                            </Button>
                          ) : (
                            <span className="text-[11px] text-navy-500 font-semibold">
                              {bid.isSealedMasked ? 'Reveal quotes first' : bid.status}
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked Comparison Cards */}
          <div className="md:hidden space-y-3">
            {bids.map((bid) => {
              const vendor =
                typeof bid.vendorId === 'object' ? (bid.vendorId as VendorProfile) : null;
              const eligible =
                canAwardStatus &&
                !bid.isSealedMasked &&
                ['submitted', 'shortlisted', 'counter_offered'].includes(bid.status);
              return (
                <div
                  key={bid._id || bid.id}
                  className="p-4 rounded-2xl bg-cream-100 border border-cream-300 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-navy-950 flex items-center gap-1">
                      {vendor?.verificationStatus === 'verified' && (
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                      )}
                      {vendor?.companyName || vendor?.name || 'Agency'}
                    </span>
                    <span className="font-black text-navy-950">
                      {bid.isSealedMasked || bid.quotedTotal === null
                        ? 'Sealed'
                        : `₹${bid.quotedTotal.toLocaleString('en-IN')}`}
                    </span>
                  </div>
                  <div className="text-[11px] text-navy-600">
                    Rating: {vendor?.rating ? vendor.rating.toFixed(1) : 'New'} ·{' '}
                    {bid.coveredRequirements?.length || 0} lot(s) · GST {bid.gstPercent ?? 18}%
                  </div>
                  {eligible && onSelectAward && (
                    <Button
                      variant="primary"
                      size="sm"
                      className="w-full"
                      onClick={() => {
                        onClose();
                        onSelectAward(bid);
                      }}
                    >
                      Award Contract
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </Modal>
  );
};

export default BidCompareModal;
