import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { listVendors } from '@/services/vendorService';
import { isRequestCanceled } from '@/utils/formatters';
import {
  REQUIREMENT_CATEGORIES,
  type VendorProfile,
} from '@/types';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import {
  ArrowRight,
  Award,
  Briefcase,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  IndianRupee,
  MapPin,
  RefreshCw,
  Search,
  ShieldCheck,
  Star,
  Users,
} from 'lucide-react';

const CITY_OPTIONS = [
  'All',
  'Mumbai',
  'Delhi NCR',
  'Bengaluru',
  'Hyderabad',
  'Pune',
  'Chennai',
  'Kolkata',
];

const REG_TYPE_LABELS: Record<string, string> = {
  agency: 'Full-Service Agency',
  av_production: 'Stage & AV Production',
  caterer: 'Catering & F&B',
  decor: 'Decor & Branding',
  venue_partner: 'Venue Partner',
  security: 'Security & Ops',
  photography: 'Photography & Media',
  other: 'Specialist',
};

export const VendorDirectory: React.FC = () => {
  const { user } = useAuth();
  const [vendors, setVendors] = useState<VendorProfile[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedCity, setSelectedCity] = useState<string>('All');
  const [verifiedOnly, setVerifiedOnly] = useState<boolean>(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadVendors = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const data = await listVendors(
          {
            page,
            limit: 12,
            ...(search.trim() ? { search: search.trim() } : {}),
            ...(selectedCategory !== 'All' ? { category: selectedCategory } : {}),
            ...(selectedCity !== 'All' ? { city: selectedCity } : {}),
            ...(verifiedOnly ? { verificationStatus: 'verified' } : {}),
          },
          signal
        );
        setVendors(data.vendors);
        setTotalCount(data.pagination.total || 0);
        setTotalPages(Math.max(1, data.pagination.pages || 1));
      } catch (err: unknown) {
        if (isRequestCanceled(err)) return;
        const e = err as { response?: { data?: { message?: string } } };
        setError(e.response?.data?.message || 'Failed to load verified event agencies.');
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [page, search, selectedCategory, selectedCity, verifiedOnly]
  );

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      loadVendors(controller.signal);
    }, 280);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [loadVendors]);

  const verifiedVisibleCount = vendors.filter((v) => v.verificationStatus === 'verified').length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-8 sm:py-10 space-y-7">
      {/* Hero Banner */}
      <div className="rounded-3xl bg-chrome text-white border border-chrome-border p-6 sm:p-8 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2.5 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-coral-500/15 border border-coral-500/30 text-coral-400 text-[11px] font-black uppercase tracking-wider">
            <Building2 className="w-3.5 h-3.5" />
            <span>Verified Event Agencies</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
            Scout Vetted Production Houses & Suppliers
          </h1>
          <p className="text-xs sm:text-sm text-chrome-subtle-fg leading-relaxed">
            Browse Gatherly&apos;s accredited event organisations, stage/AV teams, caterers, and
            hospitality partners. Compare past client ratings and launch a competitive tender in minutes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {user?.role === 'vendor' ? (
            <Button to="/vendor/profile" variant="primary" size="md">
              Edit My Org Profile
            </Button>
          ) : (
            <Button
              to="/organizer/create-event?mode=tender"
              variant="primary"
              size="md"
              leftIcon={<Briefcase className="w-4 h-4" />}
            >
              Float Event Tender
            </Button>
          )}
          <Button
            to="/tenders"
            variant="outline"
            size="md"
            className="border-chrome-hover text-white hover:bg-chrome-subtle"
          >
            Open Tenders
          </Button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <Card variant="cream" className="p-4 sm:p-5 border border-cream-300 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-navy-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search organisation name or specialty..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-cream-100 border border-cream-300 text-xs text-navy-950 focus:outline-none focus:border-coral-500"
            />
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="Filter by category"
              value={selectedCategory}
              onChange={(e) => {
                setSelectedCategory(e.target.value);
                setPage(1);
              }}
              className="w-full px-3.5 py-2.5 rounded-xl bg-cream-100 border border-cream-300 text-xs font-semibold text-navy-950 focus:outline-none focus:border-coral-500"
            >
              <option value="All">All Service Categories</option>
              {REQUIREMENT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Filter by city"
              value={selectedCity}
              onChange={(e) => {
                setSelectedCity(e.target.value);
                setPage(1);
              }}
              className="w-full px-3.5 py-2.5 rounded-xl bg-cream-100 border border-cream-300 text-xs font-semibold text-navy-950 focus:outline-none focus:border-coral-500"
            >
              {CITY_OPTIONS.map((city) => (
                <option key={city} value={city}>
                  {city === 'All' ? 'All Cities' : city}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setVerifiedOnly((prev) => !prev);
                setPage(1);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                verifiedOnly
                  ? 'bg-emerald-600 text-white border-emerald-700'
                  : 'bg-cream-100 text-navy-800 border-cream-300 hover:border-emerald-400'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Verified Only</span>
            </button>
          </div>
        </div>

        {/* Metrics Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-cream-200 text-xs text-navy-600">
          <div className="flex flex-wrap items-center gap-4">
            <span className="font-bold text-navy-950">{totalCount} Matching Organisations</span>
            <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {verifiedVisibleCount} Verified on page
            </span>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => loadVendors()}
            leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
          >
            Refresh
          </Button>
        </div>
      </Card>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
          {error}
        </div>
      )}

      {/* Results Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="h-64 rounded-3xl bg-cream-50 border border-cream-300 animate-pulse p-5"
            />
          ))}
        </div>
      ) : vendors.length === 0 ? (
        <EmptyState
          title="No Matching Event Agencies"
          description="Try broadening your service category, city filter, or search keywords."
          actionLabel="Reset Filters"
          onAction={() => {
            setSearch('');
            setSelectedCategory('All');
            setSelectedCity('All');
            setVerifiedOnly(false);
            setPage(1);
          }}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {vendors.map((v) => {
            const vid = v._id || v.id || '';
            const visibleCats = (v.serviceCategories || []).slice(0, 3);
            const extraCats = Math.max(0, (v.serviceCategories || []).length - 3);
            return (
              <Card
                key={vid}
                variant="cream"
                className="p-5 border border-cream-300 hover:border-coral-400 transition-all flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  {/* Top Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        to={`/vendors/${vid}`}
                        className="text-base font-black text-navy-950 hover:text-coral-600 transition-colors block truncate"
                      >
                        {v.companyName || v.name}
                      </Link>
                      <span className="text-[11px] font-semibold text-navy-500 block">
                        {REG_TYPE_LABELS[v.registrationType] || v.registrationType}
                      </span>
                    </div>

                    {v.verificationStatus === 'verified' ? (
                      <Badge variant="success" size="sm" dot>
                        Verified
                      </Badge>
                    ) : (
                      <Badge variant="warning" size="sm">
                        {v.verificationStatus}
                      </Badge>
                    )}
                  </div>

                  {v.tagline && (
                    <p className="text-xs text-navy-700 line-clamp-2 leading-relaxed">{v.tagline}</p>
                  )}

                  {/* Metrics Row */}
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-navy-600">
                    <span className="inline-flex items-center gap-1 font-bold text-navy-950">
                      <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                      {v.rating ? v.rating.toFixed(1) : 'New'} ({v.reviewsCount || 0})
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Award className="w-3.5 h-3.5 text-emerald-600" />
                      {v.completedContracts || 0} contracts
                    </span>
                    {v.teamSize ? (
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-navy-500" />
                        {v.teamSize} staff
                      </span>
                    ) : null}
                  </div>

                  {/* Capabilities */}
                  <div className="flex flex-wrap gap-1.5">
                    {visibleCats.map((cat) => (
                      <span
                        key={cat}
                        className="px-2 py-0.5 rounded-lg bg-cream-100 border border-cream-300 text-[10px] font-bold text-navy-800"
                      >
                        {cat}
                      </span>
                    ))}
                    {extraCats > 0 && (
                      <span className="px-2 py-0.5 rounded-lg bg-cream-200 text-[10px] font-bold text-navy-600">
                        +{extraCats}
                      </span>
                    )}
                  </div>

                  {/* Cities */}
                  <div className="flex items-center gap-1.5 text-[11px] text-navy-600 truncate">
                    <MapPin className="w-3.5 h-3.5 text-coral-500 shrink-0" />
                    <span className="truncate">
                      {(v.serviceCities || []).length > 0
                        ? v.serviceCities.join(', ')
                        : 'Pan-India'}
                    </span>
                  </div>
                </div>

                {/* Footer CTA */}
                <div className="pt-3 border-t border-cream-200 flex items-center justify-between gap-2">
                  <div className="text-[11px] text-navy-600">
                    <span className="block text-[10px] uppercase tracking-wider text-navy-400 font-bold">
                      Min Project
                    </span>
                    <span className="font-black text-navy-950 inline-flex items-center">
                      <IndianRupee className="w-3 h-3" />
                      {v.minProjectBudget
                        ? v.minProjectBudget.toLocaleString('en-IN')
                        : 'Flexible'}
                    </span>
                  </div>

                  <Link to={`/vendors/${vid}`}>
                    <Button
                      variant="cream"
                      size="sm"
                      rightIcon={<ArrowRight className="w-3.5 h-3.5 text-coral-500" />}
                    >
                      Inspect Profile
                    </Button>
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            leftIcon={<ChevronLeft className="w-4 h-4" />}
          >
            Previous
          </Button>
          <span className="text-xs font-bold text-navy-700">
            Page {page} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            rightIcon={<ChevronRight className="w-4 h-4" />}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
};

export default VendorDirectory;
