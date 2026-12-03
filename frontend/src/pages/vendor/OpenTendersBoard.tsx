import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { listOpenTenders } from '@/services/tenderService';
import { isRequestCanceled } from '@/utils/formatters';
import { REQUIREMENT_CATEGORIES, type Event, type Tender } from '@/types';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import {
  Briefcase,
  Search,
  MapPin,
  Clock,
  Users,
  Lock,
  ArrowRight,
  RefreshCw,
  IndianRupee,
  CalendarPlus,
} from 'lucide-react';

export const OpenTendersBoard: React.FC = () => {
  const { user } = useAuth();

  const [tenders, setTenders] = useState<Tender[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [biddingTypeFilter, setBiddingTypeFilter] = useState<'all' | 'turnkey' | 'lot_wise'>('all');
  const [nowTs] = useState(() => Date.now());

  const fetchOpenTenders = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const data = await listOpenTenders(
          {
            ...(search.trim() ? { search: search.trim() } : {}),
            ...(cityFilter.trim() ? { city: cityFilter.trim() } : {}),
            ...(categoryFilter !== 'All' ? { serviceCategory: categoryFilter } : {}),
            ...(biddingTypeFilter !== 'all' ? { biddingType: biddingTypeFilter } : {}),
            limit: 30,
          },
          signal
        );
        setTenders(data.tenders);
      } catch (err: unknown) {
        if (isRequestCanceled(err)) return;
        const e = err as { response?: { data?: { message?: string } } };
        setError(e.response?.data?.message || 'Unable to load open tenders.');
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [search, cityFilter, categoryFilter, biddingTypeFilter]
  );

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetchOpenTenders(controller.signal);
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [fetchOpenTenders]);

  const formatCountdown = (deadlineIso: string) => {
    const diffMs = new Date(deadlineIso).getTime() - nowTs;
    if (diffMs <= 0) return 'Deadline Closed';
    const days = Math.floor(diffMs / 86400000);
    const hrs = Math.floor((diffMs % 86400000) / 3600000);
    if (days > 0) return `${days}d ${hrs}h left`;
    return `${Math.max(1, hrs)}h left`;
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-8 space-y-6">
      {/* Header Banner */}
      <div className="p-6 sm:p-8 rounded-3xl bg-chrome text-white border border-chrome-border flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-coral-500/20 text-coral-300 border border-coral-500/30 text-[11px] font-extrabold uppercase tracking-wider">
            <Briefcase className="w-3.5 h-3.5" />
            <span>Gatherly B2B Tender Marketplace</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
            Open Event Briefs Seeking Organising Partners
          </h1>
          <p className="text-xs sm:text-sm text-chrome-subtle-fg">
            Browse verified event requirements posted by hosts, inspect technical packages, ask pre-bid questions, and submit itemized competitive offers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {user?.role === 'organizer' && (
            <Button
              to="/organizer/create-event?mode=tender"
              variant="primary"
              size="sm"
              leftIcon={<CalendarPlus className="w-4 h-4" />}
              className="rounded-full"
            >
              Post Event Tender
            </Button>
          )}
          {user?.role === 'vendor' && (
            <Button to="/vendor/dashboard" variant="cream" size="sm" className="rounded-full">
              My Bids &amp; Contracts
            </Button>
          )}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="p-4 rounded-2xl bg-cream-50 border border-cream-300 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-center">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-navy-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search event titles, stage specs, catering..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-cream-100 border border-cream-300 text-navy-950 focus:outline-none focus:border-coral-500"
          />
        </div>

        <div className="relative">
          <MapPin className="w-3.5 h-3.5 text-coral-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Filter city (e.g. Noida)"
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            className="w-full pl-8 pr-3 py-2 text-xs rounded-xl bg-cream-100 border border-cream-300 text-navy-950 focus:outline-none focus:border-coral-500"
          />
        </div>

        <select
          aria-label="Filter service category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="py-2 px-3 text-xs rounded-xl bg-cream-100 border border-cream-300 text-navy-950 focus:outline-none focus:border-coral-500"
        >
          <option value="All">All Service Categories</option>
          {REQUIREMENT_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-2">
          <select
            aria-label="Filter bidding type"
            value={biddingTypeFilter}
            onChange={(e) =>
              setBiddingTypeFilter(e.target.value as 'all' | 'turnkey' | 'lot_wise')
            }
            className="flex-1 py-2 px-3 text-xs rounded-xl bg-cream-100 border border-cream-300 text-navy-950 focus:outline-none focus:border-coral-500"
          >
            <option value="all">Turnkey &amp; Lot-Wise</option>
            <option value="turnkey">Turnkey Only</option>
            <option value="lot_wise">Lot-Wise Only</option>
          </select>

          <button
            type="button"
            onClick={() => fetchOpenTenders()}
            title="Refresh tenders"
            className="p-2 rounded-xl border border-cream-300 text-navy-700 hover:bg-cream-200 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Results Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((s) => (
            <div
              key={s}
              className="h-72 rounded-2xl bg-cream-50 border border-cream-300 animate-pulse p-5"
            />
          ))}
        </div>
      ) : error ? (
        <div className="p-6 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs text-center space-y-2">
          <p className="font-bold">{error}</p>
          <Button variant="outline" size="sm" onClick={() => fetchOpenTenders()}>
            Retry
          </Button>
        </div>
      ) : tenders.length === 0 ? (
        <EmptyState
          icon={<Briefcase className="w-7 h-7 text-coral-500" />}
          title="No Matching Open Tenders"
          description="Try broadening your city or category filters to explore more live event briefs."
          actionLabel="Clear Filters"
          onAction={() => {
            setSearch('');
            setCityFilter('');
            setCategoryFilter('All');
            setBiddingTypeFilter('all');
          }}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {tenders.map((t) => {
            const tId = t._id || t.id || '';
            const ev = typeof t.eventId === 'object' ? (t.eventId as Event) : null;
            return (
              <Card
                key={tId}
                variant="cream"
                className="p-5 border border-cream-300 flex flex-col justify-between gap-4 hover:border-coral-400 transition-all"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="coral" size="sm">
                        {t.biddingType === 'lot_wise' ? 'Lot-Wise' : 'Turnkey'}
                      </Badge>
                      {t.isSealedBid && (
                        <Badge variant="navy" size="sm">
                          <Lock className="w-2.5 h-2.5 mr-1 inline" />
                          Sealed
                        </Badge>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                      <Clock className="w-3 h-3" />
                      {formatCountdown(t.bidDeadline)}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-base font-black text-navy-950 line-clamp-2 leading-snug">
                      {t.title || ev?.title}
                    </h3>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-navy-600 mt-1.5">
                      <span className="inline-flex items-center gap-1 font-semibold">
                        <MapPin className="w-3 h-3 text-coral-500" />
                        {t.city}
                      </span>
                      {ev?.capacity && (
                        <span className="inline-flex items-center gap-1">
                          <Users className="w-3 h-3 text-navy-400" />
                          {ev.capacity} pax
                        </span>
                      )}
                      {ev?.startDate && (
                        <span>
                          {new Date(ev.startDate).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                          })}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Requirement Lot Tags */}
                  <div className="flex flex-wrap gap-1.5">
                    {(t.requirements || []).slice(0, 3).map((r, i) => (
                      <span
                        key={r._id || i}
                        className="px-2 py-0.5 rounded-lg bg-cream-100 border border-cream-300 text-[10px] font-semibold text-navy-800 truncate max-w-[160px]"
                      >
                        {r.serviceCategory}
                      </span>
                    ))}
                    {(t.requirements?.length || 0) > 3 && (
                      <span className="px-2 py-0.5 rounded-lg bg-cream-200 text-[10px] font-bold text-navy-700">
                        +{(t.requirements?.length || 0) - 3} more
                      </span>
                    )}
                  </div>
                </div>

                {/* Footer Price & CTA */}
                <div className="pt-3 border-t border-cream-200 flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-navy-500 block">
                      {t.budgetMasked ? 'Budget Band' : 'Target Ceiling'}
                    </span>
                    {t.budgetMasked || t.budgetMax === null ? (
                      <span className="text-xs font-bold text-navy-700">Undisclosed</span>
                    ) : (
                      <span className="text-sm font-black text-emerald-700 inline-flex items-center">
                        <IndianRupee className="w-3.5 h-3.5" />
                        {(t.budgetMax || 0).toLocaleString('en-IN')}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold text-navy-500">
                      {t.bidCount || 0} bids
                    </span>
                    <Link to={`/tenders/${tId}`}>
                      <Button
                        variant="primary"
                        size="sm"
                        rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                        className="rounded-full"
                      >
                        View &amp; Bid
                      </Button>
                    </Link>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default OpenTendersBoard;
