import React, { useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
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
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Bell,
  Home,
  Menu,
  X,
} from 'lucide-react';

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
}

export const DashboardLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const role = user?.role || 'organizer';

  // Role-Specific Navigation Definitions matching User's 19-screen map
  const organizerNav: NavItem[] = [
    { label: 'Overview', href: '/organizer/dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { label: 'Create Event', href: '/organizer/create-event', icon: <CalendarPlus className="w-4 h-4" /> },
    { label: 'AI Planner', href: '/organizer/ai-planner', icon: <Sparkles className="w-4 h-4 text-coral-400" /> },
    { label: 'Budget Tracker', href: '/organizer/budget', icon: <DollarSign className="w-4 h-4" /> },
    { label: 'Registrations', href: '/organizer/registrations', icon: <Users className="w-4 h-4" /> },
    { label: 'Analytics', href: '/organizer/analytics', icon: <BarChart3 className="w-4 h-4" /> },
  ];

  const adminNav: NavItem[] = [
    { label: 'Platform Overview', href: '/admin/dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { label: 'Event Approvals', href: '/admin/approvals', icon: <ShieldCheck className="w-4 h-4 text-amber-400" /> },
    { label: 'User Management', href: '/admin/users', icon: <UserCheck className="w-4 h-4" /> },
    { label: 'Audit & Reports', href: '/admin/reports', icon: <FileText className="w-4 h-4" /> },
  ];

  const staffNav: NavItem[] = [
    { label: 'Assigned Events', href: '/staff/assigned-events', icon: <Calendar className="w-4 h-4" /> },
    { label: 'QR Scanner', href: '/staff/scanner', icon: <QrCode className="w-4 h-4 text-emerald-400" /> },
  ];

  const navItems =
    role === 'super_admin' ? adminNav : role === 'staff' ? staffNav : organizerNav;

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const isActive = (path: string) => {
    if (path === '/organizer/dashboard') {
      return location.pathname === '/organizer/dashboard' || location.pathname === '/organizer';
    }
    if (path === '/organizer/create-event') {
      return location.pathname === '/organizer/create-event' || location.pathname === '/organizer/events/new';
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
        location.pathname === '/staff/result'
      );
    }
    return location.pathname.startsWith(path);
  };

  return (
    <div className="min-h-screen flex bg-cream-100 text-navy-950 font-sans selection:bg-coral-500 selection:text-white">
      {/* Mobile Drawer Backdrop */}
      {mobileDrawerOpen && (
        <div
          className="fixed inset-0 z-40 bg-chrome/70 backdrop-blur-xs md:hidden"
          onClick={() => setMobileDrawerOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Fixed Dark Chrome Collapsible Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 md:static bg-chrome border-r border-chrome-border text-chrome-fg flex flex-col justify-between transition-all duration-300 z-50 shrink-0 ${
          collapsed ? 'w-20' : 'w-64'
        } ${mobileDrawerOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}
      >
        <div>
          {/* Sidebar Brand Header */}
          <div className="h-16 flex items-center justify-between px-4 border-b border-chrome-border">
            <Link to="/" className="flex items-center gap-2.5 overflow-hidden">
              <img
                src="/logo-icon.png"
                alt="Gatherly"
                className="w-8 h-8 rounded-xl object-contain shrink-0 shadow-xs border border-chrome-border"
              />
              {!collapsed && (
                <span className="text-base font-extrabold tracking-tight text-white whitespace-nowrap">
                  Gatherly<span className="text-coral-500">.</span>
                </span>
              )}
            </Link>

            <button
              onClick={() => setCollapsed(!collapsed)}
              className="hidden md:inline-flex p-1 rounded-lg text-chrome-subtle-fg hover:text-white hover:bg-chrome-elevated transition-colors cursor-pointer"
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>

            <button
              onClick={() => setMobileDrawerOpen(false)}
              className="md:hidden p-1 rounded-lg text-chrome-subtle-fg hover:text-white hover:bg-chrome-elevated transition-colors cursor-pointer"
              aria-label="Close sidebar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* User Role Card */}
          <div className="p-3 border-b border-chrome-border/80">
            <div className="p-2 rounded-xl bg-chrome-elevated/80 border border-chrome-border flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-chrome-subtle border border-chrome-hover flex items-center justify-center font-bold text-xs text-white shrink-0">
                {user?.name?.charAt(0).toUpperCase() || 'U'}
              </div>
              {!collapsed && (
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-white truncate">{user?.name || 'Workspace'}</p>
                  <span className="text-[10px] text-coral-400 uppercase tracking-wider font-semibold block capitalize">
                    {role.replace('_', ' ')}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="p-2 space-y-1">
            {navItems.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  to={item.href}
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all group ${
                    active
                      ? 'bg-chrome-elevated text-white shadow-xs border-l-3 border-coral-500'
                      : 'text-chrome-muted hover:text-white hover:bg-chrome-elevated/60'
                  }`}
                  title={collapsed ? item.label : undefined}
                >
                  <span className={`shrink-0 ${active ? 'text-coral-400' : 'text-chrome-subtle-fg group-hover:text-white'}`}>
                    {item.icon}
                  </span>
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer Controls */}
        <div className="p-3 border-t border-chrome-border space-y-1.5">
          <div className={`flex ${collapsed ? 'justify-center' : 'px-1'}`}>
            <ThemeToggle variant="chrome" showLabel={!collapsed} className={collapsed ? '' : 'w-full justify-start'} />
          </div>

          <Link
            to="/"
            onClick={() => setMobileDrawerOpen(false)}
            className="flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-chrome-muted hover:text-white hover:bg-chrome-elevated transition-colors"
            title="Return to Public Site"
          >
            <Home className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Public Portal</span>}
          </Link>

          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-rose-400 hover:text-rose-300 hover:bg-chrome-elevated transition-colors cursor-pointer"
            title="Log out"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Header Bar (Theme-adaptive surface) */}
        <header className="h-16 bg-cream-50 border-b border-cream-300 flex items-center justify-between px-4 sm:px-6 shrink-0 shadow-xs">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="md:hidden p-2 rounded-xl text-navy-700 hover:bg-cream-200 transition-colors cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h2 className="text-sm sm:text-base font-extrabold text-navy-950 capitalize tracking-tight truncate">
              {role.replace('_', ' ')} Workspace
            </h2>
            <Badge variant="navy" size="sm" className="hidden sm:inline-flex">
              Live Session
            </Badge>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <ThemeToggle variant="surface" />

            <Link
              to="/notifications"
              className="p-2 rounded-xl text-navy-600 hover:text-navy-950 hover:bg-cream-200 transition-colors relative"
              title="Notifications"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-coral-500" />
            </Link>

            <Link
              to="/"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-cream-300 text-xs font-semibold text-navy-800 hover:bg-cream-200 transition-colors"
            >
              <span>View Site</span>
              <ExternalLink className="w-3.5 h-3.5 text-navy-500" />
            </Link>
          </div>
        </header>

        {/* Dynamic Outlet Canvas */}
        <main className="flex-1 bg-cream-100 p-6 sm:p-8 overflow-y-auto">
          <div className="max-w-7xl mx-auto">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};

export default DashboardLayout;
