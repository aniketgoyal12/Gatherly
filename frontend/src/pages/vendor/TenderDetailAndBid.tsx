import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { apiClient } from '@/api/client';
import { useAuth } from '@/context/AuthContext';
import { useConfirm } from '@/context/ConfirmContext';
import { useToast } from '@/context/ToastContext';
import type {
  Event,
  PaymentMilestone,
  Tender,
  TenderBid,
  TenderQuestion,
  Venue,
} from '@/types';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import {
  ArrowLeft,
  Award,
  Briefcase,
  Building2,
  Calendar,
  Clock,
  Lock,
  MapPin,
  MessageSquare,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
  Users,
  AlertCircle,
  IndianRupee,
} from 'lucide-react';

const DEFAULT_MILESTONES = (total: number): PaymentMilestone[] => [
  {
    title: 'Booking Advance',
    percentage: 30,
    amount: Math.round(total * 0.3),
    dueTrigger: 'Upon Contract Award',
  },
  {
    title: 'Pre-Event Setup Ready',
    percentage: 40,
    amount: Math.round(total * 0.4),
    dueTrigger: '1 Day Before Event',
  },
  {
    title: 'Post-Event Handover',
    percentage: 30,
    amount: Math.round(total * 0.3),
    dueTrigger: 'After Event Completion',
  },
];

