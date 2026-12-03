import React, { useState, useEffect } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { NotificationPopover } from '@/components/common/NotificationPopover';
import { Badge } from '@/components/ui/Badge';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import {
  LayoutDashboard,
  CalendarPlus,
  Sparkles,
  DollarSign,
  Users,
  BarChart3,
  ShieldCheck,
  UserCheck,
  FileText,
  QrCode,
  Calendar,
  LogOut,
  ChevronRight,
  ExternalLink,
  Bell,
  Home,
  Menu,
  X,
  User as UserIcon,
  Settings,
  Briefcase,
  Building2,
  Gavel,
} from 'lucide-react';

interface NavItem {
  label: string;
  description: string;
  href: string;
  icon: React.ReactNode;
}

export const DashboardLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const role = user?.role || 'organizer';

  const organizerNav: NavItem[] = [
    {
      label: 'Overview',
      description: 'Manage events, status & quick actions',
      href: '/organizer/dashboard',
      icon: <LayoutDashboard className="w-4 h-4" />,
    },
    {
      label: 'Create Event',
      description: 'Draft blueprints & ticket pricing',
      href: '/organizer/create-event',
      icon: <CalendarPlus className="w-4 h-4" />,
    },
    {
      label: 'Launch Tender',
      description: 'Float open RFPs & compare org bids',
      href: '/organizer/create-event?mode=tender',
      icon: <Briefcase className="w-4 h-4 text-coral-500" />,
    },
    {
      label: 'Tenders & Contracts',
      description: 'Track RFPs, Q&A & awarded deals',
      href: '/organizer/tenders',
      icon: <Gavel className="w-4 h-4" />,
    },
    {
      label: 'Verified Agencies',
      description: 'Scout vetted event suppliers & teams',
      href: '/vendors',
      icon: <Building2 className="w-4 h-4" />,
    },
    {
      label: 'Budget Tracker',
      description: 'Compare planned budget vs actual spend',
      href: '/organizer/budget',
      icon: <DollarSign className="w-4 h-4" />,
    },
    {
      label: 'Registrations',
      description: 'Attendee roster & operations board',
      href: '/organizer/registrations',
      icon: <Users className="w-4 h-4" />,
    },
    {
      label: 'Analytics',
      description: 'Turnout rate, revenue & reviews',
      href: '/organizer/analytics',
      icon: <BarChart3 className="w-4 h-4" />,
    },
  ];

  const adminNav: NavItem[] = [
    {
      label: 'Platform Overview',
      description: 'Global metrics & moderation status',
      href: '/admin/dashboard',
      icon: <LayoutDashboard className="w-4 h-4" />,
    },
    {
      label: 'Event Approvals',
      description: 'Review & publish submitted events',
      href: '/admin/approvals',
      icon: <ShieldCheck className="w-4 h-4 text-amber-500" />,
    },
    {
      label: 'User Management',
      description: 'Manage roles & account status',
      href: '/admin/users',
      icon: <UserCheck className="w-4 h-4" />,
    },
    {
      label: 'Audit & Reports',
      description: 'Compliance trail & CSV exports',
      href: '/admin/reports',
      icon: <FileText className="w-4 h-4" />,
    },
  ];

  const staffNav: NavItem[] = [
    {
      label: 'Assigned Events',
      description: 'Active gate shifts linked to you',
      href: '/staff/assigned-events',
      icon: <Calendar className="w-4 h-4" />,
    },
    {
      label: 'QR Scanner',
      description: 'Verify tickets & live entry count',
      href: '/staff/scanner',
      icon: <QrCode className="w-4 h-4 text-emerald-500" />,
    },
  ];

  const vendorNav: NavItem[] = [
    {
      label: 'Overview & Bids',
      description: 'Submitted bids, counters & contracts',
      href: '/vendor/dashboard',
      icon: <LayoutDashboard className="w-4 h-4" />,
    },
    {
      label: 'Open Tenders',
      description: 'Browse briefs & submit offers',
      href: '/vendor/tenders',
      icon: <Briefcase className="w-4 h-4 text-coral-500" />,
    },
    {
      label: 'Org Profile',
      description: 'Services, cities, GST & portfolio',
      href: '/vendor/profile',
      icon: <Building2 className="w-4 h-4" />,
    },
  ];

  const navItems =
    role === 'super_admin'
      ? adminNav
      : role === 'staff'
        ? staffNav
        : role === 'vendor'
          ? vendorNav
          : organizerNav;

  const isActive = (path: string) => {
    if (path === '/organizer/dashboard') {
      return location.pathname === '/organizer/dashboard' || location.pathname === '/organizer';
    }
    if (path === '/vendor/dashboard') {
      return location.pathname === '/vendor/dashboard' || location.pathname === '/vendor';
    }
    if (path === '/organizer/create-event?mode=tender') {
      return location.pathname === '/organizer/create-event' && location.search.includes('mode=tender');
    }
    if (path === '/organizer/create-event') {
      return (
        (location.pathname === '/organizer/create-event' || location.pathname === '/organizer/events/new') &&
        !location.search.includes('mode=tender')
      );
    }
    if (path === '/admin/dashboard') {
      return location.pathname === '/admin/dashboard' || location.pathname === '/admin';
    }
    if (path === '/staff/assigned-events') {
      return location.pathname === '/staff/assigned-events' || location.pathname === '/staff';
    }
    if (path === '/staff/scanner') {
      return (
        location.pathname === '/staff/scanner' ||
        location.pathname === '/staff/scan' ||
        location.pathname === '/staff/result' ||
        location.pathname.startsWith('/staff/scanner/')
      );
    }
    return location.pathname.startsWith(path);
  };

  const activeNavItem = navItems.find((item) => isActive(item.href));

  const roleSpotlight =
    role === 'super_admin'
      ? {
          title: 'Moderation Queue Ready',
          subtitle: 'Inspect & approve submitted events',
          href: '/admin/approvals',
          icon: <ShieldCheck className="w-4 h-4 text-coral-600 dark:text-coral-400" />,
        }
      : role === 'staff'
      ? {
          title: 'Launch Gate Scanner',
          subtitle: 'Check in attendees with live QR scan',
          href: '/staff/scanner',
          icon: <QrCode className="w-4 h-4 text-coral-600 dark:text-coral-400" />,
        }
      : role === 'vendor'
      ? {
          title: 'Browse Open Tenders',
          subtitle: 'Submit itemized offers for live events',
          href: '/vendor/tenders',
          icon: <Briefcase className="w-4 h-4 text-coral-600 dark:text-coral-400" />,
        }
      : {
          title: 'Launch a New Event',
          subtitle: 'Create events & invite tenders',
          href: '/organizer/create-event',
          icon: <Sparkles className="w-4 h-4 text-coral-600 dark:text-coral-400" />,
        };

  // Close drawer on route change and Escape key
  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  const handleLogout = async () => {
    setDrawerOpen(false);
    await logout();
    navigate('/', { replace: true, state: null });
  };

  return (
    <div className="min-h-screen flex flex-col bg-cream-100 text-navy-950 font-sans selection:bg-coral-500 selection:text-white">
      {/* ========================================================= */}
      {/* STICKY WORKSPACE HEADER BAR (Static Top Anchor)           */}
      {/* ========================================================= */}
      <header className="sticky top-0 z-30 h-16 bg-cream-50/95 backdrop-blur-md border-b border-cream-300 shadow-xs shrink-0">
        <div className="w-full h-full px-4 sm:px-6 lg:px-10 flex items-center justify-between gap-4">
          {/* Left: Gatherly Brand + Workspace Context */}
          <div className="flex items-center gap-3 min-w-0">
            <Link to="/" className="flex items-center gap-2.5 shrink-0 group">
              <img
                src="/logo-icon.webp"
                alt="Gatherly"
                width={32}
                height={32}
                decoding="async"
                className="w-8 h-8 rounded-xl object-contain shrink-0 shadow-xs border border-cream-300 transition-transform group-hover:scale-105"
              />
              <span className="text-base sm:text-lg font-black tracking-tight text-navy-950 whitespace-nowrap">
                Gatherly<span className="text-coral-500">.</span>
              </span>
            </Link>

            <div className="hidden sm:block h-5 w-px bg-cream-300 shrink-0" />

            <div className="flex items-center gap-2 min-w-0">
              <h2 className="text-xs sm:text-sm font-extrabold text-navy-950 capitalize tracking-tight truncate">
                {role.replace('_', ' ')} Workspace
              </h2>
              {activeNavItem && (
                <span className="hidden md:inline-flex items-center gap-1.5 text-xs font-semibold text-navy-500 truncate">
                  <span aria-hidden="true">/</span>
                  <span className="text-coral-600 dark:text-coral-400 font-bold truncate">
                    {activeNavItem.label}
                  </span>
                </span>
              )}
              <Badge variant="navy" size="sm" className="hidden lg:inline-flex ml-1">
                Live Session
              </Badge>
            </div>
          </div>

          {/* Right: Quick Utilities + Three-Line Menu Drawer Button */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <Link
              to="/"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-cream-300 text-xs font-semibold text-navy-800 hover:bg-cream-200 transition-colors"
            >
              <span>View Site</span>
              <ExternalLink className="w-3.5 h-3.5 text-navy-500" />
            </Link>

            <NotificationPopover />

            {/* Three-Line Workspace Drawer Trigger */}
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-expanded={drawerOpen}
              aria-controls="workspace-right-drawer"
              aria-label="Open workspace navigation drawer"
              className="inline-flex items-center gap-2.5 pl-1.5 pr-3 py-1.5 rounded-full bg-cream-100 border border-cream-300 hover:border-coral-500 hover:bg-cream-200/70 transition-all shadow-xs cursor-pointer"
            >
              <span className="w-7 h-7 rounded-full bg-navy-950 text-cream-50 flex items-center justify-center font-bold text-xs shrink-0">
                {user?.name?.charAt(0).toUpperCase() || 'U'}
              </span>
              <span className="hidden sm:inline text-xs font-bold text-navy-950 max-w-[100px] truncate">
                {user?.name?.split(' ')[0] || 'Menu'}
              </span>
              <Menu className="w-4 h-4 text-navy-800 shrink-0" />
            </button>
          </div>
        </div>
      </header>

      {/* ========================================================= */}
      {/* FULL-SCREEN MAIN OUTLET CANVAS                            */}
      {/* ========================================================= */}
      <main className="flex-1 w-full bg-cream-100 px-4 sm:px-6 lg:px-10 py-6 sm:py-8">
        <div className="w-full">
          <Outlet />
        </div>
      </main>

      {/* ========================================================= */}
      {/* VIEWPORT-LOCKED RIGHT SLIDE-OVER NAVIGATION DRAWER        */}
      {/* Fixed/static to viewport right edge regardless of scroll   */}
      {/* ========================================================= */}
      {/* Backdrop */}
      <div
        onClick={() => setDrawerOpen(false)}
        aria-hidden={!drawerOpen}
        className={`fixed inset-0 z-40 bg-chrome/65 backdrop-blur-xs transition-opacity duration-300 ${
          drawerOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      />

      {/* Right Slide-Over Panel */}
      <aside
        id="workspace-right-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Workspace navigation drawer"
        aria-hidden={!drawerOpen}
        className={`fixed inset-y-0 right-0 z-50 h-screen w-full max-w-[360px] bg-cream-50 border-l border-cream-300 shadow-2xl flex flex-col transition-transform duration-300 ease-out ${
          drawerOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* Pinned Top Identity Card */}
        <div className="shrink-0 p-5 border-b border-cream-200 bg-cream-50 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-navy-950 text-cream-50 flex items-center justify-center font-black text-base shadow-xs shrink-0">
              {user?.name?.charAt(0).toUpperCase() || 'U'}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-sm font-black text-navy-950 truncate">
                  {user?.name || 'Workspace User'}
                </p>
              </div>
              <p className="text-[11px] text-navy-500 truncate">{user?.email}</p>
              <div className="flex items-center gap-2.5 mt-1.5">
                <Badge variant="coral" size="sm" className="capitalize">
                  {role.replace('_', ' ')}
                </Badge>
                <Link
                  to="/profile"
                  className="inline-flex items-center gap-0.5 text-[11px] font-bold text-navy-700 hover:text-coral-600 transition-colors"
                >
                  <span>Edit Profile</span>
                  <ChevronRight className="w-3 h-3" />
                </Link>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close workspace navigation drawer"
            className="w-8 h-8 rounded-full bg-cream-200/80 hover:bg-cream-300 text-navy-800 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Highlight Banner Strip (Gatherly Warm Accent Card) */}
        <div className="shrink-0 px-4 pt-3.5">
          <Link
            to={roleSpotlight.href}
            className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-coral-50 dark:bg-coral-500/12 border border-coral-200 dark:border-coral-500/30 hover:border-coral-400 transition-colors group"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-cream-50 dark:bg-navy-900 border border-coral-200 dark:border-coral-500/30 flex items-center justify-center shrink-0">
                {roleSpotlight.icon}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-navy-950 truncate group-hover:text-coral-600 transition-colors">
                  {roleSpotlight.title}
                </p>
                <p className="text-[11px] text-navy-600 truncate">{roleSpotlight.subtitle}</p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-coral-500 shrink-0 group-hover:translate-x-0.5 transition-transform" />
          </Link>
        </div>

        {/* Scrollable Middle Navigation Sections */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
          {/* Group 1: Role-Scoped Workspace Sections */}
          <div className="space-y-1.5">
            <span className="px-2 text-[10px] font-extrabold uppercase tracking-widest text-navy-500 block">
              Workspace Menu
            </span>
            <nav aria-label="Workspace sections" className="space-y-1">
              {navItems.map((item) => {
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    to={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={`flex items-center justify-between gap-3 px-3 py-2.5 rounded-2xl transition-all group ${
                      active
                        ? 'bg-cream-200/80 border-l-3 border-coral-500 shadow-xs'
                        : 'hover:bg-cream-100 border-l-3 border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border transition-colors ${
                          active
                            ? 'bg-navy-950 text-coral-400 border-navy-900'
                            : 'bg-cream-100 text-navy-700 border-cream-300 group-hover:text-navy-950'
                        }`}
                      >
                        {item.icon}
                      </div>
                      <div className="min-w-0">
                        <p
                          className={`text-xs font-bold truncate ${
                            active ? 'text-navy-950' : 'text-navy-900 group-hover:text-navy-950'
                          }`}
                        >
                          {item.label}
                        </p>
                        <p className="text-[11px] text-navy-500 truncate">{item.description}</p>
                      </div>
                    </div>
                    <ChevronRight
                      className={`w-4 h-4 shrink-0 transition-transform ${
                        active
                          ? 'text-coral-500'
                          : 'text-navy-400 group-hover:text-navy-700 group-hover:translate-x-0.5'
                      }`}
                    />
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Group 2: Account & Portal */}
          <div className="space-y-1.5 pt-2 border-t border-cream-200">
            <span className="px-2 text-[10px] font-extrabold uppercase tracking-widest text-navy-500 block">
              Account & Portal
            </span>
            <div className="space-y-1">
              {[
                {
                  label: 'Notifications',
                  description: 'Approvals, system & shift alerts',
                  href: '/notifications',
                  icon: <Bell className="w-4 h-4" />,
                },
                {
                  label: 'Profile & Security',
                  description: 'Name, mobile number & password',
                  href: '/profile',
                  icon: <UserIcon className="w-4 h-4" />,
                },
                {
                  label: 'Public Discovery Portal',
                  description: 'Explore live events on Gatherly',
                  href: '/',
                  icon: <Home className="w-4 h-4" />,
                },
              ].map((link) => {
                const active = location.pathname === link.href;
                return (
                  <Link
                    key={link.href}
                    to={link.href}
                    className={`flex items-center justify-between gap-3 px-3 py-2.5 rounded-2xl transition-colors group ${
                      active ? 'bg-cream-200/80' : 'hover:bg-cream-100'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-xl bg-cream-100 border border-cream-300 text-navy-700 flex items-center justify-center shrink-0 group-hover:text-navy-950">
                        {link.icon}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-navy-900 group-hover:text-navy-950 truncate">
                          {link.label}
                        </p>
                        <p className="text-[11px] text-navy-500 truncate">{link.description}</p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-navy-400 group-hover:text-navy-700 group-hover:translate-x-0.5 transition-transform shrink-0" />
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Group 3: Site Settings (Theme Switcher) */}
          <div className="p-3.5 rounded-2xl bg-cream-100 border border-cream-300 space-y-2.5">
            <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest text-navy-500">
              <Settings className="w-3.5 h-3.5 text-coral-500" />
              <span>Site Settings</span>
            </div>
            <ThemeToggle variant="segmented" />
          </div>
        </div>

        {/* Pinned Bottom Sign Out Bar */}
        <div className="shrink-0 p-4 border-t border-cream-200 bg-cream-50">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-rose-300 dark:border-rose-500/40 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>
    </div>
  );
};

export default DashboardLayout;
