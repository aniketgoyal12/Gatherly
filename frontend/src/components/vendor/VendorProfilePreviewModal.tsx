import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiClient } from '@/api/client';
import type { ApiResponse, VendorProfile, VendorReview } from '@/types';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import {
  Building2,
  CheckCircle2,
  ExternalLink,
  Globe,
  IndianRupee,
  MapPin,
  Phone,
  ShieldCheck,
  Star,
  Users,
  Briefcase,
} from 'lucide-react';

interface VendorProfilePreviewModalProps {
  vendorId: string | null;
  initialVendor?: VendorProfile | null;
  isOpen: boolean;
  onClose: () => void;
}

const REG_TYPE_LABELS: Record<string, string> = {
  agency: 'Full-Service Agency',
  av_production: 'Stage & AV Production',
  caterer: 'Catering & Hospitality',
  decor: 'Decor & Experiential Design',
  venue_partner: 'Venue Partner',
  security: 'Security & Crowd Ops',
  photography: 'Photography & Media',
  other: 'Event Specialist',
};

export const VendorProfilePreviewModal: React.FC<VendorProfilePreviewModalProps> = ({
  vendorId,
  initialVendor = null,
  isOpen,
  onClose,
}) => {
  const [vendor, setVendor] = useState<VendorProfile | null>(initialVendor);
  const [reviews, setReviews] = useState<VendorReview[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen || !vendorId) return;

    setVendor(initialVendor);
    setReviews([]);
    let cancelled = false;

    const loadFullProfile = async () => {
      setLoading(true);
      try {
        const res = await apiClient.get<
          ApiResponse<{ vendor: VendorProfile; reviews: VendorReview[] }>
        >(`/vendors/${vendorId}`);
        if (cancelled) return;
        if (res.data?.data?.vendor) {
          setVendor(res.data.data.vendor);
        }
        setReviews(res.data?.data?.reviews || []);
      } catch {
        // Keep summary card data visible if full profile fetch fails
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadFullProfile();
    return () => {
      cancelled = true;
    };
  }, [isOpen, vendorId, initialVendor]);

  const activeVendor = vendor || initialVendor;
  const resolvedId = activeVendor?._id || activeVendor?.id || vendorId || '';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="2xl"
      title={activeVendor?.companyName || activeVendor?.name || 'Organisation Profile'}
      description={
        activeVendor?.tagline || 'Inspect verified capabilities, portfolio items, and client ratings.'
      }
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
          {resolvedId && (
            <Link to={`/vendors/${resolvedId}`} onClick={onClose}>
              <Button variant="primary" size="sm" rightIcon={<ExternalLink className="w-3.5 h-3.5" />}>
                Open Full Agency Page
              </Button>
            </Link>
          )}
        </>
      }
    >
      {!activeVendor && loading ? (
        <div className="py-10 flex items-center justify-center">
          <div className="w-7 h-7 border-3 border-coral-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : activeVendor ? (
        <div className="space-y-5">
          {/* Status Badges & Key Metrics */}
          <div className="flex flex-wrap items-center gap-2">
            {activeVendor.verificationStatus === 'verified' ? (
              <Badge variant="success" size="sm" dot>
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" />
                  Verified Organisation
                </span>
              </Badge>
            ) : (
              <Badge variant="warning" size="sm">
                Verification: {activeVendor.verificationStatus}
              </Badge>
            )}
            <Badge variant="navy" size="sm">
              {REG_TYPE_LABELS[activeVendor.registrationType] || activeVendor.registrationType}
            </Badge>
            {activeVendor.gstNumber && (
              <Badge variant="default" size="sm">
                GST: {activeVendor.gstNumber}
              </Badge>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-2xl bg-cream-100 border border-cream-300">
              <span className="text-[10px] font-bold uppercase tracking-wider text-navy-500 block">
                Rating
              </span>
              <span className="text-sm font-black text-navy-950 flex items-center gap-1 mt-0.5">
                <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                {activeVendor.rating ? activeVendor.rating.toFixed(1) : 'New'} (
                {activeVendor.reviewsCount || 0})
              </span>
            </div>

            <div className="p-3 rounded-2xl bg-cream-100 border border-cream-300">
              <span className="text-[10px] font-bold uppercase tracking-wider text-navy-500 block">
                Completed Deals
              </span>
              <span className="text-sm font-black text-navy-950 flex items-center gap-1 mt-0.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                {activeVendor.completedContracts || 0}
              </span>
            </div>

            <div className="p-3 rounded-2xl bg-cream-100 border border-cream-300">
              <span className="text-[10px] font-bold uppercase tracking-wider text-navy-500 block">
                Team & Experience
              </span>
              <span className="text-sm font-black text-navy-950 flex items-center gap-1 mt-0.5">
                <Users className="w-3.5 h-3.5 text-coral-500" />
                {activeVendor.teamSize || '-'} · {activeVendor.yearsOfExperience || 0}y
              </span>
            </div>

            <div className="p-3 rounded-2xl bg-cream-100 border border-cream-300">
              <span className="text-[10px] font-bold uppercase tracking-wider text-navy-500 block">
                Min Project Budget
              </span>
              <span className="text-sm font-black text-navy-950 flex items-center gap-0.5 mt-0.5">
                <IndianRupee className="w-3.5 h-3.5 text-navy-700" />
                {activeVendor.minProjectBudget
                  ? activeVendor.minProjectBudget.toLocaleString('en-IN')
                  : 'Flexible'}
              </span>
            </div>
          </div>

          {/* Categories & Service Cities */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1.5">
              <span className="font-extrabold uppercase tracking-wider text-[10px] text-navy-500 flex items-center gap-1">
                <Briefcase className="w-3 h-3 text-coral-500" />
                Core Capabilities
              </span>
              <div className="flex flex-wrap gap-1.5">
                {(activeVendor.serviceCategories || []).map((cat) => (
                  <span
                    key={cat}
                    className="px-2.5 py-1 rounded-lg bg-cream-100 border border-cream-300 font-semibold text-navy-900"
                  >
                    {cat}
                  </span>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="font-extrabold uppercase tracking-wider text-[10px] text-navy-500 flex items-center gap-1">
                <MapPin className="w-3 h-3 text-coral-500" />
                Operating Cities
              </span>
              <div className="flex flex-wrap gap-1.5">
                {(activeVendor.serviceCities || []).length > 0 ? (
                  activeVendor.serviceCities.map((city) => (
                    <span
                      key={city}
                      className="px-2.5 py-1 rounded-lg bg-cream-100 border border-cream-300 font-semibold text-navy-800"
                    >
                      {city}
                    </span>
                  ))
                ) : (
                  <span className="text-navy-500">Pan-India</span>
                )}
              </div>
            </div>
          </div>

          {/* Contact & Deck */}
          {(activeVendor.contactPhone || activeVendor.websiteOrDeckUrl) && (
            <div className="flex flex-wrap items-center gap-3 p-3 rounded-2xl bg-cream-100 border border-cream-200 text-xs">
              {activeVendor.contactPhone && (
                <span className="inline-flex items-center gap-1.5 font-semibold text-navy-800">
                  <Phone className="w-3.5 h-3.5 text-coral-500" />
                  {activeVendor.contactPhone}
                </span>
              )}
              {activeVendor.websiteOrDeckUrl && (
                <a
                  href={activeVendor.websiteOrDeckUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 font-bold text-coral-600 hover:underline"
                >
                  <Globe className="w-3.5 h-3.5" />
                  Credentials / Portfolio Deck
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          )}

          {/* Portfolio Case Studies */}
          {activeVendor.portfolioItems && activeVendor.portfolioItems.length > 0 && (
            <div className="space-y-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-navy-700 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-coral-500" />
                Recent Portfolio ({activeVendor.portfolioItems.length})
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {activeVendor.portfolioItems.slice(0, 4).map((item, idx) => (
                  <div
                    key={item._id || idx}
                    className="p-3 rounded-2xl bg-cream-100 border border-cream-300 space-y-1 text-xs"
                  >
                    <p className="font-bold text-navy-950 truncate">{item.title}</p>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-navy-600">
                      {item.eventType && <span>{item.eventType}</span>}
                      {item.city && <span>· {item.city}</span>}
                      {item.approxBudget ? (
                        <span className="font-bold text-navy-900">
                          · ₹{item.approxBudget.toLocaleString('en-IN')}
                        </span>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Recent Host Reviews */}
          <div className="space-y-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-navy-700 block">
              Recent Host Reviews ({reviews.length})
            </span>
            {loading && reviews.length === 0 ? (
              <p className="text-xs text-navy-500">Loading verified host feedback...</p>
            ) : reviews.length === 0 ? (
              <p className="text-xs text-navy-500 italic">
                No host contract reviews published yet.
              </p>
            ) : (
              <div className="space-y-2">
                {reviews.slice(0, 3).map((rev, idx) => {
                  const reviewer = typeof rev.hostId === 'object' ? rev.hostId?.name : 'Event Host';
                  return (
                    <div
                      key={rev._id || idx}
                      className="p-3 rounded-2xl bg-cream-100 border border-cream-200 space-y-1 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-navy-950">{reviewer}</span>
                        <span className="inline-flex items-center gap-1 font-bold text-amber-600">
                          <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                          {rev.rating.toFixed(1)}
                        </span>
                      </div>
                      {rev.comment && <p className="text-navy-700 leading-relaxed">{rev.comment}</p>}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        <p className="text-xs text-navy-600">Unable to load organisation details.</p>
      )}
    </Modal>
  );
};

export default VendorProfilePreviewModal;