export const TenderDetailAndBid: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user, isAuthenticated, openAuthModal } = useAuth();
  const confirm = useConfirm();
  const toast = useToast();

  const [tender, setTender] = useState<Tender | null>(null);
  const [myBid, setMyBid] = useState<TenderBid | null>(null);
  const [vendorProfileComplete, setVendorProfileComplete] = useState<boolean>(false);
  const [questions, setQuestions] = useState<TenderQuestion[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Q&A Ask State
  const [questionText, setQuestionText] = useState('');
  const [askingQuestion, setAskingQuestion] = useState(false);

  // Bid Form State
  const [selectedReqIds, setSelectedReqIds] = useState<string[]>([]);
  const [quotePrices, setQuotePrices] = useState<Record<string, number>>({});
  const [quoteRemarks, setQuoteRemarks] = useState<Record<string, string>>({});
  const [quotedTotal, setQuotedTotal] = useState<number>(0);
  const [gstPercent, setGstPercent] = useState<number>(18);
  const [proposalPitch, setProposalPitch] = useState('');
  const [exclusions, setExclusions] = useState('');
  const [validUntil, setValidUntil] = useState('');
  const [proposedVenueName, setProposedVenueName] = useState('');
  const [proposedVenueAddress, setProposedVenueAddress] = useState('');
  const [proposedVenueCapacity, setProposedVenueCapacity] = useState<number>(300);
  const [venueCostIncluded, setVenueCostIncluded] = useState<boolean>(true);
  const [milestones, setMilestones] = useState<PaymentMilestone[]>(DEFAULT_MILESTONES(0));
  const [submittingBid, setSubmittingBid] = useState(false);
  const [respondingCounter, setRespondingCounter] = useState(false);

  const loadTenderData = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [tRes, qRes] = await Promise.all([
        apiClient.get(`/tenders/${id}`),
        apiClient.get(`/tenders/${id}/questions`),
      ]);

      const fetchedTender: Tender = tRes.data?.data?.tender;
      const existingBid: TenderBid | null = tRes.data?.data?.myBid || null;
      const profileDone = Boolean(tRes.data?.data?.vendorProfileComplete);

      setTender(fetchedTender);
      setMyBid(existingBid);
      setVendorProfileComplete(profileDone);
      setQuestions(qRes.data?.data?.questions || []);

      const evObj =
        typeof fetchedTender.eventId === 'object' ? (fetchedTender.eventId as Event) : null;

      if (existingBid) {
        const covered = (existingBid.coveredRequirementIds || []).map(String);
        setSelectedReqIds(covered);
        const priceMap: Record<string, number> = {};
        const remarkMap: Record<string, string> = {};
        for (const iq of existingBid.itemizedQuotes || []) {
          priceMap[String(iq.requirementId)] = iq.quotedPrice;
          remarkMap[String(iq.requirementId)] = iq.vendorRemarks || '';
        }
        setQuotePrices(priceMap);
        setQuoteRemarks(remarkMap);
        setQuotedTotal(existingBid.quotedTotal || 0);
        setGstPercent(existingBid.gstPercent ?? 18);
        setProposalPitch(existingBid.proposalPitch || '');
        setExclusions(existingBid.exclusions || '');
        setValidUntil(
          existingBid.validUntil ? new Date(existingBid.validUntil).toISOString().slice(0, 10) : ''
        );
        setProposedVenueName(existingBid.proposedVenue?.venueName || '');
        setProposedVenueAddress(existingBid.proposedVenue?.address || '');
        setProposedVenueCapacity(existingBid.proposedVenue?.capacity || evObj?.capacity || 300);
        setVenueCostIncluded(existingBid.proposedVenue?.venueCostIncluded ?? true);
        setMilestones(
          existingBid.milestones?.length
            ? existingBid.milestones
            : DEFAULT_MILESTONES(existingBid.quotedTotal || 0)
        );
      } else if (fetchedTender) {
        const openReqs = (fetchedTender.requirements || []).filter((r) => r.status === 'open');
        const initSelected =
          fetchedTender.biddingType === 'turnkey'
            ? openReqs.map((r) => String(r._id))
            : openReqs.slice(0, 1).map((r) => String(r._id));
        setSelectedReqIds(initSelected);

        const initPrices: Record<string, number> = {};
        let initTotal = 0;
        for (const r of openReqs) {
          const rId = String(r._id);
          const amt = Number(r.targetBudget) || 0;
          initPrices[rId] = amt;
          if (initSelected.includes(rId)) initTotal += amt;
        }
        setQuotePrices(initPrices);
        setQuotedTotal(initTotal);
        setMilestones(DEFAULT_MILESTONES(initTotal));
        const defaultValid = evObj?.startDate
          ? new Date(evObj.startDate)
          : new Date(Date.now() + 14 * 86400000);
        setValidUntil(defaultValid.toISOString().slice(0, 10));
        setProposedVenueCapacity(evObj?.capacity || 300);
      }
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      setError(e.response?.data?.message || 'Unable to load tender brief.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadTenderData();
  }, [loadTenderData]);

  const recalcQuoteAndMilestones = (
    nextIds: string[],
    nextPrices: Record<string, number>,
    customTotal?: number
  ) => {
    const sum =
      customTotal !== undefined
        ? customTotal
        : nextIds.reduce((acc, rId) => acc + (Number(nextPrices[rId]) || 0), 0);
    setQuotedTotal(sum);
    setMilestones((prev) =>
      prev.map((m) => ({
        ...m,
        amount: Math.round((sum * m.percentage) / 100),
      }))
    );
  };

  const toggleRequirement = (reqId: string) => {
    if (!tender || tender.biddingType === 'turnkey') return;
    const nextIds = selectedReqIds.includes(reqId)
      ? selectedReqIds.filter((x) => x !== reqId)
      : [...selectedReqIds, reqId];
    setSelectedReqIds(nextIds);
    recalcQuoteAndMilestones(nextIds, quotePrices);
  };

  const updateLotPrice = (reqId: string, val: number) => {
    const clean = Math.max(0, Number(val) || 0);
    const nextPrices = { ...quotePrices, [reqId]: clean };
    setQuotePrices(nextPrices);
    recalcQuoteAndMilestones(selectedReqIds, nextPrices);
  };

  const updateMilestonePct = (idx: number, pct: number) => {
    const cleanPct = Math.max(1, Math.min(100, Number(pct) || 1));
    setMilestones((prev) =>
      prev.map((m, i) =>
        i === idx
          ? { ...m, percentage: cleanPct, amount: Math.round((quotedTotal * cleanPct) / 100) }
          : m
      )
    );
  };

  const milestoneSum = milestones.reduce((acc, m) => acc + (Number(m.percentage) || 0), 0);

  const handleSubmitBid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tender) return;
    setError(null);

    if (selectedReqIds.length === 0) {
      setError('Select at least one open requirement package to quote.');
      return;
    }
    if (proposalPitch.trim().length < 10) {
      setError('Proposal pitch must be at least 10 characters.');
      return;
    }
    if (Math.abs(milestoneSum - 100) > 0.01) {
      setError(`Payment milestone percentages must total 100% (currently ${milestoneSum}%).`);
      return;
    }
    const evObj = typeof tender.eventId === 'object' ? (tender.eventId as Event) : null;
    if (evObj?.venueStatus === 'vendor_to_propose' && !proposedVenueName.trim()) {
      setError('This brief requires bidding organisations to propose a venue name.');
      return;
    }

    setSubmittingBid(true);
    try {
      const payload = {
        coveredRequirementIds: selectedReqIds,
        itemizedQuotes: selectedReqIds.map((rId) => ({
          requirementId: rId,
          quotedPrice: Number(quotePrices[rId]) || 0,
          vendorRemarks: quoteRemarks[rId]?.trim() || '',
        })),
        quotedTotal: Number(quotedTotal) || 0,
        gstPercent: Number(gstPercent) || 0,
        ...(evObj?.venueStatus === 'vendor_to_propose' || proposedVenueName.trim()
          ? {
              proposedVenue: {
                venueName: proposedVenueName.trim(),
                address: proposedVenueAddress.trim(),
                capacity: Number(proposedVenueCapacity) || 0,
                venueCostIncluded,
              },
            }
          : {}),
        proposalPitch: proposalPitch.trim(),
        exclusions: exclusions.trim(),
        milestones: milestones.map((m) => ({
          title: m.title.trim() || 'Milestone',
          percentage: Number(m.percentage),
          amount: Math.round((Number(quotedTotal) * Number(m.percentage)) / 100),
          dueTrigger: m.dueTrigger?.trim() || '',
        })),
        validUntil: new Date(validUntil).toISOString(),
      };

      const res = await apiClient.post(`/tenders/${tender._id || tender.id}/bids`, payload);
      setMyBid(res.data?.data?.bid || null);
      toast.success('Offer submitted cleanly to the event host!');
      await loadTenderData();
    } catch (err: unknown) {
      const eObj = err as { response?: { data?: { message?: string } } };
      setError(eObj.response?.data?.message || 'Failed to submit bid.');
    } finally {
      setSubmittingBid(false);
    }
  };

  const handleWithdrawBid = async () => {
    if (!myBid) return;
    const confirmed = await confirm({
      title: 'Withdraw Submitted Offer',
      message: 'Withdraw your submitted offer from this tender? You can re-submit before bidding closes.',
      confirmText: 'Withdraw Offer',
      variant: 'danger',
    });
    if (!confirmed) return;
    const bId = myBid._id || myBid.id || '';
    try {
      await apiClient.patch(`/bids/${bId}/withdraw`);
      toast.info('Offer withdrawn.');
      await loadTenderData();
    } catch (err: unknown) {
      const eObj = err as { response?: { data?: { message?: string } } };
      setError(eObj.response?.data?.message || 'Unable to withdraw bid.');
    }
  };

  const handleRespondCounter = async (action: 'accept' | 'decline') => {
    if (!myBid) return;
    const bId = myBid._id || myBid.id || '';
    setRespondingCounter(true);
    setError(null);
    try {
      await apiClient.patch(`/bids/${bId}/respond`, {
        action,
        note:
          action === 'accept'
            ? 'Accepted host counter-offer terms.'
            : 'Declined counter-offer; original quote stands.',
      });
      toast.success(
        action === 'accept'
          ? 'Counter-offer accepted! Your bid amount has been updated.'
          : 'Counter-offer declined; your original quote remains active.'
      );
      await loadTenderData();
    } catch (err: unknown) {
      const eObj = err as { response?: { data?: { message?: string } } };
      setError(eObj.response?.data?.message || 'Unable to respond to counter-offer.');
    } finally {
      setRespondingCounter(false);
    }
  };

  const handleAskQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tender || questionText.trim().length < 5) {
      setError('Clarification question must be at least 5 characters.');
      return;
    }
    setAskingQuestion(true);
    setError(null);
    try {
      await apiClient.post(`/tenders/${tender._id || tender.id}/questions`, {
        question: questionText.trim(),
        isPublic: true,
      });
      setQuestionText('');
      toast.success('Question sent to the event host!');
      await loadTenderData();
    } catch (err: unknown) {
      const eObj = err as { response?: { data?: { message?: string } } };
      setError(eObj.response?.data?.message || 'Failed to submit question.');
    } finally {
      setAskingQuestion(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-6">
        <div className="w-9 h-9 border-3 border-coral-500 border-t-transparent rounded-full animate-spin mb-3" />
        <p className="text-xs font-semibold text-navy-600">Loading tender brief...</p>
      </div>
    );
  }

  if (!tender) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 text-center space-y-4">
        <p className="text-sm font-bold text-rose-600">{error || 'Tender not found'}</p>
        <Button to="/tenders" variant="cream" size="sm">
          Back to Open Tenders
        </Button>
      </div>
    );
  }

  const ev = typeof tender.eventId === 'object' ? (tender.eventId as Event) : null;
  const venue = ev && typeof ev.venueId === 'object' ? (ev.venueId as Venue) : null;
  const hostObj = typeof tender.hostId === 'object' ? tender.hostId : null;
  const hostIdStr = hostObj ? hostObj._id || hostObj.id : String(tender.hostId);
  const currentUserId = user?._id || user?.id;
  const isOwnerHost = Boolean(currentUserId && hostIdStr === currentUserId);
  const isDeadlineOpen =
    ['open', 'partially_awarded'].includes(tender.status) &&
    new Date() <= new Date(tender.bidDeadline);

  const latestCounter = myBid?.negotiationHistory
    ? [...myBid.negotiationHistory]
        .reverse()
        .find((nh) => nh.actorRole === 'organizer' && nh.action === 'counter')
    : null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-8 space-y-6">
      <Link
        to="/tenders"
        className="inline-flex items-center gap-1.5 text-xs font-bold text-navy-600 hover:text-coral-500 transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to Open Tenders Board</span>
      </Link>

      {error && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: TENDER BRIEF, LOTS & Q&A */}
        <div className="lg:col-span-7 space-y-6">
          <Card variant="cream" className="p-6 border border-cream-300 space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="coral" size="sm">
                {tender.biddingType === 'lot_wise' ? 'Lot-Wise Multi-Vendor' : 'Full Turnkey'}
              </Badge>
              <Badge variant={isDeadlineOpen ? 'success' : 'default'} size="sm" dot={isDeadlineOpen}>
                {tender.status.replace('_', ' ')}
              </Badge>
              {tender.isSealedBid && (
                <Badge variant="navy" size="sm">
                  <Lock className="w-3 h-3 mr-1 inline" />
                  Sealed-Bid Tender
                </Badge>
              )}
            </div>

            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-navy-950 tracking-tight">
                {tender.title || ev?.title}
              </h1>
              <p className="text-xs text-navy-600 mt-1">
                Posted by <strong className="text-navy-900">{hostObj?.name || 'Verified Host'}</strong>
              </p>
            </div>

            {ev?.description && (
              <p className="text-xs sm:text-sm text-navy-700 bg-cream-100 p-4 rounded-xl border border-cream-200 whitespace-pre-line leading-relaxed">
                {ev.description}
              </p>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-cream-100 border border-cream-200">
                <span className="text-[10px] font-bold uppercase text-navy-500 block">City</span>
                <span className="font-bold text-navy-950 flex items-center gap-1 mt-0.5">
                  <MapPin className="w-3.5 h-3.5 text-coral-500" />
                  {tender.city}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-cream-100 border border-cream-200">
                <span className="text-[10px] font-bold uppercase text-navy-500 block">Event Date</span>
                <span className="font-bold text-navy-950 flex items-center gap-1 mt-0.5">
                  <Calendar className="w-3.5 h-3.5 text-navy-500" />
                  {ev?.startDate
                    ? new Date(ev.startDate).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                      })
                    : 'TBD'}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-cream-100 border border-cream-200">
                <span className="text-[10px] font-bold uppercase text-navy-500 block">Footfall</span>
                <span className="font-bold text-navy-950 flex items-center gap-1 mt-0.5">
                  <Users className="w-3.5 h-3.5 text-navy-500" />
                  {ev?.capacity || '-'} pax
                </span>
              </div>

              <div className="p-3 rounded-xl bg-cream-100 border border-cream-200">
                <span className="text-[10px] font-bold uppercase text-navy-500 block">
                  Bid Deadline
                </span>
                <span className="font-bold text-coral-600 flex items-center gap-1 mt-0.5">
                  <Clock className="w-3.5 h-3.5" />
                  {new Date(tender.bidDeadline).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                  })}
                </span>
              </div>
            </div>

            {/* Venue & Eligibility Info */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-cream-100 border border-cream-300 text-xs">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-coral-500 shrink-0" />
                <span>
                  {ev?.venueStatus === 'vendor_to_propose'
                    ? 'Host wants bidding organisations to propose a venue'
                    : venue
                      ? `Venue Fixed: ${venue.name} (${venue.city || tender.city})`
                      : 'Venue already arranged by host'}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {tender.eligibility?.gstRequired && (
                  <Badge variant="navy" size="sm">GST Required</Badge>
                )}
                {(tender.eligibility?.minYearsExperience || 0) > 0 && (
                  <Badge variant="default" size="sm">
                    Min {tender.eligibility?.minYearsExperience} yrs exp
                  </Badge>
                )}
              </div>
            </div>
          </Card>

          {/* Requirement Packages Breakdown */}
          <Card variant="cream" className="p-6 border border-cream-300 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-black uppercase tracking-wider text-navy-950">
                Requirement Packages ({tender.requirements.length})
              </h2>
              {!tender.budgetMasked && tender.budgetMax !== null && tender.budgetMax !== undefined && (
                <span className="text-xs font-extrabold text-emerald-700">
                  Overall Ceiling: ₹{tender.budgetMax.toLocaleString('en-IN')}
                </span>
              )}
            </div>

            <div className="space-y-3">
              {tender.requirements.map((reqItem, idx) => (
                <div
                  key={reqItem._id || idx}
                  className="p-4 rounded-2xl bg-cream-100 border border-cream-300 space-y-2 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-navy-950 text-cream-50 text-[10px] font-black flex items-center justify-center">
                        {idx + 1}
                      </span>
                      <h3 className="font-black text-sm text-navy-950">{reqItem.title}</h3>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Badge variant="coral" size="sm">{reqItem.serviceCategory}</Badge>
                      <Badge
                        variant={reqItem.status === 'assigned' ? 'success' : 'default'}
                        size="sm"
                      >
                        {reqItem.status === 'assigned' ? 'Awarded' : 'Open'}
                      </Badge>
                    </div>
                  </div>

                  <p className="text-navy-700 leading-relaxed">{reqItem.specifications}</p>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-navy-600">
                    <span>
                      Qty: <strong>{reqItem.quantity} {reqItem.unit}</strong>
                      {reqItem.isMandatory ? ' · Mandatory' : ' · Optional Lot'}
                    </span>
                    {!tender.budgetMasked && reqItem.targetBudget !== null && (
                      <span className="font-bold text-navy-900">
                        Lot Target: ₹{(reqItem.targetBudget || 0).toLocaleString('en-IN')}
                      </span>
                    )}
                  </div>

                  {reqItem.deliverablesRequired && reqItem.deliverablesRequired.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {reqItem.deliverablesRequired.map((d, dIdx) => (
                        <span
                          key={dIdx}
                          className="px-2 py-0.5 rounded-md bg-cream-50 border border-cream-200 text-[10px] font-semibold text-navy-700"
                        >
                          ✓ {d}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </Card>

          {/* Pre-Bid Clarification Q&A */}
          <Card variant="cream" className="p-6 border border-cream-300 space-y-4">
            <h2 className="text-sm font-black uppercase tracking-wider text-navy-950 flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-coral-500" />
              <span>Pre-Bid Clarifications ({questions.length})</span>
            </h2>

            {user?.role === 'vendor' && isDeadlineOpen && (
              <form onSubmit={handleAskQuestion} className="flex flex-col sm:flex-row gap-2">
                <Input
                  placeholder="Ask host a clarification question about stage specs, power, venue, or schedule..."
                  value={questionText}
                  onChange={(e) => setQuestionText(e.target.value)}
                />
                <Button
                  type="submit"
                  variant="navy"
                  size="sm"
                  isLoading={askingQuestion}
                  leftIcon={<Send className="w-3.5 h-3.5" />}
                  className="shrink-0"
                >
                  Ask Host
                </Button>
              </form>
            )}

            {questions.length === 0 ? (
              <p className="text-xs text-navy-500">No questions posted yet.</p>
            ) : (
              <div className="space-y-2.5">
                {questions.map((q) => (
                  <div
                    key={q._id}
                    className="p-3.5 rounded-xl bg-cream-100 border border-cream-200 space-y-1.5 text-xs"
                  >
                    <p className="font-bold text-navy-950">Q: {q.question}</p>
                    {q.answer ? (
                      <p className="text-navy-700 bg-cream-50 p-2.5 rounded-lg border border-cream-200">
                        <strong className="text-emerald-700">Host Reply:</strong> {q.answer}
                      </p>
                    ) : (
                      <span className="text-[11px] text-amber-700 font-semibold block">
                        Awaiting host answer
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* RIGHT COLUMN: OFFER SUBMISSION / COUNTER-OFFER / HOST REDIRECT */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-4">
          <Card variant="cream" className="p-6 border border-cream-300 space-y-5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-cream-200">
              <h2 className="text-base font-black text-navy-950 flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-coral-500" />
                <span>{myBid ? 'Your Submitted Offer' : 'Submit Organisation Offer'}</span>
              </h2>
              {myBid && (
                <Badge
                  variant={
                    myBid.status === 'awarded'
                      ? 'success'
                      : myBid.status === 'counter_offered'
                        ? 'warning'
                        : myBid.status === 'rejected'
                          ? 'danger'
                          : 'info'
                  }
                  size="sm"
                >
                  {myBid.status.replace('_', ' ')}
                </Badge>
              )}
            </div>

            {!isAuthenticated ? (
              <div className="space-y-3 text-center py-4">
                <p className="text-xs text-navy-600">
                  Sign in or register as an Event Organisation to submit a competitive quote.
                </p>
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  className="w-full rounded-2xl"
                  onClick={() => openAuthModal(`/tenders/${tender._id || tender.id}`)}
                >
                  Log In as Organisation to Bid
                </Button>
              </div>
            ) : isOwnerHost ? (
              <div className="space-y-3 text-center py-4">
                <p className="text-xs text-navy-600">
                  You are the Host of this event tender. Manage incoming bids and award the contract from your Host Matrix.
                </p>
                <Button
                  to={`/organizer/events/${ev?._id || ev?.id || tender._id}/tenders`}
                  variant="navy"
                  size="md"
                  className="w-full"
                >
                  Open Host Bid Comparison Matrix
                </Button>
              </div>
            ) : user?.role !== 'vendor' ? (
              <div className="p-4 rounded-xl bg-cream-100 border border-cream-300 text-xs text-navy-700 text-center space-y-2">
                <p>
                  Only registered <strong>Organisation (Vendor)</strong> accounts can submit offers on tenders.
                </p>
              </div>
            ) : !vendorProfileComplete ? (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-3">
                <div className="flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold block">Complete Organisation Profile First</span>
                    <span className="text-[11px]">
                      Hosts require your company name, service categories, and cities before accepting offers.
                    </span>
                  </div>
                </div>
                <Button to="/vendor/profile" variant="primary" size="sm" className="w-full">
                  Complete Organisation Onboarding
                </Button>
              </div>
            ) : myBid?.status === 'awarded' ? (
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-3 text-xs">
                <div className="flex items-center gap-2 font-black text-sm text-emerald-800">
                  <Award className="w-5 h-5" />
                  <span>Contract Awarded to Your Organisation!</span>
                </div>
                <p>
                  Final Contract Value: <strong>₹{(myBid.quotedTotal || 0).toLocaleString('en-IN')}</strong>
                </p>
                <Button to="/vendor/dashboard" variant="primary" size="sm" className="w-full">
                  Open Execution Tasks &amp; Contract
                </Button>
              </div>
            ) : !isDeadlineOpen ? (
              <div className="p-4 rounded-xl bg-cream-100 border border-cream-300 text-xs text-navy-700 text-center">
                Bidding for this tender is currently closed ({tender.status.replace('_', ' ')}).
              </div>
            ) : (
              <form onSubmit={handleSubmitBid} className="space-y-4">
                {/* Active Counter-Offer Box */}
                {myBid?.status === 'counter_offered' && latestCounter && (
                  <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 space-y-2.5 text-xs">
                    <span className="font-black text-amber-900 block">
                      Host Counter-Offer: ₹{(latestCounter.proposedAmount || 0).toLocaleString('en-IN')}
                    </span>
                    <p className="text-amber-800">{latestCounter.note}</p>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        isLoading={respondingCounter}
                        onClick={() => handleRespondCounter('accept')}
                        className="flex-1"
                      >
                        Accept Counter
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        isLoading={respondingCounter}
                        onClick={() => handleRespondCounter('decline')}
                        className="flex-1"
                      >
                        Decline
                      </Button>
                    </div>
                  </div>
                )}

                {/* Lot Selection + Itemized Pricing */}
                <div className="space-y-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-navy-800 block">
                    {tender.biddingType === 'turnkey'
                      ? 'Itemized Quotes (All Turnkey Lots)'
                      : 'Select Lots & Enter Quotes'}
                  </span>

                  <div className="space-y-2.5">
                    {tender.requirements
                      .filter((r) => r.status === 'open')
                      .map((r) => {
                        const rId = String(r._id);
                        const checked = selectedReqIds.includes(rId);
                        return (
                          <div
                            key={rId}
                            className={`p-3 rounded-xl border text-xs space-y-2 ${
                              checked
                                ? 'bg-cream-100 border-coral-400'
                                : 'bg-cream-50 border-cream-200 opacity-75'
                            }`}
                          >
                            <label className="flex items-center justify-between gap-2 cursor-pointer">
                              <div className="flex items-center gap-2 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  disabled={tender.biddingType === 'turnkey'}
                                  onChange={() => toggleRequirement(rId)}
                                  className="w-4 h-4 rounded text-coral-500"
                                />
                                <span className="font-bold text-navy-950 truncate">{r.title}</span>
                              </div>
                              <span className="text-[10px] font-semibold text-navy-500 shrink-0">
                                {r.serviceCategory}
                              </span>
                            </label>

                            {checked && (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                                <Input
                                  type="number"
                                  min={0}
                                  placeholder="Lot Quote ₹"
                                  value={quotePrices[rId] ?? 0}
                                  onChange={(e) => updateLotPrice(rId, Number(e.target.value))}
                                  leftIcon={<IndianRupee className="w-3 h-3 text-emerald-600" />}
                                />
                                <Input
                                  placeholder="Inclusion remark..."
                                  value={quoteRemarks[rId] || ''}
                                  onChange={(e) =>
                                    setQuoteRemarks((prev) => ({ ...prev, [rId]: e.target.value }))
                                  }
                                />
                              </div>
                            )}
                          </div>
                        );
                      })}
                  </div>
                </div>

                {/* Final Total Quote & GST */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold uppercase text-navy-800">
                      Final Total Quote (₹) <span className="text-coral-500">*</span>
                    </label>
                    <Input
                      type="number"
                      min={0}
                      value={quotedTotal}
                      onChange={(e) =>
                        recalcQuoteAndMilestones(
                          selectedReqIds,
                          quotePrices,
                          Math.max(0, Number(e.target.value) || 0)
                        )
                      }
                      leftIcon={<IndianRupee className="w-3.5 h-3.5 text-emerald-600" />}
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold uppercase text-navy-800">
                      GST (%)
                    </label>
                    <Input
                      type="number"
                      min={0}
                      max={28}
                      value={gstPercent}
                      onChange={(e) => setGstPercent(Number(e.target.value) || 0)}
                    />
                  </div>
                </div>

                {/* Conditional Proposed Venue */}
                {ev?.venueStatus === 'vendor_to_propose' && (
                  <div className="p-3.5 rounded-xl bg-cream-100 border border-cream-300 space-y-2.5">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-navy-800 block">
                      Proposed Venue Details <span className="text-coral-500">*</span>
                    </span>
                    <Input
                      placeholder="Venue Name (e.g. Noida Sector 62 Grand Hall)"
                      value={proposedVenueName}
                      onChange={(e) => setProposedVenueName(e.target.value)}
                      required
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <Input
                        placeholder="Venue Address"
                        value={proposedVenueAddress}
                        onChange={(e) => setProposedVenueAddress(e.target.value)}
                      />
                      <Input
                        type="number"
                        min={1}
                        placeholder="Capacity"
                        value={proposedVenueCapacity}
                        onChange={(e) => setProposedVenueCapacity(Number(e.target.value) || 0)}
                      />
                    </div>
                    <label className="flex items-center gap-2 text-xs text-navy-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={venueCostIncluded}
                        onChange={(e) => setVenueCostIncluded(e.target.checked)}
                        className="w-3.5 h-3.5 rounded text-coral-500"
                      />
                      <span>Venue rental cost is included inside quoted total</span>
                    </label>
                  </div>
                )}

                {/* Proposal Pitch & Exclusions */}
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold uppercase text-navy-800">
                    Proposal Pitch &amp; Execution Plan <span className="text-coral-500">*</span>
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Outline your crew plan, equipment quality, timelines, and why hosts should pick your organisation..."
                    value={proposalPitch}
                    onChange={(e) => setProposalPitch(e.target.value)}
                    className="w-full text-xs p-3 bg-cream-100 border border-cream-300 rounded-xl text-navy-950 focus:outline-none focus:border-coral-500"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold uppercase text-navy-800">
                      Explicit Exclusions
                    </label>
                    <Input
                      placeholder="e.g. Speaker flights excluded"
                      value={exclusions}
                      onChange={(e) => setExclusions(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold uppercase text-navy-800">
                      Offer Valid Until <span className="text-coral-500">*</span>
                    </label>
                    <Input
                      type="date"
                      value={validUntil}
                      onChange={(e) => setValidUntil(e.target.value)}
                      required
                    />
                  </div>
                </div>

                {/* Payment Milestones (Must Sum to 100%) */}
                <div className="space-y-2 p-3 rounded-xl bg-cream-100 border border-cream-300">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-extrabold uppercase tracking-wider text-navy-800">
                      Payment Milestones ({milestoneSum}%)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setMilestones((prev) => [
                          ...prev,
                          { title: 'Extra Milestone', percentage: 10, amount: Math.round(quotedTotal * 0.1), dueTrigger: '' },
                        ])
                      }
                      className="text-coral-600 font-bold inline-flex items-center gap-0.5 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" /> Add
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    {milestones.map((m, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-1.5 items-center text-xs">
                        <input
                          type="text"
                          value={m.title}
                          onChange={(e) =>
                            setMilestones((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x))
                            )
                          }
                          className="col-span-6 px-2 py-1.5 rounded-lg bg-cream-50 border border-cream-300 text-xs"
                        />
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={m.percentage}
                          onChange={(e) => updateMilestonePct(idx, Number(e.target.value))}
                          className="col-span-2 px-2 py-1.5 rounded-lg bg-cream-50 border border-cream-300 text-xs font-bold text-center"
                        />
                        <span className="col-span-3 text-[11px] font-bold text-navy-700 text-right">
                          ₹{Math.round((quotedTotal * m.percentage) / 100).toLocaleString('en-IN')}
                        </span>
                        <div className="col-span-1 flex justify-end">
                          {milestones.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setMilestones((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="text-rose-500 hover:text-rose-700 cursor-pointer"
                              aria-label="Remove milestone"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                  {Math.abs(milestoneSum - 100) > 0.01 && (
                    <p className="text-[11px] font-bold text-rose-600">
                      Percentages must equal 100% (currently {milestoneSum}%).
                    </p>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row gap-2 pt-1">
                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    isLoading={submittingBid}
                    className="flex-1 rounded-2xl"
                  >
                    {myBid ? 'Update Submitted Offer' : 'Submit Official Offer'}
                  </Button>
                  {myBid && myBid.status !== 'withdrawn' && (
                    <Button
                      type="button"
                      variant="outline"
                      size="md"
                      onClick={handleWithdrawBid}
                      className="text-rose-600 border-rose-200 hover:bg-rose-50 rounded-2xl"
                    >
                      Withdraw
                    </Button>
                  )}
                </div>
              </form>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};

export default TenderDetailAndBid;
