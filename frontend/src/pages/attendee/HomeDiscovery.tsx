import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { apiClient } from '@/api/client';
import { getPosterForEvent } from '@/utils/media';
import { useLocationFilter, POPULAR_CITIES } from '@/context/LocationContext';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import type { Event, ApiResponse } from '@/types';
import {
  Compass,
  Sparkles,
  Calendar,
  MapPin,
  ArrowRight,
  Users,
  Navigation,
  Cpu,
  Music,
  Wrench,
  Briefcase,
  GraduationCap,
  PartyPopper,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Zap,
} from 'lucide-react';

interface CategoryMeta {
  key: string;
  label: string;
  tagline: string;
  image: string;
  gradient: string;
  icon: React.ReactNode;
}

const CATEGORY_CARDS: CategoryMeta[] = [
  {
    key: 'Technology',
    label: 'Tech & AI',
    tagline: 'Hackathons & Summits',
    image: '/vibes/tech-ai.webp',
    gradient: 'from-[#141F36] via-[#1E2D4C] to-[#2C3F66]',
    icon: <Cpu className="w-4 h-4 text-coral-400" />,
  },
  {
    key: 'Music & Arts',
    label: 'Music & Arts',
    tagline: 'Live Gigs & Culture',
    image: '/vibes/music-arts.webp',
    gradient: 'from-[#4A1942] via-[#7A2048] to-[#E5503F]',
    icon: <Music className="w-4 h-4 text-amber-300" />,
  },
  {
    key: 'Workshops',
    label: 'Workshops',
    tagline: 'Hands-on Bootcamps',
    image: '/vibes/workshops.webp',
    gradient: 'from-[#0F3D3E] via-[#155E63] to-[#1D7874]',
    icon: <Wrench className="w-4 h-4 text-emerald-300" />,
  },
  {
    key: 'Business',
    label: 'Business',
    tagline: 'Founders & Mixers',
    image: '/vibes/business.webp',
    gradient: 'from-[#1E293B] via-[#334155] to-[#0F172A]',
    icon: <Briefcase className="w-4 h-4 text-sky-300" />,
  },
  {
    key: 'Academic',
    label: 'Academic',
    tagline: 'Conferences & Labs',
    image: '/vibes/academic.webp',
    gradient: 'from-[#312E81] via-[#3730A3] to-[#4F46E5]',
    icon: <GraduationCap className="w-4 h-4 text-indigo-200" />,
  },
  {
    key: 'Social',
    label: 'Social',
    tagline: 'Meetups & Communities',
    image: '/vibes/social.webp',
    gradient: 'from-[#7C2D12] via-[#C63727] to-[#FF6B5B]',
    icon: <PartyPopper className="w-4 h-4 text-amber-200" />,
  },
];

const formatDateChip = (dateStr?: string) => {
  if (!dateStr) return { month: 'TBA', day: '--', full: 'Date TBA' };
  const date = new Date(dateStr);
  return {
    month: date.toLocaleDateString('en-US', { month: 'short' }).toUpperCase(),
    day: String(date.getDate()).padStart(2, '0'),
    full: date.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }),
  };
};

