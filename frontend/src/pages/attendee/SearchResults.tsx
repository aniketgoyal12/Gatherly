import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { apiClient } from '@/api/client';
import { getPosterForEvent } from '@/utils/media';
import { isRequestCanceled } from '@/utils/formatters';
import { useLocationFilter, POPULAR_CITIES } from '@/context/LocationContext';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import type { Event, ApiResponse } from '@/types';
import {
  Search,
  Calendar,
  MapPin,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  X,
  Users,
  Navigation,
} from 'lucide-react';

const CATEGORIES = [
  'All',
  'Technology',
  'Music & Arts',
  'Business',
  'Workshops',
  'Academic',
  'Social',
];

export const SearchResults: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    mode,
    city,
    coords,
    radiusKm,
    selectedCategory: contextCategory,
    locating,
    locationError,
    setSelectedCategory: setContextCategory,
    setRadiusKm,
    selectCity,
    detectCurrentLocation,
    setCustomCoords,
    clearLocation,
  } = useLocationFilter();

  const queryParam = searchParams.get('q') || searchParams.get('search') || '';
  const categoryParam = searchParams.get('category') || contextCategory || 'All';
  const cityParam = searchParams.get('city');
  const latParam = searchParams.get('lat');
  const lngParam = searchParams.get('lng');
  const radiusParam = searchParams.get('radiusKm');

  const [query, setQuery] = useState(queryParam);
  const [priceFilter, setPriceFilter] = useState<'All' | 'Free' | 'Paid'>('All');
  const [page, setPage] = useState(1);

  const [events, setEvents] = useState<Event[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const activeCategory = categoryParam || 'All';

  // Hydrate context when URL carries explicit search/location params
  useEffect(() => {
    setQuery(queryParam);
    if (searchParams.get('category')) {
      setContextCategory(searchParams.get('category') || 'All');
    }
    if (latParam && lngParam) {
      const lat = parseFloat(latParam);
      const lng = parseFloat(lngParam);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        setCustomCoords({ lat, lng });
      }
      if (radiusParam !== null) {
        const parsedR = parseInt(radiusParam, 10);
        if (Number.isFinite(parsedR)) setRadiusKm(parsedR);
      }
    } else if (cityParam) {
      selectCity(cityParam);
    }
  }, [queryParam, latParam, lngParam, radiusParam, cityParam]);

  const syncUrlParams = (overrides: {
    q?: string;
    category?: string;
    city?: string;
    nearMe?: boolean;
    coords?: { lat: number; lng: number } | null;
    radius?: number;
  } = {}) => {
    const nextQ = overrides.q !== undefined ? overrides.q : query;
    const nextCat = overrides.category !== undefined ? overrides.category : activeCategory;
    const nextCity = overrides.city !== undefined ? overrides.city : city;
    const nextNearMe = overrides.nearMe !== undefined ? overrides.nearMe : mode === 'gps';
    const nextCoords = overrides.coords !== undefined ? overrides.coords : coords;
    const nextRadius = overrides.radius !== undefined ? overrides.radius : radiusKm;

    const paramsObj: Record<string, string> = {};
    if (nextQ.trim()) paramsObj.q = nextQ.trim();
    if (nextCat !== 'All') paramsObj.category = nextCat;
    if (nextNearMe && nextCoords) {
      paramsObj.nearMe = 'true';
      paramsObj.lat = String(nextCoords.lat);
      paramsObj.lng = String(nextCoords.lng);
      paramsObj.radiusKm = String(nextRadius);
    } else if (nextCity && nextCity !== 'All Cities') {
      paramsObj.city = nextCity;
    }

    setSearchParams(paramsObj);
  };

  const fetchFilteredEvents = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      try {
        const params: Record<string, string | number> = {
          page,
          limit: 9,
          status: 'published',
        };

        if (query.trim()) params.search = query.trim();
        if (activeCategory !== 'All') params.category = activeCategory;
        if (mode === 'gps' && coords) {
          params.lat = coords.lat;
          params.lng = coords.lng;
          if (radiusKm > 0) params.radiusKm = radiusKm;
        } else if (mode === 'city' && city !== 'All Cities') {
          params.city = city;
        }

        const res = await apiClient.get<
          ApiResponse<{ events: Event[]; pagination: { total: number; page: number; pages: number } }>
        >('/events', { params, signal });

        const fetchedEvents = res.data?.data?.events || [];
        const pagination = res.data?.data?.pagination;

        // Client-side filter for price (Free vs Paid)
        let filtered = fetchedEvents;
        if (priceFilter === 'Free') {
          filtered = fetchedEvents.filter((e) => !e.ticketPrice || e.ticketPrice === 0);
        } else if (priceFilter === 'Paid') {
          filtered = fetchedEvents.filter((e) => e.ticketPrice && e.ticketPrice > 0);
        }

        setEvents(filtered);
        setTotalPages(pagination?.pages || 1);
        setTotalCount(priceFilter === 'All' ? (pagination?.total ?? filtered.length) : filtered.length);
      } catch (err) {
        if (isRequestCanceled(err)) return;
        console.error('Failed to search events:', err);
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [query, activeCategory, mode, city, coords, radiusKm, priceFilter, page]
  );

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      fetchFilteredEvents(controller.signal);
    }, 220);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [fetchFilteredEvents]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    syncUrlParams();
  };

  const handleCategoryChange = (cat: string) => {
    setContextCategory(cat);
    setPage(1);
    syncUrlParams({ category: cat });
  };

  const handleCityChange = (nextCity: string) => {
    selectCity(nextCity);
    setPage(1);
    syncUrlParams({ city: nextCity, nearMe: false, coords: null });
  };

  const handleToggleNearMe = () => {
    if (mode === 'gps') {
      clearLocation();
      setPage(1);
      syncUrlParams({ nearMe: false, coords: null, city: 'All Cities' });
      return;
    }

    detectCurrentLocation((detected) => {
      setPage(1);
      syncUrlParams({ nearMe: true, coords: detected, city: 'All Cities' });
    });
  };

  const handleRadiusChange = (nextRadius: number) => {
    setRadiusKm(nextRadius);
    setPage(1);
    syncUrlParams({ radius: nextRadius });
  };

  const clearAllFilters = () => {
    setQuery('');
    setContextCategory('All');
    clearLocation();
    setPriceFilter('All');
    setPage(1);
    setSearchParams({});
  };

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return 'TBA';
    return new Date(dateStr).toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const hasActiveFilters =
    Boolean(query) ||
    activeCategory !== 'All' ||
    mode !== 'all' ||
    priceFilter !== 'All';

  return (
    <div className="w-full px-4 sm:px-6 lg:px-10 py-8 sm:py-12 space-y-8">
      {/* Top Search Filter Header */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-navy-950 tracking-tight">
              {mode === 'gps'
                ? 'Events Near Your Location'
                : mode === 'city' && city !== 'All Cities'
                ? `Events in ${city}`
                : 'Explore & Filter Events'}
            </h1>
            <p className="text-xs sm:text-sm text-navy-600 font-medium">
              Showing {totalCount} matching experiences
              {mode === 'gps' && radiusKm > 0 ? ` within ${radiusKm} km` : ''}
            </p>
          </div>

          {hasActiveFilters && (
            <Button
              variant="outline"
              size="sm"
              onClick={clearAllFilters}
              leftIcon={<X className="w-3.5 h-3.5" />}
              className="self-start sm:self-auto text-xs"
            >
              Clear Filters
            </Button>
          )}
        </div>

        {/* Search Input + Near Me Controls */}
        <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-2">
          <div className="flex-1 relative">
            <Search className="w-4 h-4 text-navy-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="events-search-input"
              name="search"
              aria-label="Search events by title, keyword, or tech stack"
              type="text"
              placeholder="Search by keywords, title, tech stack..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm bg-cream-50 border border-cream-300 rounded-xl text-navy-950 placeholder-navy-400 focus:outline-none focus:ring-2 focus:ring-coral-500/30 focus:border-coral-500"
            />
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              variant={mode === 'gps' ? 'navy' : 'cream'}
              size="md"
              onClick={handleToggleNearMe}
              isLoading={locating}
              leftIcon={<Navigation className={`w-4 h-4 ${mode === 'gps' ? 'text-coral-400' : 'text-coral-500'}`} />}
            >
              {mode === 'gps' ? 'Near Me ON' : 'Near Me'}
            </Button>
            <Button type="submit" variant="primary" size="md">
              Search
            </Button>
          </div>
        </form>

        {locationError && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium">
            {locationError}
          </div>
        )}

        {/* Location Bar: Radius & City Selector */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-2xl bg-cream-50 border border-cream-300">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-bold text-navy-800 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-coral-500" />
              <span>Location:</span>
            </span>

            {mode === 'gps' && coords ? (
              <div className="flex items-center gap-2">
                <Badge variant="success" size="sm">
                  GPS Active ({coords.lat.toFixed(2)}, {coords.lng.toFixed(2)})
                </Badge>
                <select
                  aria-label="Distance radius in kilometers"
                  value={radiusKm}
                  onChange={(e) => handleRadiusChange(Number(e.target.value))}
                  className="px-2.5 py-1 rounded-lg border border-cream-300 bg-cream-100 text-navy-950 font-semibold text-xs focus:outline-none focus:border-coral-500"
                >
                  <option value={10}>Within 10 km</option>
                  <option value={25}>Within 25 km</option>
                  <option value={50}>Within 50 km</option>
                  <option value={0}>Any distance</option>
                </select>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-1.5">
                {POPULAR_CITIES.map((c) => {
                  const selected = (c === 'All Cities' && mode === 'all') || (mode === 'city' && city === c);
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => handleCityChange(c)}
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                        selected
                          ? 'bg-coral-500 text-white shadow-xs'
                          : 'bg-cream-200/70 hover:bg-cream-300 text-navy-800 border border-cream-300'
                      }`}
                    >
                      {c}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Price Filters (All / Free / Paid) */}
          <div className="flex items-center gap-1 p-1 bg-cream-200/80 rounded-xl border border-cream-300">
            {(['All', 'Free', 'Paid'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => {
                  setPriceFilter(p);
                  setPage(1);
                }}
                className={`px-3 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                  priceFilter === p
                    ? 'bg-coral-500 text-white shadow-xs'
                    : 'text-navy-700 hover:text-navy-950'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        {/* Category Chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => handleCategoryChange(cat)}
              className={`px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                activeCategory === cat
                  ? 'bg-navy-950 text-white shadow-xs'
                  : 'bg-cream-200/70 hover:bg-cream-300 text-navy-800 border border-cream-300'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Results Content */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 py-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Card key={i} variant="cream" className="p-4 space-y-4 animate-pulse">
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
        <EmptyState
          icon={<Search className="w-6 h-6 text-coral-600" />}
          title="No Matching Events Found"
          description="Try broadening your search term, expanding the distance radius, or selecting a different category/city filter."
          actionLabel="Reset Filters"
          onAction={clearAllFilters}
          className="my-12"
        />
      ) : (
        <div className="space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {events.map((event) => {
              const eventId = (event._id || event.id) as string;
              const venue = typeof event.venueId === 'object' && event.venueId !== null ? event.venueId : null;
              const venueName = venue?.name || (event as { locationName?: string }).locationName || 'Gatherly Venue';
              const venueCity = venue?.city;
              const isFree = !event.ticketPrice || event.ticketPrice === 0;

              return (
                <Card
                  key={eventId}
                  variant="cream"
                  interactive
                  className="flex flex-col overflow-hidden border border-cream-300 hover:border-coral-500/50 transition-all rounded-3xl"
                >
                  {/* Banner Image */}
                  <div className="relative w-full h-44 bg-gradient-to-tr from-chrome via-chrome-elevated to-chrome-subtle overflow-hidden">
                    <img
                      src={getPosterForEvent(event.bannerUrl, event.category, event.title)}
                      alt={event.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/15" />

                    <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
                      <Badge variant="navy" size="sm">
                        {event.category}
                      </Badge>
                      {event.distanceKm !== null && event.distanceKm !== undefined && (
                        <Badge variant="success" size="sm">
                          {event.distanceKm} km away
                        </Badge>
                      )}
                    </div>

                    <div className="absolute bottom-3 right-3">
                      {isFree ? (
                        <Badge variant="success" size="md">
                          FREE
                        </Badge>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full text-xs font-black bg-chrome text-white border border-chrome-border shadow-md">
                          ₹{event.ticketPrice}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Card Content */}
                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-2">
                      <h3 className="text-base font-bold text-navy-950 line-clamp-2 leading-snug">
                        {event.title}
                      </h3>

                      <div className="space-y-1.5 text-xs text-navy-600">
                        <div className="flex items-center gap-2">
                          <Calendar className="w-3.5 h-3.5 text-coral-500 shrink-0" />
                          <span>{formatDate(event.startDate)}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <MapPin className="w-3.5 h-3.5 text-navy-400 shrink-0" />
                          <span className="truncate">
                            {venueName}
                            {venueCity ? ` · ${venueCity}` : ''}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-navy-500">
                          <Users className="w-3.5 h-3.5 text-navy-400 shrink-0" />
                          <span>Capacity: {event.capacity} Attendees</span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-cream-200 flex items-center justify-between">
                      <span className="text-xs font-bold text-navy-900">
                        {isFree ? 'Free Admission' : `From ₹${event.ticketPrice}`}
                      </span>

                      <Link to={`/events/${eventId}`}>
                        <Button variant="primary" size="sm" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
                          View Event
                        </Button>
                      </Link>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-6 border-t border-cream-300">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                leftIcon={<ChevronLeft className="w-4 h-4" />}
              >
                Previous
              </Button>
              <span className="text-xs font-bold text-navy-800">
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
      )}
    </div>
  );
};

export default SearchResults;
