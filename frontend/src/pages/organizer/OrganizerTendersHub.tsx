import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiClient } from '@/api/client';
import type { ApiResponse, Event, Tender, TenderStatus } from '@/types';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import {
  ArrowRight,
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  DollarSign,
  Gavel,
  Lock,
  MapPin,
  MessageSquare,
  RefreshCw,
  Search,
} from 'lucide-react';

type FilterGroup = 'all' | 'active' | 'evaluation' | 'awarded' | 'draft' | 'closed';

const FILTER_TABS: Array<{ key: FilterGroup; label: string }> = [
  { key: 'all', label: 'All Tenders' },
  { key: 'active', label: 'Open For Bids' },
  { key: 'evaluation', label: 'Under Review' },
  { key: 'awarded', label: 'Awarded & Active' },
  { key: 'draft', label: 'Drafts' },
  { key: 'closed', label: 'Completed / Cancelled' },
];

export const OrganizerTendersHub: React.FC = () => {
  const [tenders, setTenders] = useState<Tender[]>([]);
  const [activeFilter, setActiveFilter] = useState<FilterGroup>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadHostTenders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get<ApiResponse<{ tenders: Tender[] }>>('/tenders/my');
      setTenders(res.data?.data?.tenders || []);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      setError(e.response?.data?.message || 'Unable to load your event tenders.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHostTenders();
  }, [loadHostTenders]);

  const statusBadge = (status: TenderStatus) => {
    switch (status) {
      case 'open':
        return <Badge variant="success" size="sm" dot>Open For Bids</Badge>;
      case 'under_review':
        return <Badge variant="warning" size="sm" dot>Under Review</Badge>;
      case 'partially_awarded':
        return <Badge variant="coral" size="sm" dot>Partially Awarded</Badge>;
      case 'awarded':
      case 'in_execution':
        return <Badge variant="info" size="sm" dot>{status.replace('_', ' ')}</Badge>;
      case 'completed':
        return <Badge variant="navy" size="sm">Completed</Badge>;
      case 'cancelled':
        return <Badge variant="danger" size="sm">Cancelled</Badge>;
      case 'draft':
      default:
        return <Badge variant="default" size="sm">Draft</Badge>;
    }
  };

  const matchesFilter = (t: Tender) => {
    if (activeFilter === 'active') return t.status === 'open' || t.status === 'partially_awarded';
    if (activeFilter === 'evaluation') return t.status === 'under_review';
    if (activeFilter === 'awarded') return t.status === 'awarded' || t.status === 'in_execution';
    if (activeFilter === 'draft') return t.status === 'draft';
    if (activeFilter === 'closed') return t.status === 'completed' || t.status === 'cancelled';
    return true;
  };

  const filteredTenders = tenders.filter((t) => {
    if (!matchesFilter(t)) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const ev = typeof t.eventId === 'object' ? (t.eventId as Event) : null;
    return (
      t.title?.toLowerCase().includes(q) ||
      t.city?.toLowerCase().includes(q) ||
      ev?.title?.toLowerCase().includes(q)
    );
  });

  const openCount = tenders.filter(
    (t) => t.status === 'open' || t.status === 'partially_awarded' || t.status === 'under_review'
  ).length;
  const awardedCount = tenders.filter((t) =>
    ['partially_awarded', 'awarded', 'in_execution', 'completed'].includes(t.status)
  ).length;
  const totalBids = tenders.reduce((sum, t) => sum + (t.bidCount || 0), 0);
  const pendingQuestions = tenders.reduce((sum, t) => sum + (t.unansweredQuestionsCount || 0), 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cream-200 border border-cream-300 text-navy-800 text-[11px] font-black uppercase tracking-wider">
            <Gavel className="w-3.5 h-3.5 text-coral-500" />
            Host Procurement Hub
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-navy-950 tracking-tight">
            Tenders &amp; Agency Contracts
          </h1>
          <p className="text-xs sm:text-sm text-navy-600">
            Track open RFPs, respond to vendor pre-bid Q&amp;A, compare sealed quotes, and manage awarded milestones.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button
            to="/vendors"
            variant="cream"
            size="sm"
            leftIcon={<Building2 className="w-4 h-4 text-navy-700" />}
          >
            Scout Agencies
          </Button>
          <Button
            to="/organizer/create-event?mode=tender"
            variant="primary"
            size="sm"
            leftIcon={<Briefcase className="w-4 h-4" />}
          >
            Launch New Tender
          </Button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card variant="cream" className="p-4 border border-cream-300">
          <span className="text-[11px] font-bold uppercase tracking-wider text-navy-500">
            Active Solicitations
          </span>
          <div className="text-2xl font-black text-navy-950 mt-1">{openCount}</div>
          <span className="text-[11px] text-navy-600">of {tenders.length} total tenders</span>
        </Card>

        <Card variant="cream" className="p-4 border border-cream-300">
          <span className="text-[11px] font-bold uppercase tracking-wider text-navy-500">
            Total Bids Received
          </span>
          <div className="text-2xl font-black text-navy-950 mt-1">{totalBids}</div>
          <span className="text-[11px] text-navy-600">across your published briefs</span>
        </Card>

        <Card variant="cream" className="p-4 border border-cream-300">
          <span className="text-[11px] font-bold uppercase tracking-wider text-navy-500">
            Awarded Contracts
          </span>
          <div className="text-2xl font-black text-emerald-700 mt-1">{awardedCount}</div>
          <span className="text-[11px] text-navy-600">synced to budgets &amp; tasks</span>
        </Card>

        <Card variant="cream" className="p-4 border border-cream-300">
          <span className="text-[11px] font-bold uppercase tracking-wider text-navy-500">
            Unanswered Q&amp;A
          </span>
          <div
            className={`text-2xl font-black mt-1 ${
              pendingQuestions > 0 ? 'text-amber-600' : 'text-navy-950'
            }`}
          >
            {pendingQuestions}
          </div>
          <span className="text-[11px] text-navy-600">vendor clarification questions</span>
        </Card>
      </div>

      {/* Filters & Search */}
      <Card variant="cream" className="p-4 border border-cream-300 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveFilter(tab.key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  activeFilter === tab.key
                    ? 'bg-navy-950 text-cream-50'
                    : 'bg-cream-100 border border-cream-300 text-navy-700 hover:bg-cream-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 md:w-64">
              <Search className="w-3.5 h-3.5 text-navy-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by title, event, or city..."
                className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-cream-100 border border-cream-300 text-xs text-navy-950 focus:outline-none focus:border-coral-500"
              />
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={loadHostTenders}
              leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
            >
              Refresh
            </Button>
          </div>
        </div>
      </Card>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
          {error}
        </div>
      )}

      {/* List */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-36 rounded-3xl bg-cream-50 border border-cream-300 animate-pulse" />
          ))}
        </div>
      ) : filteredTenders.length === 0 ? (
        <EmptyState
          icon={<Gavel className="w-7 h-7 text-coral-500" />}
          title={tenders.length === 0 ? 'No Tenders Launched Yet' : 'No Tenders Match This Filter'}
          description={
            tenders.length === 0
              ? 'Create an event in Tender Marketplace mode to invite competing turnkey or lot-wise bids from verified agencies.'
              : 'Try clearing your search or switching status filter tabs.'
          }
          actionLabel={tenders.length === 0 ? 'Launch First Event Tender' : 'Reset Filters'}
          onAction={() => {
            if (tenders.length === 0) {
              window.location.href = '/organizer/create-event?mode=tender';
            } else {
              setActiveFilter('all');
              setSearchQuery('');
            }
          }}
        />
      ) : (
        <div className="space-y-4">
          {filteredTenders.map((t) => {
            const ev = typeof t.eventId === 'object' ? (t.eventId as Event) : null;
            const eventIdStr = ev?._id || ev?.id || (typeof t.eventId === 'string' ? t.eventId : '');
            const tId = t._id || t.id || '';
            const lotsTotal = t.lotsTotalCount ?? t.requirements?.length ?? 0;
            const lotsRemaining = t.lotsRemainingCount ?? 0;

            return (
              <Card
                key={tId}
                variant="cream"
                className="p-5 sm:p-6 border border-cream-300 hover:border-coral-400 transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-5"
              >
                <div className="space-y-2.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {statusBadge(t.status)}
                    <Badge variant="coral" size="sm">
                      {t.biddingType === 'lot_wise' ? 'Lot-Wise' : 'Full Turnkey'}
                    </Badge>
                    {t.isSealedBid && (
                      <Badge variant="navy" size="sm">
                        <span className="inline-flex items-center gap-1">
                          <Lock className="w-3 h-3" />
                          Sealed
                        </span>
                      </Badge>
                    )}
                    {(t.unansweredQuestionsCount || 0) > 0 && (
                      <Badge variant="warning" size="sm">
                        <span className="inline-flex items-center gap-1">
                          <MessageSquare className="w-3 h-3" />
                          {t.unansweredQuestionsCount} Q&amp;A Pending
                        </span>
                      </Badge>
                    )}
                  </div>

                  <div>
                    <h2 className="text-lg font-black text-navy-950 truncate">
                      {t.title || ev?.title || 'Event Tender'}
                    </h2>
                    {ev?.title && t.title && ev.title !== t.title && (
                      <p className="text-xs font-semibold text-navy-500">Event: {ev.title}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-navy-600">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-coral-500" />
                      {t.city}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-navy-500" />
                      Deadline: {new Date(t.bidDeadline).toLocaleDateString()}
                    </span>
                    <span className="inline-flex items-center gap-1 font-bold text-navy-900">
                      <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
                      ₹{(t.budgetMin || 0).toLocaleString('en-IN')} – ₹
                      {(t.budgetMax || 0).toLocaleString('en-IN')}
                    </span>
                    <span className="inline-flex items-center gap-1 font-bold text-navy-900">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      {t.bidCount || 0} Bids · {lotsTotal} Lots ({lotsRemaining} open)
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  {['partially_awarded', 'awarded', 'in_execution', 'completed'].includes(t.status) && (
                    <Button to={`/organizer/budget?eventId=${eventIdStr}`} variant="outline" size="sm">
                      Synced Budget
                    </Button>
                  )}
                  <Link to={`/organizer/events/${eventIdStr}/tenders`}>
                    <Button
                      variant="primary"
                      size="sm"
                      rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                    >
                      Open Bid Studio
                    </Button>
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default OrganizerTendersHub;
