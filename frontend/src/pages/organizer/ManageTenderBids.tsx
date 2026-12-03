import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { apiClient } from '@/api/client';
import { useConfirm } from '@/context/ConfirmContext';
import { useToast } from '@/context/ToastContext';
import type { Event, Tender, TenderBid, TenderQuestion, VendorProfile } from '@/types';
import { VendorProfilePreviewModal } from '@/components/vendor/VendorProfilePreviewModal';
import { EditTenderModal } from '@/components/organizer/EditTenderModal';
import { BidCompareModal } from '@/components/organizer/BidCompareModal';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/EmptyState';
import {
  ArrowLeft,
  Briefcase,
  CheckCircle2,
  Clock,
  DollarSign,
  Gavel,
  Lock,
  MapPin,
  MessageSquare,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  AlertCircle,
  XCircle,
  Building2,
  Award,
  FileEdit,
  Columns2,
} from 'lucide-react';

export const ManageTenderBids: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const confirm = useConfirm();
  const toast = useToast();

  const [event, setEvent] = useState<Event | null>(null);
  const [tender, setTender] = useState<Tender | null>(null);
  const [bids, setBids] = useState<TenderBid[]>([]);
  const [questions, setQuestions] = useState<TenderQuestion[]>([]);
  const [sealedLocked, setSealedLocked] = useState<boolean>(false);

  const [activeTab, setActiveTab] = useState<'bids' | 'qa'>('bids');
  const [expandedBidId, setExpandedBidId] = useState<string | null>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Counter-Offer Modal
  const [counterModalBid, setCounterModalBid] = useState<TenderBid | null>(null);
  const [counterAmount, setCounterAmount] = useState<number>(0);
  const [counterNote, setCounterNote] = useState<string>('');

  // Award Confirmation Modal
  const [awardModalBid, setAwardModalBid] = useState<TenderBid | null>(null);

  // Review / Rating Modal (post-completion)
  const [reviewModalOpen, setReviewModalOpen] = useState<boolean>(false);
  const [reviewVendorId, setReviewVendorId] = useState<string>('');
  const [reviewRating, setReviewRating] = useState<number>(5);
  const [reviewComment, setReviewComment] = useState<string>('');

  // Q&A Reply Drafts mapped by questionId
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  // Quick-Preview Vendor Org Profile Modal
  const [previewVendor, setPreviewVendor] = useState<{
    id: string;
    summary: VendorProfile | null;
  } | null>(null);

  // Edit Tender & Side-by-Side Comparison Modals
  const [editModalOpen, setEditModalOpen] = useState<boolean>(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareModalOpen, setCompareModalOpen] = useState<boolean>(false);

  const toggleCompareBid = (bId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(bId)) return prev.filter((idVal) => idVal !== bId);
      if (prev.length >= 4) {
        toast.info('Select up to 4 offers to compare side by side.');
        return prev;
      }
      return [...prev, bId];
    });
  };

  const loadWorkspace = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [evRes, myTendersRes] = await Promise.all([
        apiClient.get(`/events/${id}`),
        apiClient.get('/tenders/my'),
      ]);

      const fetchedEvent: Event | null = evRes.data?.data?.event || null;
      const myTenders: Tender[] = myTendersRes.data?.data?.tenders || [];

      const matchedTender =
        myTenders.find((t) => {
          const evRef = typeof t.eventId === 'object' ? t.eventId._id || t.eventId.id : t.eventId;
          return evRef === id || t._id === id || t.id === id;
        }) || null;

      setEvent(fetchedEvent);
      setTender(matchedTender);

      if (matchedTender) {
        const tId = matchedTender._id || matchedTender.id;
        const [bidsRes, qaRes] = await Promise.all([
          apiClient.get(`/tenders/${tId}/bids`),
          apiClient.get(`/tenders/${tId}/questions`),
        ]);
        setBids(bidsRes.data?.data?.bids || []);
        setSealedLocked(Boolean(bidsRes.data?.data?.sealedLocked));
        setQuestions(qaRes.data?.data?.questions || []);
      }
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      setError(e.response?.data?.message || 'Unable to load tender workspace.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const tenderId = tender?._id || tender?.id || '';
  const eventId = event?._id || event?.id || id || '';

  const runTenderAction = async (label: string, fn: () => Promise<void>) => {
    setBusyId(label);
    setError(null);
    try {
      await fn();
      await loadWorkspace();
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      setError(e.response?.data?.message || `Action failed (${label}).`);
    } finally {
      setBusyId(null);
    }
  };

  const handlePublishTender = () =>
    runTenderAction('publish', async () => {
      await apiClient.patch(`/tenders/${tenderId}/publish`);
      toast.success('Tender published! Organisations can now discover and submit offers.');
    });

  const handleCloseBidding = () =>
    runTenderAction('close', async () => {
      await apiClient.patch(`/tenders/${tenderId}/close`);
      toast.info('Bidding closed and all quotes revealed for evaluation.');
    });

  const handleCancelTender = async () => {
    const confirmed = await confirm({
      title: 'Cancel Tender',
      message: 'Cancel this tender? Active bidders will be notified that solicitation has closed.',
      confirmText: 'Cancel Tender',
      variant: 'danger',
    });
    if (!confirmed) return;
    return runTenderAction('cancel', async () => {
      await apiClient.patch(`/tenders/${tenderId}/cancel`);
      toast.info('Tender cancelled and active bidders notified.');
    });
  };

  const handleCompleteTender = async () => {
    const confirmed = await confirm({
      title: 'Complete Tender Delivery',
      message: 'Mark this tender delivery completed? You will be able to submit an organisation rating next.',
      confirmText: 'Mark Completed',
      variant: 'primary',
    });
    if (!confirmed) {
      return;
    }
    return runTenderAction('complete', async () => {
      await apiClient.patch(`/tenders/${tenderId}/complete`);
      toast.success('Tender marked completed! You may now submit a rating.');
    });
  };

  const handleBidStatus = (bidId: string, status: 'submitted' | 'shortlisted' | 'rejected') =>
    runTenderAction(bidId, async () => {
      await apiClient.patch(`/bids/${bidId}/status`, { status });
      toast.success(`Offer marked as ${status}.`);
    });

  const handleSubmitCounter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!counterModalBid) return;
    const bidId = counterModalBid._id || counterModalBid.id || '';
    await runTenderAction(bidId, async () => {
      await apiClient.post(`/bids/${bidId}/counter`, {
        proposedAmount: Number(counterAmount),
        note: counterNote.trim(),
      });
      setCounterModalBid(null);
      setCounterNote('');
      toast.success('Counter-offer dispatched to organisation.');
    });
  };

  const handleConfirmAward = async () => {
    if (!awardModalBid) return;
    const bidId = awardModalBid._id || awardModalBid.id || '';
    await runTenderAction(bidId, async () => {
      const res = await apiClient.post(`/tenders/${tenderId}/award/${bidId}`);
      const createdTasks = res.data?.data?.createdTasksCount || 0;
      setAwardModalBid(null);
      toast.success(
        `Contract awarded! Event budget synced & ${createdTasks} execution milestone task(s) created.`
      );
    });
  };

  const handleSubmitForPublicTicketing = () =>
    runTenderAction('submit-public', async () => {
      await apiClient.patch(`/events/${eventId}/submit`);
      toast.success('Awarded event submitted for Super Admin public ticketing approval!');
    });

  const handleAnswerQuestion = async (qId: string) => {
    const answerText = (replyDrafts[qId] || '').trim();
    if (answerText.length < 2) {
      setError('Please enter a response before publishing an answer.');
      return;
    }
    await runTenderAction(qId, async () => {
      await apiClient.patch(`/tenders/${tenderId}/questions/${qId}/answer`, {
        answer: answerText,
        isPublic: true,
      });
      setReplyDrafts((prev) => ({ ...prev, [qId]: '' }));
      toast.success('Answer published to tender Q&A.');
    });
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    await runTenderAction('rate', async () => {
      await apiClient.post(`/tenders/${tenderId}/rate`, {
        ...(reviewVendorId ? { vendorId: reviewVendorId } : {}),
        rating: Number(reviewRating),
        comment: reviewComment.trim(),
      });
      setReviewModalOpen(false);
      setReviewComment('');
      toast.success('Vendor review saved and organisation rating updated!');
    });
  };

  const awardedBids = bids.filter((b) => b.status === 'awarded');
  const unansweredCount = questions.filter((q) => !q.answer).length;
  const hasActiveBids = bids.some((b) => b.status !== 'withdrawn');
  const selectedCompareBids = bids.filter((b) => compareIds.includes(b._id || b.id || ''));

  const tenderStatusBadge = (status: Tender['status']) => {
    switch (status) {
      case 'open':
        return <Badge variant="success" size="sm" dot>Open For Bids</Badge>;
      case 'under_review':
        return <Badge variant="warning" size="sm" dot>Under Review</Badge>;
      case 'partially_awarded':
        return <Badge variant="info" size="sm" dot>Partially Awarded</Badge>;
      case 'awarded':
        return <Badge variant="success" size="sm">Contract Awarded</Badge>;
      case 'completed':
        return <Badge variant="navy" size="sm">Completed</Badge>;
      case 'cancelled':
        return <Badge variant="danger" size="sm">Cancelled</Badge>;
      default:
        return <Badge variant="default" size="sm">Draft</Badge>;
    }
  };

  const bidStatusBadge = (status: TenderBid['status']) => {
    switch (status) {
      case 'awarded':
        return <Badge variant="success" size="sm">Awarded</Badge>;
      case 'shortlisted':
        return <Badge variant="info" size="sm" dot>Shortlisted</Badge>;
      case 'counter_offered':
        return <Badge variant="warning" size="sm" dot>Counter Sent</Badge>;
      case 'rejected':
        return <Badge variant="danger" size="sm">Rejected</Badge>;
      default:
        return <Badge variant="default" size="sm">Submitted</Badge>;
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-6">
        <div className="w-9 h-9 border-3 border-coral-500 border-t-transparent rounded-full animate-spin mb-3" />
        <p className="text-xs font-semibold text-navy-600">Loading tender workspace...</p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Top Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/organizer/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-navy-600 hover:text-coral-500 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Organizer Dashboard</span>
        </Link>

        <Button
          variant="outline"
          size="sm"
          onClick={loadWorkspace}
          leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
        >
          Refresh
        </Button>
      </div>

      {/* Feedback Banners */}
      {error && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!tender ? (
        <EmptyState
          icon={<Briefcase className="w-7 h-7 text-coral-500" />}
          title="No Tender Brief Attached Yet"
          description={
            event
              ? `"${event.title}" does not have an attached requirement tender brief.`
              : 'Select or create a tender-mode event to review offers.'
          }
          actionLabel="Create Tender Event"
          onAction={() => (window.location.href = '/organizer/create-event?mode=tender')}
        />
      ) : (
        <>
          {/* Tender Command Header */}
          <Card variant="cream" className="p-6 border border-cream-300 space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  {tenderStatusBadge(tender.status)}
                  <Badge variant="coral" size="sm">
                    {tender.biddingType === 'lot_wise' ? 'Lot-Wise Multi-Vendor' : 'Full Turnkey'}
                  </Badge>
                  {tender.isSealedBid && (
                    <Badge variant="navy" size="sm">
                      Sealed-Bid
                    </Badge>
                  )}
                </div>
                <h1 className="text-2xl sm:text-3xl font-black text-navy-950 tracking-tight">
                  {tender.title || event?.title}
                </h1>
                <div className="flex flex-wrap items-center gap-4 text-xs text-navy-600">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-coral-500" />
                    {tender.city}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-navy-500" />
                    Deadline:{' '}
                    {new Date(tender.bidDeadline).toLocaleString([], {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                  <span className="inline-flex items-center gap-1 font-bold text-navy-900">
                    <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
                    Budget: ₹{(tender.budgetMin || 0).toLocaleString('en-IN')} – ₹
                    {(tender.budgetMax || 0).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              {/* Lifecycle Controls */}
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {['draft', 'open'].includes(tender.status) && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setEditModalOpen(true)}
                    leftIcon={<FileEdit className="w-3.5 h-3.5" />}
                  >
                    Edit Brief
                  </Button>
                )}

                {tender.status === 'draft' && (
                  <Button
                    variant="primary"
                    size="sm"
                    isLoading={busyId === 'publish'}
                    onClick={handlePublishTender}
                    leftIcon={<Send className="w-3.5 h-3.5" />}
                  >
                    Publish Open Tender
                  </Button>
                )}

                {(tender.status === 'open' || tender.status === 'partially_awarded') && (
                  <Button
                    variant="navy"
                    size="sm"
                    isLoading={busyId === 'close'}
                    onClick={handleCloseBidding}
                    leftIcon={<Lock className="w-3.5 h-3.5 text-coral-400" />}
                  >
                    Close Bidding &amp; Reveal
                  </Button>
                )}

                {['draft', 'open', 'under_review'].includes(tender.status) && (
                  <Button
                    variant="outline"
                    size="sm"
                    isLoading={busyId === 'cancel'}
                    onClick={handleCancelTender}
                    className="text-rose-600 border-rose-200 hover:bg-rose-50"
                  >
                    Cancel Tender
                  </Button>
                )}

                {['awarded', 'partially_awarded', 'in_execution'].includes(tender.status) && (
                  <Button
                    variant="primary"
                    size="sm"
                    isLoading={busyId === 'complete'}
                    onClick={handleCompleteTender}
                    leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                  >
                    Mark Delivery Completed
                  </Button>
                )}

                {tender.status === 'completed' && awardedBids.length > 0 && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      const firstVendor = awardedBids[0].vendorId;
                      const vId =
                        typeof firstVendor === 'object' ? firstVendor._id || firstVendor.id || '' : firstVendor;
                      setReviewVendorId(vId);
                      setReviewModalOpen(true);
                    }}
                    leftIcon={<Star className="w-3.5 h-3.5" />}
                  >
                    Rate Organisation
                  </Button>
                )}
              </div>
            </div>

            {/* Post-Award Public Ticketing & Budget Sync Bridge */}
            {['partially_awarded', 'awarded', 'in_execution', 'completed'].includes(tender.status) && (
              <div className="p-4 rounded-2xl bg-navy-950 text-cream-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5 text-xs">
                  <span className="font-extrabold text-white flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-coral-400" />
                    Contract Awarded — Budget &amp; Tasks Synced
                  </span>
                  <span className="text-cream-300 text-[11px] block">
                    Winning milestone tasks have been assigned to the organisation and event budget has been populated.
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button to={`/organizer/budget?eventId=${eventId}`} variant="cream" size="sm">
                    View Synced Budget
                  </Button>
                  {event?.publicTicketingAfterAward && event.status === 'draft' && (
                    <Button
                      variant="primary"
                      size="sm"
                      isLoading={busyId === 'submit-public'}
                      onClick={handleSubmitForPublicTicketing}
                    >
                      Launch Public Ticketing
                    </Button>
                  )}
                </div>
              </div>
            )}

            {/* Requirements Coverage Overview */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
              {tender.requirements.map((reqItem, idx) => (
                <div
                  key={reqItem._id || idx}
                  className="p-3 rounded-xl bg-cream-100 border border-cream-300 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-navy-950 truncate">
                      {idx + 1}. {reqItem.title}
                    </span>
                    <Badge
                      variant={reqItem.status === 'assigned' ? 'success' : 'default'}
                      size="sm"
                    >
                      {reqItem.status === 'assigned' ? 'Assigned' : 'Open'}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-navy-600 line-clamp-2">{reqItem.specifications}</p>
                  <div className="flex items-center justify-between text-[11px] text-navy-500 pt-1">
                    <span>
                      {reqItem.serviceCategory} · {reqItem.quantity} {reqItem.unit}
                    </span>
                    <span className="font-bold text-navy-900">
                      Target ₹{(reqItem.targetBudget || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Tabs: Comparison Matrix vs Q&A */}
          <div className="flex items-center gap-2 border-b border-cream-300 pb-3">
            <button
              type="button"
              onClick={() => setActiveTab('bids')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'bids'
                  ? 'bg-navy-950 text-cream-50 shadow-xs'
                  : 'bg-cream-50 border border-cream-300 text-navy-700 hover:bg-cream-200'
              }`}
            >
              <Gavel className="w-3.5 h-3.5" />
              <span>Offers &amp; Comparison Matrix ({bids.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('qa')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'qa'
                  ? 'bg-navy-950 text-cream-50 shadow-xs'
                  : 'bg-cream-50 border border-cream-300 text-navy-700 hover:bg-cream-200'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>
                Pre-Bid Q&amp;A ({questions.length})
                {unansweredCount > 0 ? ` · ${unansweredCount} Pending` : ''}
              </span>
            </button>
          </div>

          {/* TAB 1: COMPARISON MATRIX */}
          {activeTab === 'bids' && (
            <div className="space-y-4">
              {sealedLocked && (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Lock className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>
                      <strong>Sealed-Bid Protection Active:</strong> Financial quotes are hidden until the bid deadline expires or you click <em>Close Bidding &amp; Reveal</em>.
                    </span>
                  </div>
                </div>
              )}

              {bids.length >= 2 && (
                <div className="p-3.5 rounded-2xl bg-cream-50 border border-cream-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs text-navy-700">
                    <span className="font-bold text-navy-950">Side-by-Side Comparison:</span> Select 2–4 offers using the checkboxes below, or launch a quick comparison.
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {compareIds.length > 0 && (
                      <Button variant="outline" size="sm" onClick={() => setCompareIds([])}>
                        Clear ({compareIds.length})
                      </Button>
                    )}
                    <Button
                      variant={selectedCompareBids.length >= 2 ? 'primary' : 'cream'}
                      size="sm"
                      leftIcon={<Columns2 className="w-3.5 h-3.5" />}
                      onClick={() => {
                        if (selectedCompareBids.length < 2) {
                          const defaultIds = bids
                            .slice(0, 3)
                            .map((b) => b._id || b.id || '')
                            .filter(Boolean);
                          setCompareIds(defaultIds);
                        }
                        setCompareModalOpen(true);
                      }}
                    >
                      {selectedCompareBids.length >= 2
                        ? `Compare ${selectedCompareBids.length} Selected`
                        : `Compare Top ${Math.min(3, bids.length)} Quotes`}
                    </Button>
                  </div>
                </div>
              )}

              {bids.length === 0 ? (
                <EmptyState
                  icon={<Gavel className="w-6 h-6 text-coral-500" />}
                  title="No Organisation Offers Yet"
                  description="Once organisations browse your published tender, their itemized bids and proposals will appear side-by-side here."
                />
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  {bids.map((bid) => {
                    const bId = bid._id || bid.id || '';
                    const vendor =
                      typeof bid.vendorId === 'object' ? (bid.vendorId as VendorProfile) : null;
                    const vendorIdStr =
                      vendor?._id || vendor?.id || (typeof bid.vendorId === 'string' ? bid.vendorId : '');
                    const isExpanded = expandedBidId === bId;
                    const isBusy = busyId === bId;
                    const canEvaluate =
                      ['submitted', 'shortlisted', 'counter_offered'].includes(bid.status) &&
                      ['open', 'partially_awarded', 'under_review'].includes(tender.status);

                    return (
                      <Card
                        key={bId}
                        variant="cream"
                        className={`p-5 border space-y-4 transition-all ${
                          bid.status === 'awarded'
                            ? 'border-emerald-400 ring-2 ring-emerald-500/20'
                            : bid.status === 'shortlisted'
                              ? 'border-coral-400'
                              : 'border-cream-300'
                        }`}
                      >
                        {/* Top Vendor Header + Financial Summary */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {vendorIdStr ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPreviewVendor({ id: vendorIdStr, summary: vendor })
                                  }
                                  className="text-base font-black text-navy-950 hover:text-coral-600 transition-colors truncate text-left underline decoration-coral-400/50 underline-offset-4 cursor-pointer"
                                  title="Inspect full agency profile, portfolio & reviews"
                                >
                                  {vendor?.companyName || vendor?.name || 'Registered Organisation'}
                                </button>
                              ) : (
                                <h3 className="text-base font-black text-navy-950 truncate">
                                  {vendor?.companyName || vendor?.name || 'Registered Organisation'}
                                </h3>
                              )}
                              {vendor?.verificationStatus === 'verified' && (
                                <span
                                  title="Verified Organisation"
                                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold"
                                >
                                  <ShieldCheck className="w-3 h-3" />
                                  Verified
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-3 text-[11px] text-navy-600">
                              <span className="inline-flex items-center gap-1 font-semibold">
                                <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                                {vendor?.rating ? vendor.rating.toFixed(1) : 'New'} (
                                {vendor?.reviewsCount || 0})
                              </span>
                              <span>{vendor?.completedContracts || 0} completed</span>
                              {vendor?.yearsOfExperience ? (
                                <span>{vendor.yearsOfExperience} yrs exp</span>
                              ) : null}
                              {bids.length >= 2 && (
                                <label className="inline-flex items-center gap-1 font-bold text-coral-600 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={compareIds.includes(bId)}
                                    onChange={() => toggleCompareBid(bId)}
                                    className="rounded accent-coral-500"
                                  />
                                  <span>Compare</span>
                                </label>
                              )}
                            </div>
                          </div>

                          <div className="text-right shrink-0 space-y-1">
                            {bidStatusBadge(bid.status)}
                            <div className="text-lg font-black text-navy-950">
                              {bid.isSealedMasked || bid.quotedTotal === null ? (
                                <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-700">
                                  <Lock className="w-3.5 h-3.5" />
                                  Sealed
                                </span>
                              ) : (
                                `₹${bid.quotedTotal.toLocaleString('en-IN')}`
                              )}
                            </div>
                            {bid.budgetFitPercent !== null && bid.budgetFitPercent !== undefined && (
                              <span
                                className={`text-[10px] font-bold block ${
                                  bid.budgetFitPercent <= 100
                                    ? 'text-emerald-700'
                                    : 'text-amber-700'
                                }`}
                              >
                                {bid.budgetFitPercent}% of target ceiling
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Covered Requirements Chips */}
                        <div className="flex flex-wrap gap-1.5">
                          {(bid.coveredRequirements || []).map((cr) => (
                            <span
                              key={cr._id}
                              className="px-2 py-0.5 rounded-lg bg-cream-100 border border-cream-300 text-[11px] font-semibold text-navy-800"
                            >
                              {cr.title}
                            </span>
                          ))}
                        </div>

                        {/* Pitch Summary */}
                        <p className="text-xs text-navy-700 bg-cream-100/70 p-3 rounded-xl border border-cream-200 leading-relaxed">
                          {bid.proposalPitch}
                        </p>

                        {/* Proposed Venue (if provided) */}
                        {bid.proposedVenue?.venueName && (
                          <div className="p-2.5 rounded-xl bg-cream-100 border border-cream-300 text-xs flex items-center gap-2">
                            <Building2 className="w-4 h-4 text-coral-500 shrink-0" />
                            <div className="min-w-0">
                              <span className="font-bold text-navy-950 block truncate">
                                Proposed Venue: {bid.proposedVenue.venueName}
                              </span>
                              <span className="text-[11px] text-navy-600 truncate block">
                                {bid.proposedVenue.address} · Cap {bid.proposedVenue.capacity || '-'}
                              </span>
                            </div>
                          </div>
                        )}

                        {/* Toggle Itemized Breakdown & History */}
                        <button
                          type="button"
                          onClick={() => setExpandedBidId(isExpanded ? null : bId)}
                          className="text-xs font-bold text-coral-600 hover:underline cursor-pointer"
                        >
                          {isExpanded ? 'Hide Line-Item Breakdown' : 'Inspect Itemized Quotes & Milestones'}
                        </button>

                        {isExpanded && (
                          <div className="space-y-3 pt-2 border-t border-cream-200 text-xs">
                            {!bid.isSealedMasked && bid.itemizedQuotes?.length > 0 && (
                              <div className="space-y-1.5">
                                <span className="text-[11px] font-extrabold uppercase tracking-wider text-navy-700 block">
                                  Itemized Quote Breakdown
                                </span>
                                {bid.itemizedQuotes.map((iq, idx) => {
                                  const lotTitle =
                                    tender.requirements.find((r) => r._id === iq.requirementId)?.title ||
                                    `Lot ${idx + 1}`;
                                  return (
                                    <div
                                      key={idx}
                                      className="p-2.5 rounded-xl bg-cream-100 border border-cream-200 flex items-start justify-between gap-3"
                                    >
                                      <div>
                                        <span className="font-bold text-navy-950 block">{lotTitle}</span>
                                        {iq.vendorRemarks && (
                                          <span className="text-[11px] text-navy-600">{iq.vendorRemarks}</span>
                                        )}
                                      </div>
                                      <span className="font-black text-navy-950 shrink-0">
                                        ₹{iq.quotedPrice.toLocaleString('en-IN')}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                            {!bid.isSealedMasked && bid.milestones?.length > 0 && (
                              <div className="space-y-1.5">
                                <span className="text-[11px] font-extrabold uppercase tracking-wider text-navy-700 block">
                                  Payment Milestones
                                </span>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                  {bid.milestones.map((m, idx) => (
                                    <div
                                      key={idx}
                                      className="px-2.5 py-2 rounded-lg bg-cream-100 border border-cream-200 text-[11px]"
                                    >
                                      <span className="font-bold text-navy-950">
                                        {m.title} ({m.percentage}%)
                                      </span>
                                      <span className="block text-navy-600">
                                        ₹{m.amount.toLocaleString('en-IN')} · {m.dueTrigger || 'Standard'}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {bid.exclusions && (
                              <div className="text-[11px] text-navy-600">
                                <strong>Exclusions:</strong> {bid.exclusions}
                              </div>
                            )}

                            {bid.negotiationHistory && bid.negotiationHistory.length > 0 && (
                              <div className="space-y-1">
                                <span className="text-[11px] font-extrabold uppercase tracking-wider text-navy-700 block">
                                  Negotiation Timeline
                                </span>
                                {bid.negotiationHistory.map((nh, idx) => (
                                  <div
                                    key={idx}
                                    className="text-[11px] px-2.5 py-1.5 rounded-lg bg-cream-100 border border-cream-200"
                                  >
                                    <strong className="capitalize">{nh.actorRole}</strong> ({nh.action})
                                    {nh.proposedAmount ? ` · ₹${nh.proposedAmount.toLocaleString('en-IN')}` : ''}
                                    {nh.note ? ` — ${nh.note}` : ''}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Host Evaluation Action Bar */}
                        {canEvaluate && (
                          <div className="pt-3 border-t border-cream-200 flex flex-wrap items-center gap-2">
                            {bid.status !== 'shortlisted' && (
                              <Button
                                variant="cream"
                                size="sm"
                                disabled={isBusy}
                                onClick={() => handleBidStatus(bId, 'shortlisted')}
                              >
                                Shortlist
                              </Button>
                            )}

                            {bid.status === 'shortlisted' && (
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={isBusy}
                                onClick={() => handleBidStatus(bId, 'submitted')}
                              >
                                Un-shortlist
                              </Button>
                            )}

                            {!sealedLocked && (
                              <Button
                                variant="navy"
                                size="sm"
                                disabled={isBusy}
                                onClick={() => {
                                  setCounterModalBid(bid);
                                  setCounterAmount(bid.quotedTotal || 0);
                                  setCounterNote('');
                                }}
                              >
                                Counter-Offer
                              </Button>
                            )}

                            {['submitted', 'shortlisted'].includes(bid.status) && !sealedLocked && (
                              <Button
                                variant="primary"
                                size="sm"
                                disabled={isBusy}
                                onClick={() => setAwardModalBid(bid)}
                                leftIcon={<Award className="w-3.5 h-3.5" />}
                              >
                                Award Contract
                              </Button>
                            )}

                            <Button
                              variant="outline"
                              size="sm"
                              disabled={isBusy}
                              onClick={() => handleBidStatus(bId, 'rejected')}
                              className="text-rose-600 border-rose-200 hover:bg-rose-50 ml-auto"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        )}
                      </Card>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: PRE-BID Q&A */}
          {activeTab === 'qa' && (
            <div className="space-y-4">
              {questions.length === 0 ? (
                <EmptyState
                  icon={<MessageSquare className="w-6 h-6 text-coral-500" />}
                  title="No Clarification Questions Yet"
                  description="Questions submitted by bidding organisations before the deadline will appear here for you to answer."
                />
              ) : (
                <div className="space-y-3">
                  {questions.map((q) => {
                    const qId = q._id || '';
                    const asker = typeof q.askedBy === 'object' ? q.askedBy.name : 'Organisation';
                    return (
                      <Card key={qId} variant="cream" className="p-4 border border-cream-300 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="text-[11px] font-bold text-coral-600 block">
                              Asked by {asker}
                            </span>
                            <p className="text-sm font-bold text-navy-950 mt-0.5">{q.question}</p>
                          </div>
                          <Badge variant={q.answer ? 'success' : 'warning'} size="sm">
                            {q.answer ? 'Answered' : 'Pending'}
                          </Badge>
                        </div>

                        {q.answer ? (
                          <div className="p-3 rounded-xl bg-cream-100 border border-cream-200 text-xs text-navy-800">
                            <span className="font-bold text-navy-950 block mb-0.5">Your Reply:</span>
                            {q.answer}
                          </div>
                        ) : (
                          <div className="flex flex-col sm:flex-row gap-2">
                            <Input
                              placeholder="Type your clarification response (visible to bidders)..."
                              value={replyDrafts[qId] || ''}
                              onChange={(e) =>
                                setReplyDrafts((prev) => ({ ...prev, [qId]: e.target.value }))
                              }
                            />
                            <Button
                              variant="primary"
                              size="sm"
                              isLoading={busyId === qId}
                              onClick={() => handleAnswerQuestion(qId)}
                              className="shrink-0"
                            >
                              Publish Answer
                            </Button>
                          </div>
                        )}
                      </Card>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* COUNTER-OFFER MODAL */}
      <Modal
        isOpen={Boolean(counterModalBid)}
        onClose={() => setCounterModalBid(null)}
        title="Send Counter-Offer"
        description="Propose a revised total contract figure and terms to this organisation."
      >
        <form onSubmit={handleSubmitCounter} className="space-y-4 pt-2">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-navy-800">
              Proposed Total Amount (₹)
            </label>
            <Input
              type="number"
              min={0}
              value={counterAmount}
              onChange={(e) => setCounterAmount(Number(e.target.value) || 0)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-navy-800">
              Negotiation Note
            </label>
            <textarea
              rows={3}
              required
              placeholder="Explain requested scope adjustments or target budget alignment..."
              value={counterNote}
              onChange={(e) => setCounterNote(e.target.value)}
              className="w-full text-xs p-3 bg-cream-50 border border-cream-300 rounded-xl text-navy-950 focus:outline-none focus:border-coral-500"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setCounterModalBid(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={Boolean(busyId)}>
              Send Counter-Offer
            </Button>
          </div>
        </form>
      </Modal>

      {/* AWARD CONFIRMATION MODAL */}
      <Modal
        isOpen={Boolean(awardModalBid)}
        onClose={() => setAwardModalBid(null)}
        title="Confirm Contract Award"
        description="Awarding marks covered requirement packages as assigned, notifies competing bidders, and automatically populates Budget & Execution Tasks."
      >
        <div className="space-y-4 pt-2">
          {awardModalBid && (
            <div className="p-4 rounded-2xl bg-cream-100 border border-cream-300 text-xs space-y-1.5">
              <div className="font-black text-sm text-navy-950">
                {typeof awardModalBid.vendorId === 'object'
                  ? awardModalBid.vendorId.companyName
                  : 'Selected Organisation'}
              </div>
              <div className="font-bold text-emerald-700 text-base">
                Award Amount: ₹{(awardModalBid.quotedTotal || 0).toLocaleString('en-IN')}
              </div>
              <p className="text-navy-600">
                Covers {awardModalBid.coveredLotsCount || awardModalBid.coveredRequirementIds.length} requirement package(s) across {awardModalBid.milestones?.length || 0} deliverable milestone(s).
              </p>
            </div>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setAwardModalBid(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              isLoading={Boolean(busyId)}
              onClick={handleConfirmAward}
            >
              Confirm &amp; Award Contract
            </Button>
          </div>
        </div>
      </Modal>

      {/* RATE ORGANISATION MODAL */}
      <Modal
        isOpen={reviewModalOpen}
        onClose={() => setReviewModalOpen(false)}
        title="Rate Awarded Organisation"
        description="Share verified execution feedback after contract completion."
      >
        <form onSubmit={handleSubmitReview} className="space-y-4 pt-2">
          {awardedBids.length > 1 && (
            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-navy-800">
                Select Organisation
              </label>
              <select
                value={reviewVendorId}
                onChange={(e) => setReviewVendorId(e.target.value)}
                className="w-full text-xs py-2.5 px-3 bg-cream-50 border border-cream-300 rounded-xl"
              >
                {awardedBids.map((ab) => {
                  const v = typeof ab.vendorId === 'object' ? ab.vendorId : null;
                  const vId = v ? v._id || v.id || '' : String(ab.vendorId);
                  return (
                    <option key={vId} value={vId}>
                      {v?.companyName || vId}
                    </option>
                  );
                })}
              </select>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-navy-800">
              Rating (1 to 5 Stars)
            </label>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setReviewRating(star)}
                  className={`p-2 rounded-xl border transition-all cursor-pointer ${
                    reviewRating >= star
                      ? 'bg-amber-50 border-amber-400 text-amber-600'
                      : 'bg-cream-50 border-cream-300 text-navy-400'
                  }`}
                >
                  <Star className={`w-4 h-4 ${reviewRating >= star ? 'fill-amber-500' : ''}`} />
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-navy-800">
              Delivery Review
            </label>
            <textarea
              rows={3}
              placeholder="How was communication, quality, and on-time execution?"
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              className="w-full text-xs p-3 bg-cream-50 border border-cream-300 rounded-xl text-navy-950 focus:outline-none focus:border-coral-500"
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setReviewModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={busyId === 'rate'}>
              Submit Rating
            </Button>
          </div>
        </form>
      </Modal>

      {/* Bidder Organisation Profile & Portfolio Quick-Preview */}
      <VendorProfilePreviewModal
        isOpen={Boolean(previewVendor)}
        vendorId={previewVendor?.id || null}
        initialVendor={previewVendor?.summary || null}
        onClose={() => setPreviewVendor(null)}
      />

      {/* Edit Tender Brief Modal */}
      <EditTenderModal
        isOpen={editModalOpen}
        tender={tender}
        hasActiveBids={hasActiveBids}
        onClose={() => setEditModalOpen(false)}
        onSaved={(updated) => setTender(updated)}
      />

      {/* Side-by-Side Quote Comparison Modal */}
      {tender && (
        <BidCompareModal
          isOpen={compareModalOpen}
          tender={tender}
          bids={selectedCompareBids}
          onClose={() => setCompareModalOpen(false)}
          onSelectAward={(bid) => setAwardModalBid(bid)}
          onInspectVendor={(vId, summary) => setPreviewVendor({ id: vId, summary })}
        />
      )}
    </div>
  );
};

export default ManageTenderBids;
