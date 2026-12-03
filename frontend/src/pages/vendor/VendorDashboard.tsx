import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { apiClient } from '@/api/client';
import { useConfirm } from '@/context/ConfirmContext';
import { useToast } from '@/context/ToastContext';
import type { Event, Task, Tender, TenderBid, VendorProfile } from '@/types';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/EmptyState';
import {
  Award,
  Briefcase,
  Building2,
  Clock,
  DollarSign,
  Gavel,
  RefreshCw,
  AlertCircle,
  Star,
  ArrowRight,
  ListChecks,
} from 'lucide-react';

interface SyncedBudgetSummary {
  totalBudget: number;
  expenseCategories: Array<{ category: string; allocatedAmount: number }>;
  totalActualSpent: number;
}

export const VendorDashboard: React.FC = () => {
  const confirm = useConfirm();
  const toast = useToast();
  const [vendor, setVendor] = useState<VendorProfile | null>(null);
  const [bids, setBids] = useState<TenderBid[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [activeTab, setActiveTab] = useState<'bids' | 'counters' | 'contracts'>('bids');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Synced Contract Budget Preview Modal
  const [budgetModalData, setBudgetModalData] = useState<{
    eventTitle: string;
    budget: SyncedBudgetSummary | null;
  } | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [vRes, bRes, tRes] = await Promise.allSettled([
        apiClient.get('/vendors/me'),
        apiClient.get('/bids/my'),
        apiClient.get('/tasks'),
      ]);

      if (vRes.status === 'fulfilled') {
        setVendor(vRes.value.data?.data?.vendor || null);
      }
      if (bRes.status === 'fulfilled') {
        setBids(bRes.value.data?.data?.bids || []);
      } else {
        throw bRes.reason;
      }
      if (tRes.status === 'fulfilled') {
        setTasks(tRes.value.data?.data?.tasks || []);
      }
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      setError(e.response?.data?.message || 'Unable to load agency dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleWithdraw = async (bidId: string) => {
    const confirmed = await confirm({
      title: 'Withdraw Offer',
      message: 'Withdraw this active offer from the tender? You can still submit a revised bid before closing.',
      confirmText: 'Withdraw Offer',
      variant: 'danger',
    });
    if (!confirmed) return;
    setBusyId(bidId);
    setError(null);
    try {
      await apiClient.patch(`/bids/${bidId}/withdraw`);
      toast.info('Offer withdrawn cleanly.');
      await loadDashboard();
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      toast.error(e.response?.data?.message || 'Unable to withdraw bid.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCounterRespond = async (bidId: string, action: 'accept' | 'decline') => {
    setBusyId(bidId);
    setError(null);
    try {
      await apiClient.patch(`/bids/${bidId}/respond`, { action });
      toast.success(
        action === 'accept'
          ? 'Counter-offer accepted and quote updated!'
          : 'Counter-offer declined; your original quote remains active.'
      );
      await loadDashboard();
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      toast.error(e.response?.data?.message || 'Failed to respond to counter-offer.');
    } finally {
      setBusyId(null);
    }
  };

  const handleUpdateTaskStatus = async (taskId: string, status: 'in_progress' | 'completed') => {
    setBusyId(taskId);
    setError(null);
    try {
      await apiClient.patch(`/tasks/${taskId}/status`, { status });
      toast.success(`Deliverable marked as ${status.replace('_', ' ')}.`);
      await loadDashboard();
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      toast.error(e.response?.data?.message || 'Failed to update task status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleOpenBudgetModal = async (eventId: string, eventTitle: string) => {
    setBusyId(`budget-${eventId}`);
    try {
      const res = await apiClient.get(`/events/${eventId}/budget`);
      setBudgetModalData({
        eventTitle,
        budget: {
          totalBudget: res.data?.data?.budget?.totalBudget || 0,
          expenseCategories: res.data?.data?.budget?.expenseCategories || [],
          totalActualSpent: res.data?.data?.totalActualSpent || 0,
        },
      });
    } catch {
      setBudgetModalData({ eventTitle, budget: null });
    } finally {
      setBusyId(null);
    }
  };

  const activeBids = bids.filter((b) => ['submitted', 'shortlisted'].includes(b.status));
  const counterOffers = bids.filter((b) => b.status === 'counter_offered');
  const awardedContracts = bids.filter((b) => b.status === 'awarded');
  const pendingTasksCount = tasks.filter((t) => t.status !== 'completed').length;

  const bidBadge = (status: TenderBid['status']) => {
    switch (status) {
      case 'awarded':
        return <Badge variant="success" size="sm">Awarded</Badge>;
      case 'shortlisted':
        return <Badge variant="info" size="sm" dot>Shortlisted</Badge>;
      case 'counter_offered':
        return <Badge variant="warning" size="sm" dot>Action Needed</Badge>;
      case 'rejected':
        return <Badge variant="danger" size="sm">Not Selected</Badge>;
      case 'withdrawn':
        return <Badge variant="default" size="sm">Withdrawn</Badge>;
      default:
        return <Badge variant="default" size="sm">Submitted</Badge>;
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-6">
        <div className="w-9 h-9 border-3 border-coral-500 border-t-transparent rounded-full animate-spin mb-3" />
        <p className="text-xs font-semibold text-navy-600">Loading organisation workspace...</p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cream-200 border border-cream-300 text-navy-800 text-xs font-bold uppercase tracking-wider mb-2">
            <Briefcase className="w-3.5 h-3.5 text-coral-500" />
            <span>Organisation Workspace</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-navy-950 tracking-tight">
            {vendor?.companyName || 'Agency & Vendor Command Hub'}
          </h1>
          <div className="flex flex-wrap items-center gap-3 text-xs text-navy-600 mt-1">
            {vendor ? (
              <>
                <Badge
                  variant={
                    vendor.verificationStatus === 'verified'
                      ? 'success'
                      : vendor.verificationStatus === 'rejected'
                        ? 'danger'
                        : 'warning'
                  }
                  size="sm"
                  dot
                >
                  {vendor.verificationStatus === 'verified'
                    ? 'Verified Organisation'
                    : vendor.verificationStatus === 'rejected'
                      ? 'Verification Rejected'
                      : 'Verification Pending'}
                </Badge>
                <span className="inline-flex items-center gap-1 font-semibold">
                  <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                  {vendor.rating ? vendor.rating.toFixed(1) : 'New'} ({vendor.reviewsCount || 0} reviews)
                </span>
                <span>{vendor.completedContracts || 0} contracts awarded</span>
              </>
            ) : (
              <span>Complete your organisation onboarding to bid on live tenders.</span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            to="/vendor/tenders"
            variant="primary"
            size="sm"
            leftIcon={<Briefcase className="w-4 h-4" />}
          >
            Browse Open Tenders
          </Button>
          <Button
            to="/vendor/profile"
            variant="cream"
            size="sm"
            leftIcon={<Building2 className="w-4 h-4" />}
          >
            {vendor ? 'Edit Org Profile' : 'Setup Org Profile'}
          </Button>
          <button
            type="button"
            onClick={loadDashboard}
            className="p-2 rounded-xl border border-cream-300 text-navy-700 hover:bg-cream-200 cursor-pointer"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Onboarding Prompt */}
      {!vendor && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              <strong>Action Required:</strong> Complete your Organisation Profile (company name, service categories, cities, GST) before submitting tender bids.
            </span>
          </div>
          <Button to="/vendor/profile" variant="primary" size="sm" className="shrink-0">
            Complete Profile Now
          </Button>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card variant="cream" className="p-5 border border-cream-300">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-navy-600">Active Bids</span>
            <Gavel className="w-4 h-4 text-coral-500" />
          </div>
          <span className="text-2xl sm:text-3xl font-black text-navy-950 block mt-2">
            {activeBids.length}
          </span>
          <span className="text-[11px] text-navy-500">Under host review</span>
        </Card>

        <Card variant="cream" className="p-5 border border-cream-300">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-700">Counter-Offers</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <span className="text-2xl sm:text-3xl font-black text-amber-700 block mt-2">
            {counterOffers.length}
          </span>
          <span className="text-[11px] text-amber-600">Awaiting your response</span>
        </Card>

        <Card variant="cream" className="p-5 border border-cream-300">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">Awarded</span>
            <Award className="w-4 h-4 text-emerald-600" />
          </div>
          <span className="text-2xl sm:text-3xl font-black text-emerald-700 block mt-2">
            {awardedContracts.length}
          </span>
          <span className="text-[11px] text-emerald-600">Active contracts won</span>
        </Card>

        <Card variant="cream" className="p-5 border border-cream-300">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-navy-600">Deliverables</span>
            <ListChecks className="w-4 h-4 text-navy-700" />
          </div>
          <span className="text-2xl sm:text-3xl font-black text-navy-950 block mt-2">
            {pendingTasksCount}
          </span>
          <span className="text-[11px] text-navy-500">Pending milestone tasks</span>
        </Card>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-cream-300 pb-3">
        {[
          { id: 'bids' as const, label: `All Submitted Bids (${bids.length})` },
          { id: 'counters' as const, label: `Counter-Offers (${counterOffers.length})` },
          {
            id: 'contracts' as const,
            label: `Awarded Contracts & Tasks (${awardedContracts.length})`,
          },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === tab.id
                ? 'bg-navy-950 text-cream-50 shadow-xs'
                : 'bg-cream-50 border border-cream-300 text-navy-700 hover:bg-cream-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: ALL SUBMITTED BIDS */}
      {activeTab === 'bids' && (
        bids.length === 0 ? (
          <EmptyState
            icon={<Briefcase className="w-7 h-7 text-coral-500" />}
            title="No Tender Offers Submitted Yet"
            description="Browse live event tenders in your city and submit competitive quotes to win contracts."
            actionLabel="Browse Open Tenders"
            onAction={() => (window.location.href = '/vendor/tenders')}
          />
        ) : (
          <div className="space-y-3">
            {bids.map((b) => {
              const bId = b._id || b.id || '';
              const t = typeof b.tenderId === 'object' ? (b.tenderId as Tender) : null;
              const tId = t ? t._id || t.id || '' : String(b.tenderId);
              const ev = typeof b.eventId === 'object' ? (b.eventId as Event) : null;
              const canWithdraw =
                ['submitted', 'shortlisted', 'counter_offered'].includes(b.status) &&
                t &&
                !['awarded', 'completed'].includes(t.status);

              return (
                <Card
                  key={bId}
                  variant="cream"
                  className="p-4 sm:p-5 border border-cream-300 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {bidBadge(b.status)}
                      {t?.biddingType && (
                        <Badge variant="navy" size="sm">
                          {t.biddingType === 'lot_wise' ? 'Lot-Wise' : 'Turnkey'}
                        </Badge>
                      )}
                      {t?.city && <span className="text-[11px] text-navy-500">{t.city}</span>}
                    </div>
                    <h3 className="text-base font-black text-navy-950 truncate">
                      {t?.title || ev?.title || 'Tender Brief'}
                    </h3>
                    <p className="text-xs text-navy-600">
                      Quote: <strong className="text-navy-950">₹{(b.quotedTotal || 0).toLocaleString('en-IN')}</strong>
                      {' · '}Covers {b.coveredRequirementIds.length} package(s)
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Link to={`/tenders/${tId}`}>
                      <Button variant="cream" size="sm" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
                        View Tender
                      </Button>
                    </Link>
                    {canWithdraw && (
                      <Button
                        variant="outline"
                        size="sm"
                        isLoading={busyId === bId}
                        onClick={() => handleWithdraw(bId)}
                        className="text-rose-600 border-rose-200 hover:bg-rose-50"
                      >
                        Withdraw
                      </Button>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )
      )}

      {/* TAB 2: COUNTER-OFFERS */}
      {activeTab === 'counters' && (
        counterOffers.length === 0 ? (
          <EmptyState
            icon={<Clock className="w-6 h-6 text-amber-500" />}
            title="No Pending Counter-Offers"
            description="When an event host proposes a revised price or milestone adjustment, it will appear right here."
          />
        ) : (
          <div className="space-y-4">
            {counterOffers.map((b) => {
              const bId = b._id || b.id || '';
              const t = typeof b.tenderId === 'object' ? (b.tenderId as Tender) : null;
              const latestCounter = [...(b.negotiationHistory || [])]
                .reverse()
                .find((nh) => nh.actorRole === 'organizer' && nh.action === 'counter');

              return (
                <Card key={bId} variant="cream" className="p-5 border border-amber-300 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <Badge variant="warning" size="sm" dot>Host Counter-Offer</Badge>
                      <h3 className="text-base font-black text-navy-950 mt-1">
                        {t?.title || 'Tender Brief'}
                      </h3>
                    </div>
                    <div className="text-right">
                      <span className="text-[11px] text-navy-500 block line-through">
                        Your Quote: ₹{(b.quotedTotal || 0).toLocaleString('en-IN')}
                      </span>
                      <span className="text-lg font-black text-amber-700">
                        Proposed: ₹{(latestCounter?.proposedAmount || 0).toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                  {latestCounter?.note && (
                    <p className="text-xs text-navy-800 bg-amber-50 p-3 rounded-xl border border-amber-200">
                      {latestCounter.note}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="primary"
                      size="sm"
                      isLoading={busyId === bId}
                      onClick={() => handleCounterRespond(bId, 'accept')}
                    >
                      Accept Counter-Offer
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      isLoading={busyId === bId}
                      onClick={() => handleCounterRespond(bId, 'decline')}
                    >
                      Decline (Keep Original Quote)
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        )
      )}

      {/* TAB 3: AWARDED CONTRACTS & DELIVERABLES */}
      {activeTab === 'contracts' && (
        <div className="space-y-6">
          {awardedContracts.length === 0 ? (
            <EmptyState
              icon={<Award className="w-7 h-7 text-emerald-600" />}
              title="No Awarded Contracts Yet"
              description="Submitted offers that win a host award will appear here alongside their synced milestone tasks."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {awardedContracts.map((b) => {
                const bId = b._id || b.id || '';
                const ev = typeof b.eventId === 'object' ? (b.eventId as Event) : null;
                const t = typeof b.tenderId === 'object' ? (b.tenderId as Tender) : null;
                const evId = ev ? ev._id || ev.id || '' : String(b.eventId);

                return (
                  <Card key={bId} variant="cream" className="p-5 border border-emerald-300 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Badge variant="success" size="sm">Awarded Contract</Badge>
                        <h3 className="text-base font-black text-navy-950 mt-1">
                          {t?.title || ev?.title}
                        </h3>
                      </div>
                      <span className="text-base font-black text-emerald-700">
                        ₹{(b.quotedTotal || 0).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="text-xs text-navy-600">
                      {b.milestones?.length || 0} milestone(s) · Tender status:{' '}
                      <strong className="capitalize">{(t?.status || 'awarded').replace('_', ' ')}</strong>
                    </div>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Button
                        variant="navy"
                        size="sm"
                        isLoading={busyId === `budget-${evId}`}
                        onClick={() => handleOpenBudgetModal(evId, ev?.title || t?.title || 'Event')}
                        leftIcon={<DollarSign className="w-3.5 h-3.5 text-emerald-400" />}
                      >
                        View Synced Budget
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}

          {/* Execution Milestone Checklist */}
          <Card variant="cream" className="p-6 border border-cream-300 space-y-4">
            <h2 className="text-sm font-black uppercase tracking-wider text-navy-950 flex items-center gap-2">
              <ListChecks className="w-4 h-4 text-coral-500" />
              <span>Assigned Contract Deliverables ({tasks.length})</span>
            </h2>

            {tasks.length === 0 ? (
              <p className="text-xs text-navy-500">
                No execution deliverable tasks assigned yet. Milestone tasks auto-seed when a host awards your contract.
              </p>
            ) : (
              <div className="space-y-2.5">
                {tasks.map((task) => {
                  const taskId = task._id || task.id || '';
                  const ev = typeof task.eventId === 'object' ? (task.eventId as Event) : null;
                  return (
                    <div
                      key={taskId}
                      className="p-3.5 rounded-xl bg-cream-100 border border-cream-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge
                            variant={
                              task.status === 'completed'
                                ? 'success'
                                : task.status === 'in_progress'
                                  ? 'info'
                                  : 'warning'
                            }
                            size="sm"
                          >
                            {task.status.replace('_', ' ')}
                          </Badge>
                          {ev?.title && (
                            <span className="text-[11px] font-bold text-navy-600">{ev.title}</span>
                          )}
                        </div>
                        <p className="font-bold text-navy-950">{task.title}</p>
                        {task.deadline && (
                          <span className="text-[11px] text-navy-500 block">
                            Target: {new Date(task.deadline).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {task.status === 'pending' && (
                          <Button
                            variant="cream"
                            size="sm"
                            isLoading={busyId === taskId}
                            onClick={() => handleUpdateTaskStatus(taskId, 'in_progress')}
                          >
                            Start Work
                          </Button>
                        )}
                        {task.status !== 'completed' && (
                          <Button
                            variant="primary"
                            size="sm"
                            isLoading={busyId === taskId}
                            onClick={() => handleUpdateTaskStatus(taskId, 'completed')}
                          >
                            Mark Completed
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* SYNCED CONTRACT BUDGET MODAL */}
      <Modal
        isOpen={Boolean(budgetModalData)}
        onClose={() => setBudgetModalData(null)}
        title="Synced Contract Budget Allocation"
        description={budgetModalData?.eventTitle}
      >
        <div className="space-y-3 pt-2 text-xs">
          {!budgetModalData?.budget ? (
            <p className="text-navy-600">Budget breakdown not populated for this event yet.</p>
          ) : (
            <>
              <div className="p-3 rounded-xl bg-cream-100 border border-cream-300 flex items-center justify-between font-bold">
                <span>Total Contract Budget:</span>
                <span className="text-emerald-700 text-sm">
                  ₹{budgetModalData.budget.totalBudget.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="space-y-1.5">
                {budgetModalData.budget.expenseCategories.map((cat, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-lg bg-cream-50 border border-cream-200 flex items-center justify-between"
                  >
                    <span className="font-semibold text-navy-900">{cat.category}</span>
                    <span className="font-bold text-navy-950">
                      ₹{(cat.allocatedAmount || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
          <div className="flex justify-end pt-2">
            <Button variant="outline" size="sm" onClick={() => setBudgetModalData(null)}>
              Close
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default VendorDashboard;
