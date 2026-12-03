import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, useSearchParams, Link } from 'react-router-dom';
import { apiClient } from '@/api/client';
import { resolveBannerUrl } from '@/utils/media';
import { PosterPicker } from '@/components/organizer/PosterPicker';
import {
  RequirementBuilder,
  createEmptyRequirement,
} from '@/components/organizer/RequirementBuilder';
import type { BiddingType, TenderRequirement, Venue } from '@/types';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import {
  ArrowRight,
  ArrowLeft,
  Check,
  Building2,
  Calendar,
  Clock,
  MapPin,
  Users,
  DollarSign,
  AlertCircle,
  Plus,
  Send,
  FileEdit,
  Briefcase,
  IndianRupee,
  Lock,
} from 'lucide-react';

const CATEGORIES = [
  'Technology',
  'Music & Arts',
  'Business',
  'Workshops',
  'Academic',
  'Social',
  'Health & Wellness',
  'Sports',
];

export const CreateEvent: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  // Pre-fill state if routed from AI Event Planner or query ?mode=tender
  const prefill = (location.state as {
    title?: string;
    category?: string;
    capacity?: number;
    description?: string;
    budget?: number;
    executionMode?: 'self_managed' | 'tender';
  }) || {};

  const initialMode =
    prefill.executionMode || (searchParams.get('mode') === 'tender' ? 'tender' : 'self_managed');

  // Step Wizard State (1 to 4)
  const [currentStep, setCurrentStep] = useState<number>(1);

  // Execution Mode: Self-Managed Ticketing vs Invite Organisation Tenders
  const [executionMode, setExecutionMode] = useState<'self_managed' | 'tender'>(initialMode);
  const [publicTicketingAfterAward, setPublicTicketingAfterAward] = useState<boolean>(true);

  // Step 1: Basics
  const [title, setTitle] = useState(prefill.title || '');
  const [category, setCategory] = useState(prefill.category || 'Technology');
  const [description, setDescription] = useState(prefill.description || '');
  const [capacity, setCapacity] = useState<number>(prefill.capacity || 100);

  // Step 2: Schedule & Venue
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [city, setCity] = useState('');
  const [eventFormat, setEventFormat] = useState<'indoor' | 'outdoor' | 'hybrid'>('indoor');
  const [venueStatus, setVenueStatus] = useState<'host_has_venue' | 'vendor_to_propose'>(
    'host_has_venue'
  );
  const [venueId, setVenueId] = useState<string>('');
  const [venues, setVenues] = useState<Venue[]>([]);
  const [isLoadingVenues, setIsLoadingVenues] = useState(false);

  // Inline "Create Venue" Modal State
  const [isVenueModalOpen, setIsVenueModalOpen] = useState(false);
  const [newVenueName, setNewVenueName] = useState('');
  const [newVenueAddress, setNewVenueAddress] = useState('');
  const [newVenueCity, setNewVenueCity] = useState('');
  const [newVenueLat, setNewVenueLat] = useState('');
  const [newVenueLng, setNewVenueLng] = useState('');
  const [newVenueCapacity, setNewVenueCapacity] = useState<number>(200);
  const [newVenueFacilities, setNewVenueFacilities] = useState('WiFi, Projector, Sound System');
  const [isCreatingVenue, setIsCreatingVenue] = useState(false);
  const [venueModalError, setVenueModalError] = useState<string | null>(null);

  // Step 3: Pricing & Media (Self-Managed) OR Tender Scope & Requirements (Tender Mode)
  const [isPaid, setIsPaid] = useState<boolean>(false);
  const [ticketPrice, setTicketPrice] = useState<number>(0);
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [bannerPreview, setBannerPreview] = useState<string | null>(null);
  const [bannerUrlValue, setBannerUrlValue] = useState<string>('');
  const [bannerError, setBannerError] = useState<string | null>(null);

  const [biddingType, setBiddingType] = useState<BiddingType>('turnkey');
  const [budgetMin, setBudgetMin] = useState<number>(0);
  const [budgetMax, setBudgetMax] = useState<number>(prefill.budget || 250000);
  const [showBudgetToVendors, setShowBudgetToVendors] = useState<boolean>(true);
  const [isSealedBid, setIsSealedBid] = useState<boolean>(false);
  const [bidDeadline, setBidDeadline] = useState<string>('');
  const [minYearsExperience, setMinYearsExperience] = useState<number>(0);
  const [gstRequired, setGstRequired] = useState<boolean>(false);
  const [requirements, setRequirements] = useState<TenderRequirement[]>([createEmptyRequirement()]);

  // Submission State
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Fetch Venues on Mount
  useEffect(() => {
    const fetchVenues = async () => {
      setIsLoadingVenues(true);
      try {
        const res = await apiClient.get('/venues');
        const venueList: Venue[] = res.data?.data?.venues || [];
        setVenues(venueList);
        if (venueList.length > 0 && !venueId) {
          setVenueId(venueList[0]._id || venueList[0].id || '');
        }
      } catch (err) {
        console.error('Failed to load venues', err);
      } finally {
        setIsLoadingVenues(false);
      }
    };
    fetchVenues();
  }, []);

  // Set default start/end/bid dates if empty
  useEffect(() => {
    if (!startDate) {
      const now = new Date();
      now.setDate(now.getDate() + 7);
      now.setHours(10, 0, 0, 0);
      setStartDate(now.toISOString().slice(0, 16));

      now.setHours(18, 0, 0, 0);
      setEndDate(now.toISOString().slice(0, 16));
    }
    if (!bidDeadline) {
      const deadline = new Date();
      deadline.setDate(deadline.getDate() + 4);
      deadline.setHours(18, 0, 0, 0);
      setBidDeadline(deadline.toISOString().slice(0, 16));
    }
  }, [startDate, bidDeadline]);

  // Inline Venue Creation
  const handleCreateVenue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newVenueName.trim() || !newVenueAddress.trim()) {
      setVenueModalError('Venue name and physical address are required.');
      return;
    }

    setIsCreatingVenue(true);
    setVenueModalError(null);
    try {
      const facilitiesArray = newVenueFacilities
        .split(',')
        .map((f) => f.trim())
        .filter(Boolean);

      const res = await apiClient.post('/venues', {
        name: newVenueName.trim(),
        address: newVenueAddress.trim(),
        city: newVenueCity.trim() || undefined,
        lat: newVenueLat ? Number(newVenueLat) : undefined,
        lng: newVenueLng ? Number(newVenueLng) : undefined,
        capacity: Number(newVenueCapacity) || 100,
        facilities: facilitiesArray,
      });

      const created: Venue = res.data?.data?.venue;
      if (created) {
        setVenues((prev) => [...prev, created]);
        setVenueId(created._id || created.id || '');
        setIsVenueModalOpen(false);
        setNewVenueName('');
        setNewVenueAddress('');
        setNewVenueCity('');
        setNewVenueLat('');
        setNewVenueLng('');
      }
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      setVenueModalError(e.response?.data?.message || 'Failed to create venue');
    } finally {
      setIsCreatingVenue(false);
    }
  };

  // Validation before advancing steps
  const validateStep = (step: number): boolean => {
    setSubmitError(null);
    if (step === 1) {
      if (title.trim().length < 3) {
        setSubmitError('Event title must be at least 3 characters.');
        return false;
      }
      if (description.trim().length < 10) {
        setSubmitError('Event description must be at least 10 characters.');
        return false;
      }
      if (capacity <= 0) {
        setSubmitError('Capacity must be greater than zero.');
        return false;
      }
    } else if (step === 2) {
      if (!startDate || !endDate) {
        setSubmitError('Please specify valid start and end dates.');
        return false;
      }
      if (new Date(startDate) >= new Date(endDate)) {
        setSubmitError('End date/time must be strictly after the start date/time.');
        return false;
      }
      if (executionMode === 'tender') {
        const resolvedCity = city.trim() || selectedVenue?.city?.trim() || '';
        if (resolvedCity.length < 2) {
          setSubmitError('Specify a target city so relevant organisations can match your tender.');
          return false;
        }
      }
    } else if (step === 3) {
      if (executionMode === 'self_managed') {
        if (isPaid && ticketPrice <= 0) {
          setSubmitError('Please specify a positive ticket price for paid events.');
          return false;
        }
      } else {
        if (budgetMax <= 0) {
          setSubmitError('Specify a positive maximum budget ceiling for your tender.');
          return false;
        }
        if (budgetMax < budgetMin) {
          setSubmitError('Maximum budget must be greater than or equal to minimum budget.');
          return false;
        }
        if (!bidDeadline || new Date(bidDeadline) <= new Date()) {
          setSubmitError('Bid submission deadline must be in the future.');
          return false;
        }
        if (new Date(bidDeadline) > new Date(startDate)) {
          setSubmitError('Bid submission deadline must be on or before the event start date.');
          return false;
        }
        if (requirements.length === 0) {
          setSubmitError('Add at least one requirement package for vendors to bid on.');
          return false;
        }
        for (let i = 0; i < requirements.length; i++) {
          const item = requirements[i];
          if (item.title.trim().length < 3) {
            setSubmitError(`Requirement #${i + 1}: Title must be at least 3 characters.`);
            return false;
          }
          if (item.specifications.trim().length < 5) {
            setSubmitError(`Requirement #${i + 1}: Specifications must be at least 5 characters.`);
            return false;
          }
        }
      }
    }
    return true;
  };

  const handleNext = () => {
    if (validateStep(currentStep)) {
      setCurrentStep((prev) => Math.min(prev + 1, 4));
    }
  };

  const handleBack = () => {
    setSubmitError(null);
    setCurrentStep((prev) => Math.max(prev - 1, 1));
  };

  // Final Submission (Self-managed draft/submit OR Tender draft/publish)
  const handleSubmit = async (publishOrSubmit: boolean = false) => {
    if (!validateStep(1) || !validateStep(2) || !validateStep(3)) return;

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const effectiveVenueId =
        executionMode === 'tender' && venueStatus === 'vendor_to_propose'
          ? null
          : venueId || null;
      const effectiveCity = city.trim() || selectedVenue?.city?.trim() || '';

      // 1. Create Event (POST /events)
      const payload = {
        title: title.trim(),
        description: description.trim(),
        category,
        venueId: effectiveVenueId,
        startDate: new Date(startDate).toISOString(),
        endDate: new Date(endDate).toISOString(),
        capacity: Number(capacity),
        executionMode,
        publicTicketingAfterAward:
          executionMode === 'tender' ? publicTicketingAfterAward : true,
        city: effectiveCity,
        eventFormat,
        venueStatus: executionMode === 'tender' ? venueStatus : 'host_has_venue',
        ticketPrice: executionMode === 'self_managed' && isPaid ? Number(ticketPrice) : 0,
        ...(bannerUrlValue.trim() ? { bannerUrl: bannerUrlValue.trim() } : {}),
      };

      const res = await apiClient.post('/events', payload);
      const event = res.data?.data?.event;
      const eventId = event?._id || event?.id;

      if (!eventId) {
        throw new Error('Event created, but no ID was returned by server.');
      }

      // 2. Upload Poster / Banner File if provided (PATCH /events/:id/banner)
      if (bannerFile) {
        const formData = new FormData();
        formData.append('banner', bannerFile);
        await apiClient.patch(`/events/${eventId}/banner`, formData);
      }

      // 3A. Tender Mode -> Attach Structured Tender Brief (POST /tenders)
      if (executionMode === 'tender') {
        await apiClient.post('/tenders', {
          eventId,
          title: title.trim(),
          city: effectiveCity,
          biddingType,
          budgetMin: Number(budgetMin) || 0,
          budgetMax: Number(budgetMax),
          showBudgetToVendors,
          isSealedBid,
          bidDeadline: new Date(bidDeadline).toISOString(),
          eligibility: {
            minYearsExperience: Number(minYearsExperience) || 0,
            gstRequired,
          },
          requirements: requirements.map((r) => ({
            title: r.title.trim(),
            serviceCategory: r.serviceCategory,
            specifications: r.specifications.trim(),
            quantity: Number(r.quantity) || 1,
            unit: r.unit.trim() || 'package',
            targetBudget: Number(r.targetBudget) || 0,
            deliverablesRequired: r.deliverablesRequired || [],
            isMandatory: r.isMandatory,
          })),
          publishImmediately: publishOrSubmit,
        });

        navigate(`/organizer/events/${eventId}/tenders`);
        return;
      }

      // 3B. Self-Managed Mode -> Optional Submit for Super Admin Approval
      if (publishOrSubmit) {
        await apiClient.patch(`/events/${eventId}/submit`);
      }

      navigate('/organizer/dashboard');
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      setSubmitError(e.response?.data?.message || 'Failed to create event. Please check inputs.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedVenue = venues.find((v) => (v._id || v.id) === venueId);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Top Breadcrumb & Title */}
      <div className="space-y-2">
        <Link
          to="/organizer/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-navy-600 hover:text-coral-500 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Organizer Console</span>
        </Link>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-navy-950 tracking-tight">
              Create New Event
            </h1>
            <p className="text-xs sm:text-sm text-navy-600">
              Configure event details, booking capacity, venue logistics, and marketing imagery.
            </p>
          </div>
          <Link to="/tenders">
            <Button variant="cream" size="sm" leftIcon={<Briefcase className="w-3.5 h-3.5 text-coral-500" />}>
              Browse Open Tenders
            </Button>
          </Link>
        </div>
      </div>

      {/* 4-Step Progress Indicator */}
      <div className="grid grid-cols-4 gap-2 sm:gap-4">
        {[
          { num: 1, label: 'Mode & Basics' },
          { num: 2, label: 'Schedule & City' },
          { num: 3, label: executionMode === 'tender' ? 'Tender & Lots' : 'Pricing & Media' },
          { num: 4, label: 'Review & Launch' },
        ].map((step) => {
          const isDone = currentStep > step.num;
          const isCurrent = currentStep === step.num;
          return (
            <div
              key={step.num}
              onClick={() => {
                if (isDone) setCurrentStep(step.num);
              }}
              className={`p-3 rounded-2xl border transition-all ${
                isCurrent
                  ? 'bg-navy-950 text-cream-100 border-navy-800 shadow-sm'
                  : isDone
                  ? 'bg-cream-200/80 text-navy-900 border-cream-300 cursor-pointer hover:bg-cream-200'
                  : 'bg-cream-50 text-navy-400 border-cream-200'
              }`}
            >
              <div className="flex items-center gap-2">
                <div
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-black ${
                    isCurrent
                      ? 'bg-coral-500 text-white'
                      : isDone
                      ? 'bg-emerald-600 text-white'
                      : 'bg-cream-300 text-navy-600'
                  }`}
                >
                  {isDone ? <Check className="w-3.5 h-3.5" /> : step.num}
                </div>
                <span className="text-xs font-bold hidden sm:inline">{step.label}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Global Error Banner */}
      {submitError && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
          <span>{submitError}</span>
        </div>
      )}

      {/* STEP 1: BASICS */}
      {currentStep === 1 && (
        <Card variant="cream" className="p-6 sm:p-8 space-y-6 border border-cream-300">
          <CardHeader className="p-0 pb-2">
            <CardTitle>Step 1: Event Fundamentals</CardTitle>
            <CardDescription>
              Set the event title, category, attendee capacity, and overarching description.
            </CardDescription>
          </CardHeader>

          <CardContent className="p-0 space-y-5">
            {/* Execution Mode Selector */}
            <div className="space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-navy-800">
                How Will This Event Be Organised? <span className="text-coral-500">*</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setExecutionMode('self_managed')}
                  className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                    executionMode === 'self_managed'
                      ? 'bg-navy-950 text-white border-navy-950 shadow-sm'
                      : 'bg-cream-100 text-navy-900 border-cream-300 hover:border-coral-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-sm">Self-Managed Ticketing</span>
                    <Users className="w-4 h-4 text-coral-400" />
                  </div>
                  <p className="text-[11px] opacity-80 mt-1">
                    Manage logistics yourself, configure ticket fees, and open attendee sales.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setExecutionMode('tender')}
                  className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                    executionMode === 'tender'
                      ? 'bg-navy-950 text-white border-navy-950 shadow-sm'
                      : 'bg-cream-100 text-navy-900 border-cream-300 hover:border-coral-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-sm">Post Requirements &amp; Invite Tenders</span>
                    <Briefcase className="w-4 h-4 text-coral-400" />
                  </div>
                  <p className="text-[11px] opacity-80 mt-1">
                    List itemized requirements &amp; budget to receive offers from agencies and vendors.
                  </p>
                </button>
              </div>

              {executionMode === 'tender' && (
                <label className="p-3 rounded-xl bg-cream-100 border border-cream-300 flex items-center justify-between gap-3 cursor-pointer">
                  <div>
                    <span className="text-xs font-bold text-navy-950 block">
                      Allow Public Ticketing After Contract Award
                    </span>
                    <span className="text-[11px] text-navy-600 block">
                      Uncheck for private corporate/institutional events that should never list publicly.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={publicTicketingAfterAward}
                    onChange={(e) => setPublicTicketingAfterAward(e.target.checked)}
                    className="w-4 h-4 text-coral-500 rounded border-cream-300"
                  />
                </label>
              )}
            </div>

            {/* Event Title */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-navy-800">
                Event Title <span className="text-coral-500">*</span>
              </label>
              <Input
                placeholder="e.g. Gatherly Global Tech Summit 2026"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
              <p className="text-[11px] text-navy-500">Minimum 3 characters</p>
            </div>

            {/* Category Selector */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-navy-800">
                Category <span className="text-coral-500">*</span>
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all text-left ${
                      category === cat
                        ? 'bg-navy-950 text-white border-navy-950 shadow-xs'
                        : 'bg-cream-100 text-navy-800 border-cream-300 hover:bg-cream-200'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Capacity Input */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-navy-800">
                Max Capacity (Attendees) <span className="text-coral-500">*</span>
              </label>
              <Input
                type="number"
                min={1}
                placeholder="e.g. 150"
                value={capacity}
                onChange={(e) => setCapacity(Number(e.target.value))}
                leftIcon={<Users className="w-4 h-4 text-navy-400" />}
              />
              <p className="text-[11px] text-navy-500">
                Used to trigger atomic seat holds and automatic waitlist queueing when sold out.
              </p>
            </div>

            {/* Description Textarea */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-navy-800">
                Description <span className="text-coral-500">*</span>
              </label>
              <textarea
                rows={5}
                placeholder="Describe keynotes, agenda highlights, guest speakers, prerequisites, and what attendees will take away..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full text-xs sm:text-sm p-3.5 bg-cream-50 border border-cream-300 rounded-xl text-navy-950 placeholder-navy-400 focus:outline-none focus:border-coral-500 focus:ring-2 focus:ring-coral-500/20"
              />
              <div className="flex justify-between text-[11px] text-navy-500">
                <span>Minimum 10 characters</span>
                <span>{description.length} characters</span>
              </div>
            </div>

            {/* Event Poster Picker directly accessible in Step 1 */}
            <div className="pt-2 border-t border-cream-200">
              <PosterPicker
                bannerFile={bannerFile}
                bannerPreview={bannerPreview}
                bannerUrlValue={bannerUrlValue}
                error={bannerError}
                onSelectFile={(file, preview) => {
                  setBannerFile(file);
                  setBannerPreview(preview);
                }}
                onSelectUrl={(url) => setBannerUrlValue(url)}
                onErrorChange={setBannerError}
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 2: SCHEDULE & VENUE */}
      {currentStep === 2 && (
        <Card variant="cream" className="p-6 sm:p-8 space-y-6 border border-cream-300">
          <CardHeader className="p-0 pb-2">
            <CardTitle>Step 2: Dates & Venue Logistics</CardTitle>
            <CardDescription>
              Schedule start and end timestamps, choose an on-ground venue or configure a new facility.
            </CardDescription>
          </CardHeader>

          <CardContent className="p-0 space-y-5">
            {/* Start & End DateTime */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-navy-800">
                  Start Date & Time <span className="text-coral-500">*</span>
                </label>
                <Input
                  type="datetime-local"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  leftIcon={<Calendar className="w-4 h-4 text-navy-400" />}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-navy-800">
                  End Date & Time <span className="text-coral-500">*</span>
                </label>
                <Input
                  type="datetime-local"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  leftIcon={<Clock className="w-4 h-4 text-navy-400" />}
                />
              </div>
            </div>

            {/* City, Format & Venue Sourcing (Enhanced for Tender Matching) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-navy-800">
                  Target City {executionMode === 'tender' && <span className="text-coral-500">*</span>}
                </label>
                <Input
                  placeholder="e.g. Noida, New Delhi, Bengaluru"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  leftIcon={<MapPin className="w-4 h-4 text-navy-400" />}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-navy-800">
                  Event Format
                </label>
                <select
                  value={eventFormat}
                  onChange={(e) => setEventFormat(e.target.value as 'indoor' | 'outdoor' | 'hybrid')}
                  className="w-full text-xs sm:text-sm py-2.5 px-3.5 bg-cream-50 border border-cream-300 rounded-xl text-navy-950 focus:outline-none focus:border-coral-500"
                >
                  <option value="indoor">Indoor Venue</option>
                  <option value="outdoor">Outdoor Ground / Open Air</option>
                  <option value="hybrid">Hybrid (In-Person + Stream)</option>
                </select>
              </div>
            </div>

            {executionMode === 'tender' && (
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-navy-800">
                  Venue Sourcing Status
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setVenueStatus('host_has_venue')}
                    className={`p-3 rounded-xl border text-left text-xs transition-all cursor-pointer ${
                      venueStatus === 'host_has_venue'
                        ? 'bg-navy-950 text-white border-navy-950 font-bold'
                        : 'bg-cream-100 text-navy-800 border-cream-300'
                    }`}
                  >
                    I Already Have a Venue
                  </button>
                  <button
                    type="button"
                    onClick={() => setVenueStatus('vendor_to_propose')}
                    className={`p-3 rounded-xl border text-left text-xs transition-all cursor-pointer ${
                      venueStatus === 'vendor_to_propose'
                        ? 'bg-navy-950 text-white border-navy-950 font-bold'
                        : 'bg-cream-100 text-navy-800 border-cream-300'
                    }`}
                  >
                    Organisations Should Propose Venues
                  </button>
                </div>
              </div>
            )}

            {/* Venue Dropdown & Add Button */}
            {(executionMode === 'self_managed' || venueStatus === 'host_has_venue') && (
              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold uppercase tracking-wider text-navy-800">
                    Venue Location
                  </label>
                  <button
                    type="button"
                    onClick={() => setIsVenueModalOpen(true)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-coral-600 hover:text-coral-700"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Create New Venue</span>
                  </button>
                </div>

                {isLoadingVenues ? (
                  <div className="p-3 text-xs text-navy-600">Loading registered venues...</div>
                ) : (
                  <select
                    value={venueId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setVenueId(nextId);
                      const vMatch = venues.find((v) => (v._id || v.id) === nextId);
                      if (vMatch?.city && !city.trim()) {
                        setCity(vMatch.city);
                      }
                    }}
                    className="w-full text-xs sm:text-sm py-2.5 px-3.5 bg-cream-50 border border-cream-300 rounded-xl text-navy-950 focus:outline-none focus:border-coral-500"
                  >
                    <option value="">-- Virtual / Online Event (No Physical Venue) --</option>
                    {venues.map((venue) => {
                      const vid = venue._id || venue.id || '';
                      return (
                        <option key={vid} value={vid}>
                          {venue.name} · {venue.address} (Max: {venue.capacity} guests)
                        </option>
                      );
                    })}
                  </select>
                )}

                {selectedVenue && (
                  <div className="p-3.5 rounded-xl bg-cream-100 border border-cream-300 text-xs space-y-1">
                    <div className="font-bold text-navy-950 flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-coral-500" />
                      <span>{selectedVenue.name}</span>
                    </div>
                    <p className="text-navy-600 text-[11px]">{selectedVenue.address}</p>
                    {selectedVenue.facilities && selectedVenue.facilities.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {selectedVenue.facilities.map((fac, idx) => (
                          <span key={idx} className="px-2 py-0.5 rounded-md bg-cream-200 text-navy-800 text-[10px] font-semibold">
                            {fac}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* STEP 3: PRICING & MEDIA OR TENDER SCOPE */}
      {currentStep === 3 && (
        <Card variant="cream" className="p-6 sm:p-8 space-y-6 border border-cream-300">
          {executionMode === 'self_managed' ? (
            <>
              <CardHeader className="p-0 pb-2">
                <CardTitle>Step 3: Ticketing &amp; Marketing Banner</CardTitle>
                <CardDescription>
                  Configure registration fees (Free vs Paid with Razorpay) and upload a high-impact cover banner.
                </CardDescription>
              </CardHeader>

              <CardContent className="p-0 space-y-6">
                {/* Free vs Paid Toggle */}
                <div className="space-y-3">
                  <label className="block text-xs font-bold uppercase tracking-wider text-navy-800">
                    Ticket Pricing Model
                  </label>

                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setIsPaid(false);
                        setTicketPrice(0);
                      }}
                      className={`p-4 rounded-xl border text-left transition-all ${
                        !isPaid
                          ? 'bg-navy-950 text-white border-navy-950 shadow-xs'
                          : 'bg-cream-100 text-navy-900 border-cream-300 hover:bg-cream-200'
                      }`}
                    >
                      <div className="font-black text-sm">Free Admission</div>
                      <p className="text-[11px] opacity-80 mt-1">
                        Instant confirmation with cryptographically signed QR code ticket pass.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsPaid(true)}
                      className={`p-4 rounded-xl border text-left transition-all ${
                        isPaid
                          ? 'bg-navy-950 text-white border-navy-950 shadow-xs'
                          : 'bg-cream-100 text-navy-900 border-cream-300 hover:bg-cream-200'
                      }`}
                    >
                      <div className="font-black text-sm flex items-center justify-between">
                        <span>Paid Ticket</span>
                        <Badge variant="coral" size="sm">
                          Razorpay
                        </Badge>
                      </div>
                      <p className="text-[11px] opacity-80 mt-1">
                        Integrated test payments with HMAC SHA-256 signature verification.
                      </p>
                    </button>
                  </div>

                  {isPaid && (
                    <div className="pt-2 space-y-1.5 animate-fadeIn">
                      <label className="block text-xs font-bold uppercase tracking-wider text-navy-800">
                        Ticket Price (INR ₹) <span className="text-coral-500">*</span>
                      </label>
                      <Input
                        type="number"
                        min={1}
                        placeholder="e.g. 499"
                        value={ticketPrice}
                        onChange={(e) => setTicketPrice(Number(e.target.value))}
                        leftIcon={<DollarSign className="w-4 h-4 text-emerald-600" />}
                      />
                    </div>
                  )}
                </div>

                {/* Event Poster / Banner Picker (Synced with Step 1) */}
                <div className="pt-2 border-t border-cream-200">
                  <PosterPicker
                    bannerFile={bannerFile}
                    bannerPreview={bannerPreview}
                    bannerUrlValue={bannerUrlValue}
                    error={bannerError}
                    onSelectFile={(file, preview) => {
                      setBannerFile(file);
                      setBannerPreview(preview);
                    }}
                    onSelectUrl={(url) => setBannerUrlValue(url)}
                    onErrorChange={setBannerError}
                  />
                </div>
              </CardContent>
            </>
          ) : (
            <>
              <CardHeader className="p-0 pb-2">
                <CardTitle>Step 3: Tender Rules &amp; Requirement Packages</CardTitle>
                <CardDescription>
                  Define bidding mode, budget ceiling, deadline, and itemized requirement packages for organisations.
                </CardDescription>
              </CardHeader>

              <CardContent className="p-0 space-y-6">
                {/* Turnkey vs Lot-Wise */}
                <div className="space-y-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-navy-800">
                    Bidding Mode <span className="text-coral-500">*</span>
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setBiddingType('turnkey')}
                      className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                        biddingType === 'turnkey'
                          ? 'bg-navy-950 text-white border-navy-950 shadow-xs'
                          : 'bg-cream-100 text-navy-900 border-cream-300'
                      }`}
                    >
                      <div className="font-black text-sm">Full Turnkey Tender</div>
                      <p className="text-[11px] opacity-80 mt-0.5">
                        One agency bids on and executes all mandatory event packages end-to-end.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setBiddingType('lot_wise')}
                      className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                        biddingType === 'lot_wise'
                          ? 'bg-navy-950 text-white border-navy-950 shadow-xs'
                          : 'bg-cream-100 text-navy-900 border-cream-300'
                      }`}
                    >
                      <div className="font-black text-sm">Lot-Wise / Multi-Vendor</div>
                      <p className="text-[11px] opacity-80 mt-0.5">
                        Specialised organisations can bid on individual lots (Stage, Catering, Security).
                      </p>
                    </button>
                  </div>
                </div>

                {/* Budget Band & Bid Deadline */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold uppercase tracking-wider text-navy-800">
                      Min Budget (₹)
                    </label>
                    <Input
                      type="number"
                      min={0}
                      value={budgetMin}
                      onChange={(e) => setBudgetMin(Math.max(0, Number(e.target.value) || 0))}
                      leftIcon={<IndianRupee className="w-3.5 h-3.5 text-navy-500" />}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold uppercase tracking-wider text-navy-800">
                      Max Budget Ceiling (₹) <span className="text-coral-500">*</span>
                    </label>
                    <Input
                      type="number"
                      min={1}
                      value={budgetMax}
                      onChange={(e) => setBudgetMax(Math.max(0, Number(e.target.value) || 0))}
                      leftIcon={<IndianRupee className="w-3.5 h-3.5 text-emerald-600" />}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold uppercase tracking-wider text-navy-800">
                      Bid Deadline <span className="text-coral-500">*</span>
                    </label>
                    <Input
                      type="datetime-local"
                      value={bidDeadline}
                      onChange={(e) => setBidDeadline(e.target.value)}
                      leftIcon={<Clock className="w-4 h-4 text-navy-400" />}
                    />
                  </div>
                </div>

                {/* Visibility, Sealed Bid & Eligibility */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-2xl bg-cream-100 border border-cream-300">
                  <label className="flex items-start gap-2 text-xs font-semibold text-navy-900 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showBudgetToVendors}
                      onChange={(e) => setShowBudgetToVendors(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded text-coral-500"
                    />
                    <span>
                      Show budget band
                      <span className="block text-[10px] font-normal text-navy-500">
                        Helps agencies calibrate quotes accurately
                      </span>
                    </span>
                  </label>

                  <label className="flex items-start gap-2 text-xs font-semibold text-navy-900 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isSealedBid}
                      onChange={(e) => setIsSealedBid(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded text-coral-500"
                    />
                    <span>
                      <span className="inline-flex items-center gap-1">
                        <Lock className="w-3 h-3 text-amber-600" />
                        Sealed-Bid Mode
                      </span>
                      <span className="block text-[10px] font-normal text-navy-500">
                        Masks prices until deadline or close
                      </span>
                    </span>
                  </label>

                  <div className="space-y-1.5">
                    <label className="flex items-center gap-2 text-xs font-semibold text-navy-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={gstRequired}
                        onChange={(e) => setGstRequired(e.target.checked)}
                        className="w-4 h-4 rounded text-coral-500"
                      />
                      <span>Require GST Registration</span>
                    </label>
                    <div className="flex items-center gap-2 text-[11px] text-navy-700">
                      <span>Min Experience (yrs):</span>
                      <input
                        type="number"
                        min={0}
                        max={30}
                        value={minYearsExperience}
                        onChange={(e) => setMinYearsExperience(Math.max(0, Number(e.target.value) || 0))}
                        className="w-16 px-2 py-1 rounded-lg bg-cream-50 border border-cream-300 text-xs font-bold"
                      />
                    </div>
                  </div>
                </div>

                {/* Dynamic Requirement Packages Builder */}
                <RequirementBuilder requirements={requirements} onChange={setRequirements} />
              </CardContent>
            </>
          )}
        </Card>
      )}

      {/* STEP 4: REVIEW & PUBLISH */}
      {currentStep === 4 && (
        <div className="space-y-6">
          <Card variant="cream" className="overflow-hidden border border-cream-300 shadow-md">
            {/* Banner preview or gradient */}
            {(bannerPreview || resolveBannerUrl(bannerUrlValue)) ? (
              <div className="w-full h-52 sm:h-64 relative overflow-hidden bg-navy-950">
                <img
                  src={bannerPreview || resolveBannerUrl(bannerUrlValue)}
                  alt={title}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-navy-950 via-navy-950/40 to-transparent" />
                <div className="absolute bottom-4 left-6 right-6 text-white">
                  <Badge variant="coral" size="sm" className="mb-2">
                    {category}
                  </Badge>
                  <h2 className="text-xl sm:text-2xl font-black">{title}</h2>
                </div>
              </div>
            ) : (
              <div className="w-full h-40 bg-gradient-to-r from-navy-950 via-navy-900 to-coral-600 p-6 flex flex-col justify-end text-white">
                <Badge variant="coral" size="sm" className="mb-2 w-max">
                  {category}
                </Badge>
                <h2 className="text-xl sm:text-2xl font-black">{title}</h2>
              </div>
            )}

            <CardContent className="p-6 space-y-6">
              {/* Event Metadata Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-xl bg-cream-100 border border-cream-300 text-xs">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-navy-500">
                    Schedule
                  </span>
                  <p className="font-semibold text-navy-950 mt-0.5">
                    {new Date(startDate).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </p>
                  <p className="text-[11px] text-navy-600">
                    {new Date(startDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>

                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-navy-500">
                    Venue / City
                  </span>
                  <p className="font-semibold text-navy-950 mt-0.5 truncate">
                    {executionMode === 'tender' && venueStatus === 'vendor_to_propose'
                      ? 'Organisations to Propose'
                      : selectedVenue?.name || 'Online / Virtual'}
                  </p>
                  <p className="text-[11px] text-navy-600 truncate">
                    {city.trim() || selectedVenue?.city || selectedVenue?.address || 'TBD'}
                  </p>
                </div>

                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-navy-500">
                    Capacity
                  </span>
                  <p className="font-semibold text-navy-950 mt-0.5">{capacity} Attendees</p>
                  <p className="text-[11px] text-navy-600">
                    {executionMode === 'tender' ? `${eventFormat} event` : 'Atomic hold active'}
                  </p>
                </div>

                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-navy-500">
                    {executionMode === 'tender' ? 'Tender Budget' : 'Ticket Price'}
                  </span>
                  <p className="font-bold text-navy-950 mt-0.5">
                    {executionMode === 'tender'
                      ? `Up to ₹${budgetMax.toLocaleString('en-IN')}`
                      : isPaid
                        ? `₹${ticketPrice.toLocaleString('en-IN')}`
                        : 'FREE'}
                  </p>
                  <p className="text-[11px] text-navy-600">
                    {executionMode === 'tender'
                      ? `${biddingType === 'lot_wise' ? 'Lot-wise' : 'Turnkey'} · ${requirements.length} lot(s)`
                      : isPaid
                        ? 'Razorpay test checkout'
                        : 'Instant QR ticket'}
                  </p>
                </div>
              </div>

              {executionMode === 'tender' && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-navy-800">
                    Requirement Packages ({requirements.length})
                  </h4>
                  <div className="space-y-2">
                    {requirements.map((reqItem, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-xl bg-cream-50 border border-cream-200 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-bold text-navy-950 block truncate">
                            {idx + 1}. {reqItem.title}
                          </span>
                          <span className="text-[11px] text-navy-600">
                            {reqItem.serviceCategory} · {reqItem.quantity} {reqItem.unit}
                          </span>
                        </div>
                        <Badge variant="navy" size="sm">
                          ₹{(reqItem.targetBudget || 0).toLocaleString('en-IN')}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Description */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-navy-800">
                  Event Overview
                </h4>
                <p className="text-xs sm:text-sm text-navy-700 leading-relaxed whitespace-pre-line bg-cream-50 p-4 rounded-xl border border-cream-200">
                  {description}
                </p>
              </div>

              {/* Action Buttons */}
              <div className="p-4 rounded-xl bg-navy-950 text-cream-100 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="text-xs">
                  <span className="font-bold block text-white">
                    {executionMode === 'tender' ? 'Ready to invite organisation offers?' : 'Ready to publish?'}
                  </span>
                  <span className="text-cream-400 text-[11px]">
                    {executionMode === 'tender'
                      ? 'Save as draft or publish directly to the Open Tenders Marketplace.'
                      : 'Save as draft to tweak later, or submit immediately for Super Admin approval.'}
                  </span>
                </div>

                <div className="flex items-center gap-2.5 w-full sm:w-auto">
                  <Button
                    variant="cream"
                    size="sm"
                    disabled={isSubmitting}
                    onClick={() => handleSubmit(false)}
                    leftIcon={<FileEdit className="w-3.5 h-3.5" />}
                    className="flex-1 sm:flex-none"
                  >
                    Save as Draft
                  </Button>

                  <Button
                    variant="primary"
                    size="sm"
                    disabled={isSubmitting}
                    isLoading={isSubmitting}
                    onClick={() => handleSubmit(true)}
                    leftIcon={<Send className="w-3.5 h-3.5" />}
                    className="flex-1 sm:flex-none"
                  >
                    {executionMode === 'tender' ? 'Publish Open Tender' : 'Save & Submit for Approval'}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Navigation Buttons (Back & Next) */}
      <div className="flex items-center justify-between pt-2">
        {currentStep > 1 ? (
          <Button
            variant="outline"
            size="sm"
            onClick={handleBack}
            leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}
          >
            Previous Step
          </Button>
        ) : (
          <div />
        )}

        {currentStep < 4 && (
          <Button
            variant="primary"
            size="sm"
            onClick={handleNext}
            rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
          >
            Continue to Step {currentStep + 1}
          </Button>
        )}
      </div>

      {/* Inline Create Venue Modal */}
      <Modal
        isOpen={isVenueModalOpen}
        onClose={() => setIsVenueModalOpen(false)}
        title="Add New Venue Facility"
        description="Register a new physical venue and its seating capacity into the platform."
      >
        <form onSubmit={handleCreateVenue} className="space-y-4 pt-2">
          {venueModalError && (
            <p className="text-xs text-rose-600 font-semibold">{venueModalError}</p>
          )}

          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-navy-800">
              Venue Name <span className="text-coral-500">*</span>
            </label>
            <Input
              placeholder="e.g. Innovation Auditorium, Hall B"
              value={newVenueName}
              onChange={(e) => setNewVenueName(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-navy-800">
              Physical Address <span className="text-coral-500">*</span>
            </label>
            <Input
              placeholder="e.g. 104 Tech Boulevard, Koramangala, Bengaluru"
              value={newVenueAddress}
              onChange={(e) => setNewVenueAddress(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-navy-800">
                City
              </label>
              <Input
                placeholder="e.g. New Delhi"
                value={newVenueCity}
                onChange={(e) => setNewVenueCity(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-navy-800">
                Latitude (Opt.)
              </label>
              <Input
                type="number"
                step="any"
                placeholder="28.6139"
                value={newVenueLat}
                onChange={(e) => setNewVenueLat(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-navy-800">
                Longitude (Opt.)
              </label>
              <Input
                type="number"
                step="any"
                placeholder="77.2090"
                value={newVenueLng}
                onChange={(e) => setNewVenueLng(e.target.value)}
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                if (!navigator.geolocation) return;
                navigator.geolocation.getCurrentPosition((pos) => {
                  setNewVenueLat(pos.coords.latitude.toFixed(6));
                  setNewVenueLng(pos.coords.longitude.toFixed(6));
                });
              }}
              className="text-xs font-bold text-coral-600 hover:text-coral-700 inline-flex items-center gap-1 cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>Auto-fill GPS from Current Location</span>
            </button>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-navy-800">
              Max Seating Capacity
            </label>
            <Input
              type="number"
              min={1}
              value={newVenueCapacity}
              onChange={(e) => setNewVenueCapacity(Number(e.target.value))}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-navy-800">
              Facilities (Comma Separated)
            </label>
            <Input
              placeholder="High-speed WiFi, Projector, Sound System, Parking"
              value={newVenueFacilities}
              onChange={(e) => setNewVenueFacilities(e.target.value)}
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsVenueModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={isCreatingVenue}
              isLoading={isCreatingVenue}
            >
              Save Venue
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default CreateEvent;