export const HomeDiscovery: React.FC = () => {
  const {
    mode,
    city,
    coords,
    radiusKm,
    selectedCategory,
    locating,
    locationError,
    setSelectedCategory,
    setRadiusKm,
    selectCity,
    detectCurrentLocation,
    clearLocation,
  } = useLocationFilter();

  const [events, setEvents] = useState<Event[]>([]);
  const [spotlightEvents, setSpotlightEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeSlide, setActiveSlide] = useState(0);
  const [belowFoldReady, setBelowFoldReady] = useState(false);
  const hasSpotlightRef = useRef(false);
  const belowFoldRef = useRef<HTMLDivElement>(null);

  // Defer below-the-fold images (Vibe tiles & Spotlight posters) so initial LCP & JS never contend for bandwidth
  useEffect(() => {
    if (belowFoldReady) return;
    const el = belowFoldRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      const id = setTimeout(() => setBelowFoldReady(true), 400);
      return () => clearTimeout(id);
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setBelowFoldReady(true);
          observer.disconnect();
        }
      },
      { rootMargin: '250px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [belowFoldReady]);

  // Single unified /events fetch on initial load (deduplicates spotlight vs main feed)
  useEffect(() => {
    let active = true;

    const fetchEvents = async () => {
      setLoading(true);
      try {
        const isUnfiltered = selectedCategory === 'All' && mode === 'all';
        const params: Record<string, string | number> = { limit: 12, status: 'published' };
        if (selectedCategory !== 'All') {
          params.category = selectedCategory;
        }
        if (mode === 'gps' && coords) {
          params.lat = coords.lat;
          params.lng = coords.lng;
          if (radiusKm > 0) params.radiusKm = radiusKm;
        } else if (mode === 'city' && city !== 'All Cities') {
          params.city = city;
        }

        const res = await apiClient.get<ApiResponse<{ events: Event[] }>>('/events', { params });
        if (!active) return;
        const list = res.data?.data?.events || [];
        setEvents(list);

        if (isUnfiltered) {
          setSpotlightEvents(list);
          hasSpotlightRef.current = list.length > 0;
        } else if (!hasSpotlightRef.current) {
          const fallbackRes = await apiClient.get<ApiResponse<{ events: Event[] }>>('/events', {
            params: { limit: 8, status: 'published' },
          });
          if (active) {
            const fallbackList = fallbackRes.data?.data?.events || list;
            setSpotlightEvents(fallbackList);
            hasSpotlightRef.current = fallbackList.length > 0;
          }
        }
      } catch (err) {
        console.error('Failed to fetch published events:', err);
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchEvents();
    return () => {
      active = false;
    };
  }, [selectedCategory, mode, city, coords, radiusKm]);

  const spotlightPool = events.length > 0 ? events : spotlightEvents;
  const safeSlideIndex = spotlightPool.length > 0 ? activeSlide % spotlightPool.length : 0;
  const featuredEvent = spotlightPool[safeSlideIndex] || null;
  const sideQueueEvents =
    spotlightPool.length > 1
      ? spotlightPool
          .map((ev, idx) => ({ ev, idx }))
          .filter(({ idx }) => idx !== safeSlideIndex)
          .slice(0, 3)
      : [];

  const buildSearchUrl = (extraCategory?: string) => {
    const params = new URLSearchParams();
    const cat = extraCategory || selectedCategory;
    if (cat && cat !== 'All') params.set('category', cat);
    if (mode === 'gps' && coords) {
      params.set('nearMe', 'true');
      params.set('lat', String(coords.lat));
      params.set('lng', String(coords.lng));
      params.set('radiusKm', String(radiusKm));
    } else if (mode === 'city' && city !== 'All Cities') {
      params.set('city', city);
    }
    const qs = params.toString();
    return qs ? `/search?${qs}` : '/search';
  };

  const sectionHeading =
    mode === 'gps'
      ? selectedCategory === 'All'
        ? 'Events near your location'
        : `${selectedCategory} near you`
      : mode === 'city' && city !== 'All Cities'
      ? selectedCategory === 'All'
        ? `Curated events in ${city}`
        : `${selectedCategory} in ${city}`
      : selectedCategory === 'All'
      ? 'Curated experiences for you'
      : `${selectedCategory} experiences`;

  const posterBandEvents = (spotlightEvents.length > 0 ? spotlightEvents : events).slice(0, 4);

  return (
    <div className="space-y-12">
      {/* ========================================================= */}
      {/* 1. SPOTLIGHT SHOWCASE CAROUSEL (BookMyShow Banner + Queue) */}
      {/* ========================================================= */}
      <section className="w-full px-4 sm:px-6 lg:px-10 pt-6">
        {featuredEvent ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* Primary Spotlight Card */}
            {(() => {
              const eid = (featuredEvent._id || featuredEvent.id) as string;
              const venue =
                typeof featuredEvent.venueId === 'object' && featuredEvent.venueId !== null
                  ? featuredEvent.venueId
                  : null;
              const dateMeta = formatDateChip(featuredEvent.startDate);
              const isFree = !featuredEvent.ticketPrice || featuredEvent.ticketPrice === 0;

              return (
                <div className="lg:col-span-8 relative rounded-3xl overflow-hidden bg-chrome text-white h-[360px] sm:h-[380px] flex flex-col justify-between p-6 sm:p-8 shadow-xl border border-chrome-border group">
                  {/* Backdrop Artwork (LCP Priority Image) */}
                  <img
                    src={getPosterForEvent(featuredEvent.bannerUrl, featuredEvent.category, featuredEvent.title)}
                    alt={featuredEvent.title}
                    width={900}
                    height={506}
                    loading="eager"
                    fetchPriority="high"
                    decoding="async"
                    className="absolute inset-0 w-full h-full object-cover opacity-55 group-hover:scale-103 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-[#080D1A] via-[#080D1A]/85 to-[#080D1A]/35" />

                  {/* Top Badges Row */}
                  <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-coral-500 text-white text-[11px] font-extrabold uppercase tracking-wider shadow-sm">
                        <Sparkles className="w-3 h-3" />
                        Spotlight
                      </span>
                      <Badge variant="navy" size="sm" className="bg-white/15 text-white border-white/20">
                        {featuredEvent.category}
                      </Badge>
                      {featuredEvent.distanceKm !== null && featuredEvent.distanceKm !== undefined && (
                        <Badge variant="success" size="sm">
                          {featuredEvent.distanceKm} km away
                        </Badge>
                      )}
                    </div>

                    {/* Slide Arrows */}
                    {spotlightPool.length > 1 && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setActiveSlide((prev) => (prev - 1 + spotlightPool.length) % spotlightPool.length)
                          }
                          aria-label="Previous spotlight event"
                          className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white transition-colors cursor-pointer"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveSlide((prev) => (prev + 1) % spotlightPool.length)}
                          aria-label="Next spotlight event"
                          className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white transition-colors cursor-pointer"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Main Spotlight Details */}
                  <div className="relative z-10 space-y-4 mt-8">
                    <div className="space-y-2 max-w-xl">
                      <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white leading-tight">
                        {featuredEvent.title}
                      </h1>
                      <p className="text-xs sm:text-sm text-chrome-muted line-clamp-2">
                        {featuredEvent.description}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-chrome-subtle-fg">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                        <Calendar className="w-3.5 h-3.5 text-coral-400" />
                        {dateMeta.full}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-coral-400" />
                        {venue?.name || 'Gatherly Venue'}
                        {venue?.city ? `, ${venue.city}` : ''}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                      <div className="flex items-center gap-2.5">
                        <Button
                          to={`/checkout/${eid}`}
                          variant="primary"
                          size="md"
                          rightIcon={<ArrowRight className="w-4 h-4" />}
                          className="rounded-full"
                        >
                          {isFree ? 'Claim Free Pass' : `Book Pass · ₹${featuredEvent.ticketPrice}`}
                        </Button>
                        <Button
                          to={`/events/${eid}`}
                          variant="outline"
                          size="md"
                          className="rounded-full border-white/25 text-white hover:bg-white/10"
                        >
                          Details
                        </Button>
                      </div>

                      {spotlightPool.length > 1 && (
                        <div className="flex items-center gap-0.5">
                          {spotlightPool.slice(0, 5).map((_, idx) => (
                            <button
                              key={idx}
                              type="button"
                              aria-label={`Show slide ${idx + 1}`}
                              onClick={() => setActiveSlide(idx)}
                              className="p-1.5 cursor-pointer flex items-center"
                            >
                              <span
                                className={`h-1.5 rounded-full transition-all block ${
                                  idx === safeSlideIndex ? 'w-6 bg-coral-500' : 'w-2 bg-white/35 hover:bg-white/60'
                                }`}
                              />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Right Interactive Spotlight Queue (Desktop only so Mobile stays compact & zero-CLS) */}
            <div className="hidden lg:flex lg:col-span-4 flex-col justify-between gap-3 h-[380px]">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-extrabold uppercase tracking-wider text-navy-600">
                  Up Next Live
                </span>
                <button
                  type="button"
                  onClick={() => detectCurrentLocation()}
                  disabled={locating}
                  className="inline-flex items-center gap-1 text-xs font-bold text-coral-600 hover:text-coral-700 cursor-pointer"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>{locating ? 'Locating...' : mode === 'gps' ? 'GPS Active' : 'Use Current Location'}</span>
                </button>
              </div>

              <div className="flex-1 flex flex-col gap-2.5">
                {sideQueueEvents.map(({ ev, idx }) => {
                  const id = (ev._id || ev.id) as string;
                  const venue = typeof ev.venueId === 'object' && ev.venueId !== null ? ev.venueId : null;
                  const dateMeta = formatDateChip(ev.startDate);
                  const isFree = !ev.ticketPrice || ev.ticketPrice === 0;

                  return (
                    <div
                      key={id}
                      onClick={() => setActiveSlide(idx)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') setActiveSlide(idx);
                      }}
                      className="flex-1 min-h-[84px] p-3.5 rounded-2xl bg-cream-50 border border-cream-300 hover:border-coral-500/60 transition-all flex items-center justify-between gap-3 cursor-pointer shadow-xs"
                    >
                      <div className="w-12 h-12 rounded-xl bg-navy-950 text-cream-50 flex flex-col items-center justify-center shrink-0">
                        <span className="text-[9px] font-bold text-coral-400 leading-none">{dateMeta.month}</span>
                        <span className="text-base font-black leading-tight">{dateMeta.day}</span>
                      </div>

                      <div className="flex-1 min-w-0 space-y-0.5">
                        <h3 className="text-xs sm:text-sm font-bold text-navy-950 truncate">{ev.title}</h3>
                        <p className="text-[11px] text-navy-500 truncate">
                          {venue?.city || venue?.name || 'Gatherly Venue'}
                          {ev.distanceKm !== null && ev.distanceKm !== undefined ? ` · ${ev.distanceKm} km` : ''}
                        </p>
                      </div>

                      <span
                        className={`text-[11px] font-extrabold px-2 py-0.5 rounded-full shrink-0 ${
                          isFree ? 'bg-emerald-50 text-emerald-700' : 'bg-cream-200 text-navy-950'
                        }`}
                      >
                        {isFree ? 'FREE' : `₹${ev.ticketPrice}`}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-8 relative rounded-3xl overflow-hidden bg-chrome text-white h-[360px] sm:h-[380px] p-6 sm:p-8 flex flex-col justify-between border border-chrome-border">
              <img
                src="/posters/ai-hackathon.webp"
                alt="Featured experience showcase"
                width={900}
                height={506}
                loading="eager"
                fetchPriority="high"
                decoding="async"
                className="absolute inset-0 w-full h-full object-cover opacity-45"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#080D1A] via-[#080D1A]/85 to-[#080D1A]/40" />

              <div className="relative z-10 flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-coral-700 text-white text-[11px] font-extrabold uppercase tracking-wider">
                  <Sparkles className="w-3 h-3" />
                  Spotlight
                </span>
              </div>

              <div className="relative z-10 space-y-4 mt-8">
                <div className="space-y-2 max-w-xl">
                  <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white leading-tight">
                    Discover Live Experiences on Gatherly
                  </h1>
                  <p className="text-xs sm:text-sm text-chrome-muted line-clamp-2">
                    Live tech summits, indie music festivals, and campus workshops with instant QR passes.
                  </p>
                </div>
                <div className="flex items-center gap-2.5 pt-2">
                  <Button to="/search" variant="primary" size="md" rightIcon={<ArrowRight className="w-4 h-4" />} className="rounded-full">
                    Explore Events
                  </Button>
                </div>
              </div>
            </div>

            <div className="hidden lg:flex lg:col-span-4 flex-col justify-between gap-3 h-[380px]">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-extrabold uppercase tracking-wider text-navy-600">
                  Up Next Live
                </span>
              </div>
              <div className="flex-1 flex flex-col gap-2.5">
                {[1, 2, 3].map((slot) => (
                  <div
                    key={slot}
                    className="flex-1 min-h-[84px] rounded-2xl bg-cream-50 border border-cream-300 p-3.5 animate-pulse"
                  />
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="relative rounded-3xl overflow-hidden bg-chrome text-white h-[360px] sm:h-[380px] p-6 sm:p-8 flex flex-col justify-between border border-chrome-border">
            <img
              src="/posters/ai-hackathon.webp"
              alt="Gatherly Live Experiences"
              width={900}
              height={506}
              loading="eager"
              fetchPriority="high"
              decoding="async"
              className="absolute inset-0 w-full h-full object-cover opacity-40"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#080D1A] via-[#080D1A]/85 to-[#080D1A]/40" />

            <div className="relative z-10 flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-coral-500 text-white text-[11px] font-extrabold uppercase tracking-wider">
                <Sparkles className="w-3 h-3" />
                Gatherly Live
              </span>
            </div>

            <div className="relative z-10 space-y-4 mt-8 max-w-xl">
              <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white leading-tight">
                Discover Live Experiences on Gatherly
              </h1>
              <p className="text-xs sm:text-sm text-chrome-muted">
                Browse curated hackathons, concerts, and workshops near you with zero booking fee.
              </p>
              <div className="flex items-center gap-2.5 pt-2">
                <Button to="/search" variant="primary" size="md" rightIcon={<ArrowRight className="w-4 h-4" />} className="rounded-full">
                  Explore Catalog
                </Button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* ========================================================= */}
      {/* 2. DISTRICT-STYLE CURATED / NEAR YOU DISCOVERY ROW         */}
      {/* ========================================================= */}
      <section className="w-full px-4 sm:px-6 lg:px-10 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-2xl sm:text-3xl font-black text-navy-950 tracking-tight">
                {sectionHeading}
              </h2>
              {mode === 'gps' && (
                <select
                  aria-label="Distance radius"
                  value={radiusKm}
                  onChange={(e) => setRadiusKm(Number(e.target.value))}
                  className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold focus:outline-none cursor-pointer"
                >
                  <option value={10}>Within 10 km</option>
                  <option value={25}>Within 25 km</option>
                  <option value={50}>Within 50 km</option>
                  <option value={0}>Any distance</option>
                </select>
              )}
            </div>
            <p className="text-xs sm:text-sm text-navy-600 font-medium">
              {mode === 'gps'
                ? 'Sorted closest to your current coordinates · Instant SHA-256 QR passes'
                : 'Handpicked live tech summits, music fests, and campus experiences'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {mode !== 'all' && (
              <Button variant="cream" size="sm" onClick={clearLocation} className="text-xs text-coral-600 rounded-full">
                Clear Location
              </Button>
            )}
            <Button
              to={buildSearchUrl()}
              variant="outline"
              size="sm"
              rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
              className="rounded-full"
            >
              See all
            </Button>
          </div>
        </div>

        {/* Location Permission Fallback / Quick City Pills */}
        {locationError && (
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900">
            <span>{locationError}</span>
            <div className="flex flex-wrap items-center gap-1.5">
              {POPULAR_CITIES.filter((c) => c !== 'All Cities').map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => selectCity(c)}
                  className="px-2.5 py-1 rounded-full bg-white border border-amber-300 font-bold text-navy-900 hover:border-coral-500 cursor-pointer"
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Loading / Empty / Events Grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {[1, 2, 3, 4].map((i) => (
              <Card key={i} variant="cream" className="p-4 space-y-4 animate-pulse rounded-2xl min-h-[324px]">
                <div className="w-full h-44 rounded-xl bg-cream-300" />
                <div className="space-y-2">
                  <div className="h-4 bg-cream-300 rounded w-1/3" />
                  <div className="h-5 bg-cream-300 rounded w-4/5" />
                  <div className="h-3 bg-cream-200 rounded w-1/2" />
                </div>
              </Card>
            ))}
          </div>
        ) : events.length === 0 ? (
          <div className="text-center py-14 bg-cream-50 rounded-3xl border border-cream-300 max-w-lg mx-auto p-8 space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-coral-50 border border-coral-200 text-coral-600 flex items-center justify-center mx-auto">
              <Compass className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-navy-950">No Matching Events Right Here</h3>
            <p className="text-xs text-navy-600 leading-relaxed">
              {mode === 'gps'
                ? 'No upcoming events matched within this distance radius. Try expanding the distance or clearing filters.'
                : 'Try another category or reset your active city filter to explore all upcoming events.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {mode === 'gps' && radiusKm > 0 && (
                <Button variant="outline" size="sm" onClick={() => setRadiusKm(0)}>
                  Any Distance
                </Button>
              )}
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setSelectedCategory('All');
                  clearLocation();
                }}
              >
                Reset All Filters
              </Button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {events.map((event) => {
              const eventId = (event._id || event.id) as string;
              const venue = typeof event.venueId === 'object' && event.venueId !== null ? event.venueId : null;
              const venueName = venue?.name || (event as { locationName?: string }).locationName || 'Gatherly Venue';
              const dateMeta = formatDateChip(event.startDate);
              const isFree = !event.ticketPrice || event.ticketPrice === 0;

              return (
                <Link
                  key={eventId}
                  to={`/events/${eventId}`}
                  className="group rounded-2xl bg-cream-50 border border-cream-300 overflow-hidden hover:-translate-y-0.5 hover:shadow-xl hover:border-coral-500/50 transition-all flex flex-col"
                >
                  {/* Visual Cover Artwork */}
                  <div className="relative h-44 bg-chrome overflow-hidden">
                    <img
                      src={getPosterForEvent(event.bannerUrl, event.category, event.title)}
                      alt={event.title}
                      width={600}
                      height={338}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/15" />

                    {/* Top-Left Date Badge */}
                    <div className="absolute top-3 left-3 px-2.5 py-1 rounded-xl bg-cream-50/95 text-navy-950 shadow-sm text-center leading-tight">
                      <span className="text-[9px] font-extrabold text-coral-600 block">{dateMeta.month}</span>
                      <span className="text-xs font-black">{dateMeta.day}</span>
                    </div>

                    {/* Top-Right Distance or Category */}
                    <div className="absolute top-3 right-3 flex items-center gap-1.5">
                      {event.distanceKm !== null && event.distanceKm !== undefined ? (
                        <Badge variant="success" size="sm" className="shadow-sm">
                          {event.distanceKm} km away
                        </Badge>
                      ) : (
                        <Badge variant="navy" size="sm" className="bg-chrome/85 text-white border-white/15">
                          {event.category}
                        </Badge>
                      )}
                    </div>

                    {/* Bottom-Right Price Chip */}
                    <div className="absolute bottom-3 right-3">
                      {isFree ? (
                        <Badge variant="success" size="sm">
                          FREE
                        </Badge>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full text-xs font-black bg-chrome/90 text-white border border-white/20 shadow-md">
                          ₹{event.ticketPrice}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Card Details */}
                  <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-coral-600">
                          {event.category}
                        </span>
                        <span className="text-[11px] text-navy-500 flex items-center gap-1">
                          <Users className="w-3 h-3" />
                          {event.capacity} seats
                        </span>
                      </div>

                      <h3 className="text-base font-extrabold text-navy-950 line-clamp-1 group-hover:text-coral-600 transition-colors">
                        {event.title}
                      </h3>

                      <p className="text-xs text-navy-600 flex items-center gap-1.5 truncate">
                        <MapPin className="w-3.5 h-3.5 text-navy-400 shrink-0" />
                        <span className="truncate">
                          {venueName}
                          {venue?.city ? ` · ${venue.city}` : ''}
                        </span>
                      </p>
                    </div>

                    <div className="pt-2.5 border-t border-cream-200 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-coral-50 text-coral-700 text-[11px] font-bold">
                        <ShieldCheck className="w-3 h-3" />
                        Zero Booking Fee
                      </span>
                      <span className="text-xs font-bold text-navy-950 inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                        View <ArrowRight className="w-3.5 h-3.5 text-coral-500" />
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* ========================================================= */}
      {/* 3. EXPLORE BY VIBE TILE GRID (Deferred below-fold images) */}
      {/* ========================================================= */}
      <section ref={belowFoldRef} className="w-full px-4 sm:px-6 lg:px-10 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-navy-950 tracking-tight">
              The best of live experiences
            </h2>
            <p className="text-xs text-navy-600">Pick a vibe to filter upcoming events instantly</p>
          </div>
          {selectedCategory !== 'All' && (
            <button
              type="button"
              onClick={() => setSelectedCategory('All')}
              className="text-xs font-bold text-coral-600 hover:underline cursor-pointer"
            >
              Show All Categories
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
          {CATEGORY_CARDS.map((cat) => {
            const isSelected = selectedCategory === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => setSelectedCategory(isSelected ? 'All' : cat.key)}
                className={`group relative rounded-2xl p-4 h-36 sm:h-40 flex flex-col justify-between text-left bg-gradient-to-br ${cat.gradient} text-white overflow-hidden transition-all hover:-translate-y-0.5 hover:shadow-xl cursor-pointer ${
                  isSelected ? 'ring-3 ring-coral-500 ring-offset-2 ring-offset-cream-100' : ''
                }`}
              >
                {belowFoldReady && (
                  <img
                    src={cat.image}
                    alt={cat.label}
                    width={480}
                    height={360}
                    loading="lazy"
                    decoding="async"
                    className="absolute inset-0 w-full h-full object-cover opacity-80 group-hover:scale-105 transition-transform duration-300"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#080D1A]/95 via-[#080D1A]/45 to-[#080D1A]/20" />

                <div className="relative z-10 w-8 h-8 rounded-xl bg-black/45 backdrop-blur-xs border border-white/20 flex items-center justify-center">
                  {cat.icon}
                </div>

                <div className="relative z-10">
                  <p className="text-sm font-black leading-snug">{cat.label}</p>
                  <p className="text-[11px] text-white/80 mt-0.5">{cat.tagline}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* ========================================================= */}
      {/* 4. DARK EDITORIAL BAND: POSTERS & ORGANIZER STUDIO CTA    */}
      {/* ========================================================= */}
      <section className="bg-chrome text-chrome-fg border-t border-chrome-border py-12">
        <div className="w-full px-4 sm:px-6 lg:px-10 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-coral-400">
                <Zap className="w-3.5 h-3.5" />
                Gatherly Spotlight Picks
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                Featured Posters & Flagship Events
              </h2>
            </div>
            <Link
              to="/search"
              className="text-xs font-bold text-coral-400 hover:text-coral-300 inline-flex items-center gap-1"
            >
              <span>Browse Full Catalog</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Portrait Poster Cards Row */}
          {posterBandEvents.length > 0 && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-5">
              {posterBandEvents.map((ev) => {
                const eid = (ev._id || ev.id) as string;
                const venue = typeof ev.venueId === 'object' && ev.venueId !== null ? ev.venueId : null;
                const dateMeta = formatDateChip(ev.startDate);
                const isFree = !ev.ticketPrice || ev.ticketPrice === 0;

                return (
                  <Link key={eid} to={`/events/${eid}`} className="group space-y-2.5">
                    <div className="relative aspect-[3/4] rounded-2xl overflow-hidden bg-chrome-elevated border border-chrome-border group-hover:border-coral-500/70 transition-all shadow-lg">
                      {belowFoldReady && (
                        <img
                          src={getPosterForEvent(ev.bannerUrl, ev.category, ev.title)}
                          alt={ev.title}
                          width={450}
                          height={600}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      )}
                      <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                        <span className="px-2 py-0.5 rounded-md bg-black/65 backdrop-blur-xs text-[10px] font-bold uppercase text-white border border-white/15">
                          {ev.category}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-black/65 backdrop-blur-xs text-[11px] font-black text-coral-300 border border-white/15">
                          {dateMeta.month} {dateMeta.day}
                        </span>
                      </div>

                      <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/85 via-black/40 to-transparent flex items-center justify-between">
                        <span className="text-[11px] font-bold text-white">
                          {venue?.city || 'Live Venue'}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-black ${
                            isFree ? 'bg-emerald-500 text-white' : 'bg-coral-500 text-white'
                          }`}
                        >
                          {isFree ? 'FREE PASS' : `₹${ev.ticketPrice}`}
                        </span>
                      </div>
                    </div>

                    <div className="px-0.5 space-y-0.5">
                      <h4 className="text-sm font-bold text-white line-clamp-1 group-hover:text-coral-400 transition-colors">
                        {ev.title}
                      </h4>
                      <p className="text-xs text-chrome-subtle-fg truncate">
                        {venue?.name || 'Gatherly Stage'} · {dateMeta.month} {dateMeta.day}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}

          {/* Organizer CTA Strip inside Dark Band */}
          <div className="p-5 sm:p-6 rounded-2xl bg-chrome-elevated border border-chrome-border flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="text-base sm:text-lg font-extrabold text-white">
                Hosting a Summit, College Fest, or Workshop?
              </h3>
              <p className="text-xs text-chrome-subtle-fg">
                Publish tickets directly or float competitive tenders to verified agencies, assign gate scanners, and verify QR tickets offline-ready.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Button
                to="/tenders"
                variant="outline"
                size="sm"
                leftIcon={<Briefcase className="w-3.5 h-3.5 text-coral-400" />}
                className="border-chrome-hover text-white hover:bg-chrome-subtle rounded-full"
              >
                Open Event Tenders
              </Button>
              <Button
                to="/organizer/create-event"
                variant="primary"
                size="sm"
                rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                className="rounded-full"
              >
                List Your Event
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default HomeDiscovery;
