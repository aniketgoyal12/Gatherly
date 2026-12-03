import React, { useState, useRef, useEffect, Suspense, lazy } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { useLocationFilter, POPULAR_CITIES } from '@/context/LocationContext';
import { NotificationPopover } from '@/components/common/NotificationPopover';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

const LazyQRCodeSVG = lazy(() =>
  import('qrcode.react').then((mod) => ({ default: mod.QRCodeSVG }))
);
import {
  Compass,
  Bell,
  Menu,
  X,
  LayoutDashboard,
  Shield,
  QrCode,
  LogOut,
  MapPin,
  ChevronDown,
  Search,
  Navigation,
  Sparkles,
  Cpu,
  Music,
  Wrench,
  Briefcase,
  Check,
  User as UserIcon,
  Globe,
  Mail,
  Share2,
  Settings,
  Ticket,
  CalendarPlus,
  Building2,
} from 'lucide-react';

const SEARCH_CATEGORIES = [
  'All',
  'Technology',
  'Music & Arts',
  'Workshops',
  'Business',
  'Academic',
  'Social',
];

export const PublicLayout: React.FC = () => {
  const { user, isAuthenticated, logout, openAuthModal } = useAuth();
  const {
    mode,
    city,
    coords,
    radiusKm,
    selectedCategory,
    locating,
    locationError,
    locationTitle,
    locationSubtitle,
    setSelectedCategory,
    setRadiusKm,
    selectCity,
    detectCurrentLocation,
    clearLocation,
  } = useLocationFilter();

  const location = useLocation();
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [locationDropdownOpen, setLocationDropdownOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [settingsMenuOpen, setSettingsMenuOpen] = useState(false);
  const [footerQrVisible, setFooterQrVisible] = useState(false);
  const [navSearch, setNavSearch] = useState('');
  const [navCategory, setNavCategory] = useState('All');

  const locationPickerRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const settingsMenuRef = useRef<HTMLDivElement>(null);
  const footerRef = useRef<HTMLElement>(null);

  // Lazy-load footer QR library only when footer approaches viewport
  useEffect(() => {
    if (footerQrVisible) return;
    const el = footerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      const id = setTimeout(() => setFooterQrVisible(true), 1200);
      return () => clearTimeout(id);
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setFooterQrVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '250px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [footerQrVisible]);

  const isActive = (path: string) => location.pathname === path;

  // Close popovers when clicking outside or pressing Escape
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (locationPickerRef.current && !locationPickerRef.current.contains(target)) {
        setLocationDropdownOpen(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(target)) {
        setUserMenuOpen(false);
      }
      if (settingsMenuRef.current && !settingsMenuRef.current.contains(target)) {
        setSettingsMenuOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLocationDropdownOpen(false);
        setUserMenuOpen(false);
        setSettingsMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleEscape);
    };
  }, []);

  // Close open popovers on navigation
  useEffect(() => {
    setUserMenuOpen(false);
    setSettingsMenuOpen(false);
    setLocationDropdownOpen(false);
  }, [location.pathname]);

  const handleLogout = async () => {
    setUserMenuOpen(false);
    setMobileMenuOpen(false);
    await logout();
    navigate('/', { replace: true, state: null });
  };

  const handleHeaderSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (navSearch.trim()) params.set('q', navSearch.trim());
    if (navCategory !== 'All') {
      params.set('category', navCategory);
      setSelectedCategory(navCategory);
    }
    if (mode === 'gps' && coords) {
      params.set('nearMe', 'true');
      params.set('lat', String(coords.lat));
      params.set('lng', String(coords.lng));
      params.set('radiusKm', String(radiusKm));
    } else if (mode === 'city' && city !== 'All Cities') {
      params.set('city', city);
    }
    const qs = params.toString();
    navigate(qs ? `/search?${qs}` : '/search');
  };

  const handleSubTabClick = (tabCategory: string, triggerNearMe = false) => {
    if (triggerNearMe) {
      setSelectedCategory('All');
      detectCurrentLocation(() => {
        if (location.pathname !== '/' && location.pathname !== '/search') {
          navigate('/');
        }
      });
      return;
    }

    setSelectedCategory(tabCategory);
    setNavCategory(tabCategory);

    if (location.pathname !== '/' && location.pathname !== '/search') {
      navigate(tabCategory === 'All' ? '/' : `/search?category=${encodeURIComponent(tabCategory)}`);
    } else if (location.pathname === '/search') {
      const params = new URLSearchParams(location.search);
      if (tabCategory === 'All') params.delete('category');
      else params.set('category', tabCategory);
      navigate(`/search?${params.toString()}`);
    }
  };

  const walletUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/my-tickets` : 'https://gatherly.app/my-tickets';

  return (
    <div className="min-h-screen flex flex-col bg-cream-100 text-navy-950 font-sans selection:bg-coral-500 selection:text-white">
      {/* ========================================================= */}
      {/* TWO-TIER DISCOVERY NAVBAR (District-Inspired Gatherly UI) */}
      {/* ========================================================= */}
      <header className="sticky top-0 z-50 bg-cream-50/95 backdrop-blur-md border-b border-cream-300 shadow-xs">
        {/* TIER 1: Brand + Location Selector + Unified Search + Controls */}
        <div className="w-full px-4 sm:px-6 lg:px-10">
          <div className="flex items-center justify-between gap-3 h-16">
            {/* Left Group: Brand + Location Trigger */}
            <div className="flex items-center gap-3 sm:gap-4 shrink-0">
              <Link
                to="/"
                onClick={() => setSelectedCategory('All')}
                className="flex items-center gap-2 group"
              >
                <img
                  src="/logo-icon.webp"
                  alt="Gatherly"
                  width={32}
                  height={32}
                  loading="eager"
                  decoding="async"
                  className="w-8 h-8 rounded-xl object-contain shrink-0 shadow-xs border border-cream-300 transition-transform group-hover:scale-105"
                />
                <span className="text-lg font-black tracking-tight text-navy-950 whitespace-nowrap">
                  Gatherly<span className="text-coral-500">.</span>
                </span>
              </Link>

              <div className="hidden sm:block h-6 w-px bg-cream-300" />

              {/* Interactive Location Picker */}
              <div className="relative" ref={locationPickerRef}>
                <button
                  type="button"
                  onClick={() => setLocationDropdownOpen((prev) => !prev)}
                  className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl hover:bg-cream-200/80 transition-colors text-left cursor-pointer"
                  aria-expanded={locationDropdownOpen}
                  aria-label="Choose event location"
                >
                  <MapPin
                    className={`w-4 h-4 shrink-0 ${
                      mode === 'gps' ? 'text-emerald-600' : 'text-coral-500'
                    }`}
                  />
                  <div className="leading-tight hidden xs:block sm:block">
                    <div className="flex items-center gap-1 text-xs font-bold text-navy-950 max-w-[130px] truncate">
                      <span>{locationTitle}</span>
                      <ChevronDown className="w-3.5 h-3.5 text-navy-500 shrink-0" />
                    </div>
                    <span className="text-[10px] font-medium text-navy-500 block truncate max-w-[140px]">
                      {locationSubtitle}
                    </span>
                  </div>
                </button>

                {/* Location Popover Dropdown */}
                {locationDropdownOpen && (
                  <div className="absolute left-0 mt-2 w-72 sm:w-80 rounded-2xl bg-cream-50 border border-cream-300 shadow-2xl p-4 space-y-3.5 z-50">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-navy-900">
                        Location & Distance
                      </span>
                      {mode !== 'all' && (
                        <button
                          type="button"
                          onClick={() => {
                            clearLocation();
                            setLocationDropdownOpen(false);
                          }}
                          className="text-[11px] font-bold text-coral-600 hover:underline cursor-pointer"
                        >
                          Reset
                        </button>
                      )}
                    </div>

                    {/* Current GPS Action */}
                    <Button
                      type="button"
                      variant={mode === 'gps' ? 'primary' : 'cream'}
                      size="sm"
                      isLoading={locating}
                      onClick={() => {
                        detectCurrentLocation(() => setLocationDropdownOpen(false));
                      }}
                      leftIcon={<Navigation className="w-3.5 h-3.5" />}
                      className="w-full justify-start"
                    >
                      {mode === 'gps' ? 'Using Current GPS Location' : 'Detect Current Location (GPS)'}
                    </Button>

                    {locationError && (
                      <p className="text-[11px] text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-2.5 py-2 leading-snug">
                        {locationError}
                      </p>
                    )}

                    {/* Radius selector when GPS is active */}
                    {mode === 'gps' && (
                      <div className="space-y-1.5 pt-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-navy-500 block">
                          Search Radius
                        </span>
                        <div className="grid grid-cols-4 gap-1.5">
                          {[
                            { label: '10 km', val: 10 },
                            { label: '25 km', val: 25 },
                            { label: '50 km', val: 50 },
                            { label: 'Any', val: 0 },
                          ].map((opt) => (
                            <button
                              key={opt.val}
                              type="button"
                              onClick={() => setRadiusKm(opt.val)}
                              className={`py-1.5 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                                radiusKm === opt.val
                                  ? 'bg-navy-950 text-cream-50 border-navy-950'
                                  : 'bg-cream-100 text-navy-800 border-cream-300 hover:bg-cream-200'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* City Quick Selection */}
                    <div className="space-y-1.5 pt-1 border-t border-cream-200">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-navy-500 block">
                        Popular Cities
                      </span>
                      <div className="grid grid-cols-2 gap-1.5">
                        {POPULAR_CITIES.map((c) => {
                          const selected =
                            (c === 'All Cities' && mode === 'all') ||
                            (mode === 'city' && city === c);
                          return (
                            <button
                              key={c}
                              type="button"
                              onClick={() => {
                                selectCity(c);
                                setLocationDropdownOpen(false);
                              }}
                              className={`flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                                selected
                                  ? 'bg-coral-50 border-coral-300 text-coral-700 font-bold'
                                  : 'bg-cream-100 border-cream-200 text-navy-800 hover:bg-cream-200'
                              }`}
                            >
                              <span className="truncate">{c}</span>
                              {selected && <Check className="w-3.5 h-3.5 text-coral-600 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Center Split Search Pill (Desktop & Tablet) */}
            <form
              onSubmit={handleHeaderSearch}
              className="hidden md:flex flex-1 max-w-2xl items-center rounded-full bg-cream-100 border border-cream-300 focus-within:border-coral-500 focus-within:ring-2 focus-within:ring-coral-500/20 overflow-hidden shadow-xs"
            >
              <select
                aria-label="Filter category in search bar"
                value={navCategory}
                onChange={(e) => setNavCategory(e.target.value)}
                className="bg-transparent text-xs font-bold text-coral-600 pl-3.5 pr-2 py-2 border-r border-cream-300 focus:outline-none cursor-pointer"
              >
                {SEARCH_CATEGORIES.map((c) => (
                  <option key={c} value={c} className="text-navy-950 bg-cream-50">
                    {c === 'All' ? 'All Events' : c}
                  </option>
                ))}
              </select>

              <div className="flex-1 flex items-center gap-2 px-3">
                <Search className="w-4 h-4 text-navy-400 shrink-0" />
                <input
                  id="navbar-search-input"
                  type="text"
                  aria-label="Search for events, hackathons, or workshops"
                  placeholder="Search events, hackathons, concerts..."
                  value={navSearch}
                  onChange={(e) => setNavSearch(e.target.value)}
                  className="w-full bg-transparent text-xs sm:text-sm text-navy-950 placeholder-navy-400 focus:outline-none py-1.5"
                />
              </div>
            </form>

            {/* Right Controls: Workspace Shortcut, Bell, User Info / Site Settings Popup */}
            <div className="flex items-center gap-2 shrink-0">
              {isAuthenticated && user && (
                <div className="hidden xl:flex items-center">
                  {user.role === 'organizer' && (
                    <Button
                      to="/organizer/dashboard"
                      variant="cream"
                      size="sm"
                      leftIcon={<LayoutDashboard className="w-3.5 h-3.5 text-coral-500" />}
                    >
                      Organizer Hub
                    </Button>
                  )}
                  {user.role === 'super_admin' && (
                    <Button
                      to="/admin/dashboard"
                      variant="cream"
                      size="sm"
                      leftIcon={<Shield className="w-3.5 h-3.5 text-purple-600" />}
                    >
                      Admin Console
                    </Button>
                  )}
                  {user.role === 'staff' && (
                    <Button
                      to="/staff"
                      variant="cream"
                      size="sm"
                      leftIcon={<QrCode className="w-3.5 h-3.5 text-emerald-600" />}
                    >
                      Staff Station
                    </Button>
                  )}
                  {user.role === 'vendor' && (
                    <Button
                      to="/vendor/dashboard"
                      variant="cream"
                      size="sm"
                      leftIcon={<Briefcase className="w-3.5 h-3.5 text-coral-500" />}
                    >
                      Agency Hub
                    </Button>
                  )}
                </div>
              )}

              {isAuthenticated && (
                <NotificationPopover buttonClassName="relative p-2 rounded-xl text-navy-700 hover:bg-cream-200 transition-colors cursor-pointer" />
              )}

              {isAuthenticated && user ? (
                <div className="hidden sm:block relative" ref={userMenuRef}>
                  <button
                    type="button"
                    onClick={() => setUserMenuOpen((prev) => !prev)}
                    aria-expanded={userMenuOpen}
                    aria-haspopup="menu"
                    aria-label="Account and site settings"
                    className="flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full bg-cream-100 border border-cream-300 hover:border-coral-400 transition-colors cursor-pointer"
                  >
                    <div className="w-7 h-7 rounded-full bg-navy-950 text-cream-50 flex items-center justify-center text-xs font-bold overflow-hidden shrink-0">
                      {user.avatar ? (
                        <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
                      ) : (
                        user.name.charAt(0).toUpperCase()
                      )}
                    </div>
                    <span className="text-xs font-bold text-navy-950 max-w-[100px] truncate">
                      {user.name.split(' ')[0]}
                    </span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-navy-500 transition-transform ${
                        userMenuOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {/* User Info & Site Settings Popup */}
                  {userMenuOpen && (
                    <div
                      role="menu"
                      className="absolute right-0 mt-2 w-72 rounded-2xl bg-cream-50 border border-cream-300 shadow-2xl overflow-hidden z-50"
                    >
                      {/* Identity Header */}
                      <div className="p-4 bg-cream-100/70 border-b border-cream-200 flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-navy-950 text-cream-50 flex items-center justify-center text-sm font-black shrink-0 overflow-hidden">
                          {user.avatar ? (
                            <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
                          ) : (
                            user.name.charAt(0).toUpperCase()
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-extrabold text-navy-950 truncate">{user.name}</p>
                          <p className="text-[11px] text-navy-500 truncate">{user.email}</p>
                          <Badge variant="coral" size="sm" className="mt-1 capitalize">
                            {user.role.replace('_', ' ')}
                          </Badge>
                        </div>
                      </div>

                      {/* Role Workspace & Account Links */}
                      <div className="p-2 space-y-0.5 border-b border-cream-200">
                        {user.role === 'attendee' && (
                          <Link
                            to="/my-tickets"
                            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-navy-900 hover:bg-cream-200/80 transition-colors"
                          >
                            <Ticket className="w-4 h-4 text-coral-500" />
                            <span>My Digital Tickets</span>
                          </Link>
                        )}
                        {user.role === 'organizer' && (
                          <>
                            <Link
                              to="/organizer/dashboard"
                              className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-navy-900 hover:bg-cream-200/80 transition-colors"
                            >
                              <LayoutDashboard className="w-4 h-4 text-coral-500" />
                              <span>Organizer Hub</span>
                            </Link>
                            <Link
                              to="/organizer/create-event"
                              className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-navy-900 hover:bg-cream-200/80 transition-colors"
                            >
                              <CalendarPlus className="w-4 h-4 text-coral-500" />
                              <span>Create Event</span>
                            </Link>
                          </>
                        )}
                        {user.role === 'super_admin' && (
                          <Link
                            to="/admin/dashboard"
                            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-navy-900 hover:bg-cream-200/80 transition-colors"
                          >
                            <Shield className="w-4 h-4 text-purple-600" />
                            <span>Admin Console</span>
                          </Link>
                        )}
                        {user.role === 'staff' && (
                          <Link
                            to="/staff"
                            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-navy-900 hover:bg-cream-200/80 transition-colors"
                          >
                            <QrCode className="w-4 h-4 text-emerald-600" />
                            <span>Staff Gate Station</span>
                          </Link>
                        )}
                        {user.role === 'vendor' && (
                          <>
                            <Link
                              to="/vendor/dashboard"
                              className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-navy-900 hover:bg-cream-200/80 transition-colors"
                            >
                              <LayoutDashboard className="w-4 h-4 text-coral-500" />
                              <span>Agency Hub</span>
                            </Link>
                            <Link
                              to="/vendor/tenders"
                              className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-navy-900 hover:bg-cream-200/80 transition-colors"
                            >
                              <Briefcase className="w-4 h-4 text-coral-500" />
                              <span>Open Tenders</span>
                            </Link>
                          </>
                        )}

                        <Link
                          to="/profile"
                          className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-navy-900 hover:bg-cream-200/80 transition-colors"
                        >
                          <UserIcon className="w-4 h-4 text-navy-600" />
                          <span>Account Profile</span>
                        </Link>
                        <Link
                          to="/notifications"
                          className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-navy-900 hover:bg-cream-200/80 transition-colors"
                        >
                          <Bell className="w-4 h-4 text-navy-600" />
                          <span>Notifications</span>
                        </Link>
                      </div>

                      {/* Site Settings Section (Appearance Toggle) */}
                      <div className="p-3.5 border-b border-cream-200 space-y-2.5 bg-cream-100/40">
                        <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-navy-500">
                          <Settings className="w-3 h-3 text-coral-500" />
                          <span>Site Settings</span>
                        </div>
                        <ThemeToggle variant="segmented" />
                      </div>

                      {/* Sign Out Action */}
                      <div className="p-2">
                        <button
                          type="button"
                          onClick={handleLogout}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                        >
                          <LogOut className="w-4 h-4" />
                          <span>Sign Out</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="hidden sm:flex items-center gap-2">
                  {/* Guest Site Settings Popover */}
                  <div className="relative" ref={settingsMenuRef}>
                    <button
                      type="button"
                      onClick={() => setSettingsMenuOpen((prev) => !prev)}
                      aria-expanded={settingsMenuOpen}
                      aria-label="Site settings"
                      title="Site Settings"
                      className="p-2 rounded-full text-navy-700 hover:text-navy-950 hover:bg-cream-200 border border-cream-300 transition-colors cursor-pointer"
                    >
                      <Settings className="w-4 h-4" />
                    </button>

                    {settingsMenuOpen && (
                      <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-cream-50 border border-cream-300 shadow-2xl p-4 space-y-3 z-50">
                        <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-navy-500">
                          <Settings className="w-3.5 h-3.5 text-coral-500" />
                          <span>Site Settings</span>
                        </div>
                        <ThemeToggle variant="segmented" />
                        <p className="text-[11px] text-navy-500 pt-2 border-t border-cream-200">
                          Sign in to manage your tickets, profile, and event tools.
                        </p>
                      </div>
                    )}
                  </div>

                  <Button
                    type="button"
                    onClick={() => openAuthModal()}
                    variant="primary"
                    size="sm"
                    leftIcon={<UserIcon className="w-3.5 h-3.5" />}
                    className="rounded-full shadow-xs px-4"
                  >
                    Sign In
                  </Button>
                </div>
              )}

              {/* Mobile Hamburger */}
              <button
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                className="sm:hidden p-2 rounded-xl text-navy-800 hover:bg-cream-200 transition-colors cursor-pointer"
                aria-label="Toggle navigation menu"
                aria-expanded={mobileMenuOpen}
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {/* Mobile Search Input (< md) */}
          <form onSubmit={handleHeaderSearch} className="md:hidden pb-2.5">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-cream-100 border border-cream-300 focus-within:border-coral-500">
              <Search className="w-4 h-4 text-navy-400 shrink-0" />
              <input
                type="text"
                aria-label="Search events"
                placeholder="Search events, concerts, workshops..."
                value={navSearch}
                onChange={(e) => setNavSearch(e.target.value)}
                className="w-full bg-transparent text-xs text-navy-950 placeholder-navy-400 focus:outline-none"
              />
            </div>
          </form>
        </div>

        {/* TIER 2: Category & Discovery Sub-Nav Strip */}
        <div className="border-t border-cream-200 bg-cream-50/90">
          <div className="w-full px-4 sm:px-6 lg:px-10 flex items-center justify-between gap-4">
            <nav
              aria-label="Discovery categories"
              className="flex items-center gap-1 sm:gap-2 overflow-x-auto no-scrollbar"
            >
              {[
                {
                  id: 'for-you',
                  label: 'For You',
                  category: 'All',
                  icon: <Sparkles className="w-3.5 h-3.5" />,
                  active: (isActive('/') || isActive('/search')) && selectedCategory === 'All' && mode !== 'gps',
                },
                {
                  id: 'near-me',
                  label: 'Near Me',
                  category: 'All',
                  nearMe: true,
                  icon: <Navigation className="w-3.5 h-3.5" />,
                  active: mode === 'gps',
                },
                {
                  id: 'tech',
                  label: 'Tech & AI',
                  category: 'Technology',
                  icon: <Cpu className="w-3.5 h-3.5" />,
                  active: selectedCategory === 'Technology',
                },
                {
                  id: 'music',
                  label: 'Music & Arts',
                  category: 'Music & Arts',
                  icon: <Music className="w-3.5 h-3.5" />,
                  active: selectedCategory === 'Music & Arts',
                },
                {
                  id: 'workshops',
                  label: 'Workshops',
                  category: 'Workshops',
                  icon: <Wrench className="w-3.5 h-3.5" />,
                  active: selectedCategory === 'Workshops',
                },
                {
                  id: 'business',
                  label: 'Business',
                  category: 'Business',
                  icon: <Briefcase className="w-3.5 h-3.5" />,
                  active: selectedCategory === 'Business',
                },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSubTabClick(tab.category, tab.nearMe)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold whitespace-nowrap border-b-2 transition-all cursor-pointer ${
                    tab.active
                      ? 'border-coral-500 text-coral-600 font-bold'
                      : 'border-transparent text-navy-600 hover:text-navy-950 hover:border-cream-400'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              ))}
            </nav>

            <div className="hidden lg:flex items-center gap-4 text-xs font-semibold shrink-0">
              <Link
                to="/tenders"
                className={`inline-flex items-center gap-1.5 py-2 transition-colors ${
                  isActive('/tenders') ? 'text-coral-600 font-bold' : 'text-navy-600 hover:text-navy-950'
                }`}
              >
                <Briefcase className="w-3.5 h-3.5 text-coral-500" />
                <span>Open Tenders</span>
              </Link>
              <Link
                to="/vendors"
                className={`inline-flex items-center gap-1.5 py-2 transition-colors ${
                  location.pathname.startsWith('/vendors')
                    ? 'text-coral-600 font-bold'
                    : 'text-navy-600 hover:text-navy-950'
                }`}
              >
                <Building2 className="w-3.5 h-3.5 text-coral-500" />
                <span>Agencies</span>
              </Link>
              <Link
                to="/search"
                className={`inline-flex items-center gap-1.5 py-2 transition-colors ${
                  isActive('/search') ? 'text-coral-600 font-bold' : 'text-navy-600 hover:text-navy-950'
                }`}
              >
                <Compass className="w-3.5 h-3.5 text-coral-500" />
                <span>Explore All</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="sm:hidden border-t border-cream-300 px-4 py-4 space-y-3 bg-cream-50">
            <div className="space-y-1">
              <Link
                to="/"
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 rounded-xl text-sm font-semibold text-navy-900 hover:bg-cream-200"
              >
                Home Discovery
              </Link>
              <Link
                to="/search"
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 rounded-xl text-sm font-semibold text-navy-900 hover:bg-cream-200"
              >
                Explore All Events
              </Link>
              <Link
                to="/tenders"
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 rounded-xl text-sm font-semibold text-coral-600 hover:bg-cream-200"
              >
                Open Event Tenders
              </Link>
              <Link
                to="/vendors"
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 rounded-xl text-sm font-semibold text-navy-900 hover:bg-cream-200"
              >
                Verified Agencies
              </Link>
            </div>

            {isAuthenticated && user ? (
              <div className="pt-3 border-t border-cream-200 space-y-2">
                <Link
                  to="/profile"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-cream-100"
                >
                  <div className="w-7 h-7 rounded-full bg-navy-950 text-cream-50 flex items-center justify-center text-xs font-bold">
                    {user.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="text-xs">
                    <p className="font-bold text-navy-950">{user.name}</p>
                    <Badge variant="coral" size="sm">
                      {user.role.replace('_', ' ')}
                    </Badge>
                  </div>
                </Link>

                {user.role === 'organizer' && (
                  <Link
                    to="/organizer"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block px-3 py-2 rounded-xl text-sm font-semibold text-coral-600 hover:bg-cream-200"
                  >
                    Organizer Dashboard
                  </Link>
                )}
                {user.role === 'super_admin' && (
                  <Link
                    to="/admin"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block px-3 py-2 rounded-xl text-sm font-semibold text-purple-600 hover:bg-cream-200"
                  >
                    Super Admin Console
                  </Link>
                )}
                {user.role === 'staff' && (
                  <Link
                    to="/staff"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block px-3 py-2 rounded-xl text-sm font-semibold text-emerald-600 hover:bg-cream-200"
                  >
                    Staff Gate Scanner
                  </Link>
                )}
                {user.role === 'vendor' && (
                  <Link
                    to="/vendor/dashboard"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block px-3 py-2 rounded-xl text-sm font-semibold text-coral-600 hover:bg-cream-200"
                  >
                    Agency Hub & Bids
                  </Link>
                )}

                <div className="px-3 py-2.5 rounded-xl bg-cream-100 border border-cream-200 space-y-2">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-navy-500 flex items-center gap-1.5">
                    <Settings className="w-3 h-3 text-coral-500" />
                    Site Settings
                  </span>
                  <ThemeToggle variant="segmented" />
                </div>

                <button
                  onClick={() => {
                    handleLogout();
                    setMobileMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-sm font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              </div>
            ) : (
              <div className="pt-3 border-t border-cream-200 space-y-3">
                <div className="px-3 py-2.5 rounded-xl bg-cream-100 border border-cream-200 space-y-2">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-navy-500 flex items-center gap-1.5">
                    <Settings className="w-3 h-3 text-coral-500" />
                    Site Settings
                  </span>
                  <ThemeToggle variant="segmented" />
                </div>

                <Button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openAuthModal();
                  }}
                  variant="primary"
                  size="sm"
                  leftIcon={<UserIcon className="w-3.5 h-3.5" />}
                  className="w-full rounded-full"
                >
                  Sign In
                </Button>
              </div>
            )}
          </div>
        )}
      </header>

      {/* Main Content Outlet */}
      <main className="flex-1">
        <Outlet />
      </main>

      {/* ========================================================= */}
      {/* REDESIGNED FOOTER (Minimal Columns + Interactive QR Card) */}
      {/* ========================================================= */}
      <footer ref={footerRef} className="bg-chrome border-t border-chrome-border text-chrome-muted">
        <div className="w-full px-4 sm:px-6 lg:px-10 pt-12 pb-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 pb-10">
            {/* Brand + Community Icons */}
            <div className="lg:col-span-3 space-y-4">
              <Link to="/" className="inline-flex items-center gap-2.5">
                <img
                  src="/logo-icon.webp"
                  alt="Gatherly"
                  width={32}
                  height={32}
                  loading="lazy"
                  decoding="async"
                  className="w-8 h-8 rounded-xl object-contain border border-chrome-border"
                />
                <span className="text-lg font-black tracking-tight text-white">
                  Gatherly<span className="text-coral-500">.</span>
                </span>
              </Link>
              <p className="text-xs text-chrome-subtle-fg leading-relaxed max-w-xs">
                AI-powered live event discovery, zero-fee ticket checkout, and cryptographic QR gate entry.
              </p>
              <div className="flex items-center gap-2 pt-1">
                {[
                  { label: 'Explore Web', icon: <Globe className="w-3.5 h-3.5" />, to: '/search' },
                  { label: 'Near Me', icon: <Navigation className="w-3.5 h-3.5" />, to: '/search?nearMe=true' },
                  { label: 'Share Platform', icon: <Share2 className="w-3.5 h-3.5" />, to: '/' },
                  { label: 'Notifications', icon: <Mail className="w-3.5 h-3.5" />, to: '/notifications' },
                ].map((item) => (
                  <Link
                    key={item.label}
                    to={item.to}
                    aria-label={item.label}
                    title={item.label}
                    className="w-8 h-8 rounded-full bg-chrome-elevated border border-chrome-border flex items-center justify-center text-chrome-subtle-fg hover:text-white hover:border-coral-500 transition-colors"
                  >
                    {item.icon}
                  </Link>
                ))}
              </div>
            </div>

            {/* Discover Column */}
            <div className="lg:col-span-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-white mb-4">
                Discover
              </h2>
              <ul className="space-y-2.5 text-xs text-chrome-subtle-fg">
                <li>
                  <button
                    type="button"
                    onClick={() => handleSubTabClick('All', true)}
                    className="hover:text-coral-400 transition-colors cursor-pointer"
                  >
                    Events Near Me
                  </button>
                </li>
                <li>
                  <Link to="/search" className="hover:text-coral-400 transition-colors">
                    Explore All Events
                  </Link>
                </li>
                <li>
                  <Link to="/search?category=Technology" className="hover:text-coral-400 transition-colors">
                    Tech & Hackathons
                  </Link>
                </li>
                <li>
                  <Link to="/search?category=Music+%26+Arts" className="hover:text-coral-400 transition-colors">
                    Music & Live Arts
                  </Link>
                </li>
              </ul>
            </div>

            {/* Host & Ops Column */}
            <div className="lg:col-span-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-white mb-4">
                Host Events
              </h2>
              <ul className="space-y-2.5 text-xs text-chrome-subtle-fg">
                <li>
                  <Link to="/organizer/create-event" className="hover:text-coral-400 transition-colors">
                    List Your Event
                  </Link>
                </li>
                <li>
                  <Link to="/tenders" className="hover:text-coral-400 transition-colors">
                    Open Event Tenders
                  </Link>
                </li>
                <li>
                  <Link to="/vendors" className="hover:text-coral-400 transition-colors">
                    Verified Agencies
                  </Link>
                </li>
                <li>
                  <Link to="/organizer" className="hover:text-coral-400 transition-colors">
                    Organizer Console
                  </Link>
                </li>
                <li>
                  <Link to="/staff" className="hover:text-coral-400 transition-colors">
                    Gate QR Scanner
                  </Link>
                </li>
              </ul>
            </div>

            {/* Account & Trust Column */}
            <div className="lg:col-span-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-white mb-4">
                Account & Help
              </h2>
              <ul className="space-y-2.5 text-xs text-chrome-subtle-fg">
                <li>
                  <Link to="/my-tickets" className="hover:text-coral-400 transition-colors">
                    My Digital Tickets
                  </Link>
                </li>
                <li>
                  <Link to="/profile" className="hover:text-coral-400 transition-colors">
                    Account Profile
                  </Link>
                </li>
                <li>
                  <Link to="/notifications" className="hover:text-coral-400 transition-colors">
                    Notifications Feed
                  </Link>
                </li>
                <li>
                  <Link to="/admin" className="hover:text-coral-400 transition-colors">
                    Admin Governance
                  </Link>
                </li>
              </ul>
            </div>

            {/* Right Interactive Wallet Pass Card */}
            <div className="lg:col-span-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-white mb-4">
                Digital Ticket Wallet
              </h2>
              <Link
                to="/my-tickets"
                className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-chrome-elevated border border-chrome-border hover:border-coral-500/60 transition-colors group"
              >
                <div className="bg-white p-1.5 rounded-xl shrink-0 shadow-xs w-[70px] h-[70px] flex items-center justify-center">
                  {footerQrVisible ? (
                    <Suspense fallback={<div className="w-[58px] h-[58px] bg-cream-200 rounded" />}>
                      <LazyQRCodeSVG value={walletUrl} size={58} level="M" fgColor="#080D1A" bgColor="#ffffff" />
                    </Suspense>
                  ) : (
                    <div className="w-[58px] h-[58px] bg-cream-200 rounded" aria-hidden="true" />
                  )}
                </div>
                <div className="space-y-1 min-w-0">
                  <p className="text-xs font-bold text-white group-hover:text-coral-400 transition-colors">
                    Scan for Pass Wallet
                  </p>
                  <p className="text-[11px] text-chrome-subtle-fg leading-snug">
                    HMAC SHA-256 verified QR entry & offline wallet access
                  </p>
                </div>
              </Link>
            </div>
          </div>

          {/* Bottom Legal & Status Strip */}
          <div className="pt-6 border-t border-chrome-border space-y-2">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between text-xs text-chrome-subtle-fg gap-2">
              <p>© 2026 Gatherly Platform. All rights reserved.</p>
              <div className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-1.5 text-emerald-400 font-semibold">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  All Services Live
                </span>
                <Link to="/search" className="hover:text-white transition-colors">
                  Zero Convenience Fees
                </Link>
                <Link to="/login" className="hover:text-white transition-colors">
                  Platform Security
                </Link>
              </div>
            </div>
            <p className="text-[11px] text-chrome-dim leading-relaxed">
              Every ticket issued on Gatherly is backed by atomic capacity reservations, moderated event verification, and encrypted QR gate check-ins.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default PublicLayout;
