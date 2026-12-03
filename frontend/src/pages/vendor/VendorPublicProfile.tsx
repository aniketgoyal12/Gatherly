import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiClient } from '@/api/client';
import type { ApiResponse, VendorProfile, VendorReview } from '@/types';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import {
  ArrowLeft,
  Award,
  Briefcase,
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
} from 'lucide-react';

const REG_TYPE_LABELS: Record<string, string> = {
  agency: 'Full-Service Event Agency',
  av_production: 'Stage, Audio & AV Production',
  caterer: 'Catering & Hospitality Partner',
  decor: 'Decor & Experiential Branding',
  venue_partner: 'Venue & Convention Partner',
  security: 'Security & Crowd Operations',
  photography: 'Photography & Broadcast Media',
  other: 'Specialized Event Supplier',
};

export const VendorPublicProfile: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [vendor, setVendor] = useState<VendorProfile | null>(null);
  const [reviews, setReviews] = useState<VendorReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;

    const loadProfile = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await apiClient.get<
          ApiResponse<{ vendor: VendorProfile; reviews: VendorReview[] }>
        >(`/vendors/${id}`);
        if (cancelled) return;
        setVendor(res.data?.data?.vendor || null);
        setReviews(res.data?.data?.reviews || []);
      } catch (err: unknown) {
        if (cancelled) return;
        const e = err as { response?: { data?: { message?: string } } };
        setError(e.response?.data?.message || 'Unable to load agency profile.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadProfile();
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-6">
        <div className="w-8 h-8 border-3 border-coral-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error || !vendor) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12">
        <EmptyState
          title="Organisation Profile Not Found"
          description={error || 'This organisation record may have been removed or is invalid.'}
          actionLabel="Back to Agency Directory"
          onAction={() => {
            window.location.href = '/vendors';
          }}
        />
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <Link
        to="/vendors"
        className="inline-flex items-center gap-1.5 text-xs font-bold text-navy-600 hover:text-coral-500 transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to Verified Agencies Directory</span>
      </Link>

      {/* Hero Card */}
      <div className="rounded-3xl bg-chrome text-white border border-chrome-border p-6 sm:p-8 shadow-xl space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {vendor.verificationStatus === 'verified' ? (
                <Badge variant="success" size="sm" dot>
                  <span className="inline-flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Gatherly Verified Org
                  </span>
                </Badge>
              ) : (
                <Badge variant="warning" size="sm">
                  Verification: {vendor.verificationStatus}
                </Badge>
              )}
              <Badge variant="navy" size="sm">
                {REG_TYPE_LABELS[vendor.registrationType] || vendor.registrationType}
              </Badge>
              {vendor.gstNumber && (
                <Badge variant="default" size="sm">
                  GSTIN: {vendor.gstNumber}
                </Badge>
              )}
            </div>

            <h1 className="text-2xl sm:text-4xl font-black tracking-tight">
              {vendor.companyName || vendor.name}
            </h1>

            {vendor.tagline && (
              <p className="text-sm text-chrome-subtle-fg max-w-2xl leading-relaxed">
                {vendor.tagline}
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2.5 shrink-0">
            <Button
              to="/organizer/create-event?mode=tender"
              variant="primary"
              size="md"
              leftIcon={<Briefcase className="w-4 h-4" />}
            >
              Launch Event Tender
            </Button>
            {vendor.websiteOrDeckUrl && (
              <a href={vendor.websiteOrDeckUrl} target="_blank" rel="noreferrer">
                <Button
                  variant="outline"
                  size="md"
                  className="border-chrome-hover text-white hover:bg-chrome-subtle"
                  rightIcon={<ExternalLink className="w-3.5 h-3.5" />}
                >
                  Credentials Deck
                </Button>
              </a>
            )}
          </div>
        </div>

        {/* Metrics Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-chrome-border">
          <div className="p-3.5 rounded-2xl bg-chrome-elevated border border-chrome-border">
            <span className="text-[10px] font-bold uppercase tracking-wider text-chrome-dim block">
              Client Rating
            </span>
            <span className="text-lg font-black flex items-center gap-1.5 mt-0.5">
              <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
              {vendor.rating ? vendor.rating.toFixed(1) : 'New'} ({vendor.reviewsCount || 0})
            </span>
          </div>

          <div className="p-3.5 rounded-2xl bg-chrome-elevated border border-chrome-border">
            <span className="text-[10px] font-bold uppercase tracking-wider text-chrome-dim block">
              Completed Contracts
            </span>
            <span className="text-lg font-black flex items-center gap-1.5 mt-0.5">
              <Award className="w-4 h-4 text-emerald-400" />
              {vendor.completedContracts || 0} Events
            </span>
          </div>

          <div className="p-3.5 rounded-2xl bg-chrome-elevated border border-chrome-border">
            <span className="text-[10px] font-bold uppercase tracking-wider text-chrome-dim block">
              Team & Track Record
            </span>
            <span className="text-lg font-black flex items-center gap-1.5 mt-0.5">
              <Users className="w-4 h-4 text-coral-400" />
              {vendor.teamSize || '-'} · {vendor.yearsOfExperience || 0} yrs
            </span>
          </div>

          <div className="p-3.5 rounded-2xl bg-chrome-elevated border border-chrome-border">
            <span className="text-[10px] font-bold uppercase tracking-wider text-chrome-dim block">
              Min Project Budget
            </span>
            <span className="text-lg font-black flex items-center gap-0.5 mt-0.5">
              <IndianRupee className="w-4 h-4 text-coral-400" />
              {vendor.minProjectBudget
                ? vendor.minProjectBudget.toLocaleString('en-IN')
                : 'Flexible'}
            </span>
          </div>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Portfolio & Host Reviews */}
        <div className="lg:col-span-8 space-y-6">
          <Card variant="cream" className="p-6 border border-cream-300 space-y-4">
            <h2 className="text-sm font-black uppercase tracking-wider text-navy-950 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-coral-500" />
              <span>Executed Case Studies & Portfolio ({vendor.portfolioItems?.length || 0})</span>
            </h2>

            {!vendor.portfolioItems || vendor.portfolioItems.length === 0 ? (
              <p className="text-xs text-navy-600">
                This organisation has not added public portfolio highlights yet.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {vendor.portfolioItems.map((item, idx) => (
                  <div
                    key={item._id || idx}
                    className="rounded-2xl bg-cream-100 border border-cream-300 overflow-hidden flex flex-col justify-between"
                  >
                    {item.imageUrl && (
                      <div className="h-36 bg-cream-200 overflow-hidden">
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div className="p-4 space-y-1.5">
                      <h3 className="text-sm font-black text-navy-950">{item.title}</h3>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-navy-600">
                        {item.eventType && <Badge variant="navy" size="sm">{item.eventType}</Badge>}
                        {item.city && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-coral-500" />
                            {item.city}
                          </span>
                        )}
                      </div>
                      {item.approxBudget ? (
                        <p className="text-xs font-extrabold text-emerald-700 pt-1">
                          Approx Scale: ₹{item.approxBudget.toLocaleString('en-IN')}
                        </p>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card variant="cream" className="p-6 border border-cream-300 space-y-4">
            <h2 className="text-sm font-black uppercase tracking-wider text-navy-950 flex items-center gap-2">
              <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
              <span>Verified Host Reviews ({reviews.length})</span>
            </h2>

            {reviews.length === 0 ? (
              <p className="text-xs text-navy-600">
                No host ratings recorded yet. Ratings are published automatically when organisers
                complete awarded tenders.
              </p>
            ) : (
              <div className="space-y-3">
                {reviews.map((rev, idx) => {
                  const reviewerName =
                    typeof rev.hostId === 'object' ? rev.hostId?.name : 'Event Host';
                  return (
                    <div
                      key={rev._id || idx}
                      className="p-4 rounded-2xl bg-cream-100 border border-cream-300 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-black text-navy-950">{reviewerName}</span>
                          {rev.createdAt && (
                            <span className="text-[11px] text-navy-500">
                              {new Date(rev.createdAt).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs font-black">
                          <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                          {rev.rating.toFixed(1)}
                        </span>
                      </div>
                      {rev.comment && (
                        <p className="text-xs text-navy-800 leading-relaxed">{rev.comment}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>

        {/* Right Column: Capabilities & Direct Contact */}
        <div className="lg:col-span-4 space-y-6">
          <Card variant="cream" className="p-6 border border-cream-300 space-y-4">
            <h3 className="text-xs font-black uppercase tracking-wider text-navy-950">
              Service Capabilities
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {(vendor.serviceCategories || []).map((cat) => (
                <span
                  key={cat}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-cream-100 border border-cream-300 text-xs font-semibold text-navy-900"
                >
                  <CheckCircle2 className="w-3 h-3 text-coral-500" />
                  {cat}
                </span>
              ))}
            </div>
          </Card>

          <Card variant="cream" className="p-6 border border-cream-300 space-y-4">
            <h3 className="text-xs font-black uppercase tracking-wider text-navy-950">
              Operating Regions
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {(vendor.serviceCities || []).length > 0 ? (
                vendor.serviceCities.map((city) => (
                  <span
                    key={city}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-cream-100 border border-cream-300 text-xs font-semibold text-navy-800"
                  >
                    <MapPin className="w-3 h-3 text-coral-500" />
                    {city}
                  </span>
                ))
              ) : (
                <span className="text-xs text-navy-600">Available for Pan-India execution</span>
              )}
            </div>
          </Card>

          {(vendor.contactPhone || vendor.websiteOrDeckUrl) && (
            <Card variant="cream" className="p-6 border border-cream-300 space-y-3">
              <h3 className="text-xs font-black uppercase tracking-wider text-navy-950">
                Contact & Deck
              </h3>
              {vendor.contactPhone && (
                <p className="text-xs font-bold text-navy-900 flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-coral-500" />
                  <span>{vendor.contactPhone}</span>
                </p>
              )}
              {vendor.websiteOrDeckUrl && (
                <a
                  href={vendor.websiteOrDeckUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-bold text-coral-600 hover:underline flex items-center gap-2 break-all"
                >
                  <Globe className="w-3.5 h-3.5 shrink-0" />
                  <span>{vendor.websiteOrDeckUrl}</span>
                </a>
              )}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};

export default VendorPublicProfile;
