import React, { useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { getDefaultHomeForRole } from '@/utils/roleRouting';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import {
  Compass,
  Ticket,
  LayoutDashboard,
  Bell,
  LogOut,
  Menu,
  X,
  Heart,
} from 'lucide-react';

export const AttendeeLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isActive = (path: string) => location.pathname === path;
  const isAttendee = !user || user.role === 'attendee';
  const roleWorkspaceHref = user ? getDefaultHomeForRole(user.role) : '/';
  const roleWorkspaceLabel =
    user?.role === 'organizer'
      ? 'Organizer Hub'
      : user?.role === 'super_admin'
      ? 'Admin Console'
      : user?.role === 'staff'
      ? 'Staff Station'
      : 'My Tickets';

  const handleLogout = async () => {
    await logout();
    navigate('/', { replace: true, state: null });
  };

  return (
    <div className="min-h-screen flex flex-col bg-cream-100 text-navy-950 font-sans selection:bg-coral-500 selection:text-white">
      {/* Fixed Dark Chrome Sticky Navbar */}
      <header className="sticky top-0 z-50 bg-chrome/95 backdrop-blur-md border-b border-chrome-border text-chrome-fg shadow-md">
        <div className="w-full px-4 sm:px-6 lg:px-10">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-8">
              <Link to="/" className="flex items-center gap-2.5 group">
                <img
                  src="/logo-icon.webp"
                  alt="Gatherly"
                  width={32}
                  height={32}
                  decoding="async"
                  className="w-8 h-8 rounded-xl object-contain shrink-0 shadow-xs border border-chrome-border"
                />
                <span className="text-base font-extrabold tracking-tight text-white whitespace-nowrap">
                  Gatherly<span className="text-coral-500">.</span>
                </span>
              </Link>

              <nav className="hidden md:flex items-center gap-1">
                <Link
                  to="/"
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                    isActive('/') ? 'bg-chrome-elevated text-white shadow-xs' : 'text-chrome-muted hover:text-white hover:bg-chrome-elevated/60'
                  }`}
                >
                  Home
                </Link>
                <Link
                  to="/search"
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                    isActive('/search') || isActive('/events') ? 'bg-chrome-elevated text-white shadow-xs' : 'text-chrome-muted hover:text-white hover:bg-chrome-elevated/60'
                  }`}
                >
                  <Compass className="w-3.5 h-3.5 text-coral-400" />
                  <span>Discover</span>
                </Link>
                {isAttendee ? (
                  <Link
                    to="/my-tickets"
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                      isActive('/my-tickets') ? 'bg-chrome-elevated text-white shadow-xs' : 'text-chrome-muted hover:text-white hover:bg-chrome-elevated/60'
                    }`}
                  >
                    <Ticket className="w-3.5 h-3.5 text-coral-400" />
                    <span>My Tickets</span>
                  </Link>
                ) : (
                  <Link
                    to={roleWorkspaceHref}
                    className="px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors text-chrome-muted hover:text-white hover:bg-chrome-elevated/60"
                  >
                    <LayoutDashboard className="w-3.5 h-3.5 text-coral-400" />
                    <span>{roleWorkspaceLabel}</span>
                  </Link>
                )}
              </nav>
            </div>

            <div className="hidden lg:flex items-center gap-3">
              <ThemeToggle variant="chrome" />

              <Link
                to="/notifications"
                className="relative p-2 rounded-xl text-chrome-muted hover:text-white hover:bg-chrome-elevated transition-colors"
                title="Notifications"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-coral-500 animate-pulse" />
              </Link>

              <div className="h-5 w-px bg-chrome-border" />

              <Link to="/profile" className="flex items-center gap-2 hover:opacity-90 transition-opacity">
                <div className="w-8 h-8 rounded-full bg-chrome-subtle border border-chrome-hover flex items-center justify-center text-xs font-bold text-chrome-fg">
                  {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
                </div>
                <div className="text-left text-xs leading-tight">
                  <p className="font-bold text-white truncate max-w-[120px]">{user?.name}</p>
                  <span className="text-[10px] text-coral-400 font-semibold block capitalize">
                    {user?.role?.replace('_', ' ')}
                  </span>
                </div>
              </Link>

              <button
                onClick={handleLogout}
                className="p-1.5 rounded-lg text-chrome-subtle-fg hover:text-rose-400 hover:bg-chrome-elevated transition-colors cursor-pointer"
                title="Log out"
                aria-label="Log out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>

            <div className="flex lg:hidden items-center gap-2">
              <ThemeToggle variant="chrome" />
              <Link to="/notifications" className="p-2 text-chrome-muted hover:text-white" aria-label="Notifications">
                <Bell className="w-4 h-4" />
              </Link>
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="p-2 rounded-xl text-chrome-muted hover:bg-chrome-elevated transition-colors cursor-pointer"
                aria-label="Toggle navigation"
                aria-expanded={mobileMenuOpen}
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-chrome-border px-4 pt-3 pb-6 space-y-3 bg-chrome/98">
            <div className="space-y-1">
              <Link
                to="/"
                onClick={() => setMobileMenuOpen(false)}
                aria-current={isActive('/') ? 'page' : undefined}
                className={`block px-3 py-2 rounded-xl text-sm font-semibold ${
                  isActive('/') ? 'bg-chrome-elevated text-white' : 'text-chrome-muted hover:bg-chrome-elevated'
                }`}
              >
                Home
              </Link>
              <Link
                to="/search"
                onClick={() => setMobileMenuOpen(false)}
                aria-current={isActive('/search') || isActive('/events') ? 'page' : undefined}
                className={`block px-3 py-2 rounded-xl text-sm font-semibold ${
                  isActive('/search') || isActive('/events')
                    ? 'bg-chrome-elevated text-white'
                    : 'text-chrome-muted hover:bg-chrome-elevated'
                }`}
              >
                Discover Events
              </Link>
              {isAttendee ? (
                <Link
                  to="/my-tickets"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-current={isActive('/my-tickets') ? 'page' : undefined}
                  className={`block px-3 py-2 rounded-xl text-sm font-semibold ${
                    isActive('/my-tickets') ? 'bg-chrome-elevated text-white' : 'text-chrome-muted hover:bg-chrome-elevated'
                  }`}
                >
                  My Tickets
                </Link>
              ) : (
                <Link
                  to={roleWorkspaceHref}
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 rounded-xl text-sm font-semibold text-coral-400 hover:bg-chrome-elevated"
                >
                  {roleWorkspaceLabel}
                </Link>
              )}
              <Link
                to="/profile"
                onClick={() => setMobileMenuOpen(false)}
                aria-current={isActive('/profile') ? 'page' : undefined}
                className={`block px-3 py-2 rounded-xl text-sm font-semibold ${
                  isActive('/profile') ? 'bg-chrome-elevated text-white' : 'text-chrome-muted hover:bg-chrome-elevated'
                }`}
              >
                My Profile
              </Link>
            </div>

            <div className="pt-3 border-t border-chrome-border space-y-2">
              <div className="flex items-center justify-between px-3 py-1">
                <span className="text-xs font-semibold text-chrome-subtle-fg">Appearance</span>
                <ThemeToggle variant="chrome" showLabel />
              </div>

              <button
                onClick={() => {
                  handleLogout();
                  setMobileMenuOpen(false);
                }}
                className="w-full text-left px-3 py-2 rounded-xl text-sm font-semibold text-rose-400 hover:bg-chrome-elevated flex items-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main Outlet */}
      <main className="flex-1">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="bg-chrome border-t border-chrome-border text-chrome-muted py-6 text-center text-xs">
        <div className="w-full px-4 sm:px-6 lg:px-10 flex flex-col sm:flex-row items-center justify-between gap-2 text-chrome-subtle-fg">
          <p>© 2026 Gatherly Platform. All rights reserved.</p>
          <div className="flex items-center gap-1">
            <span>Built with</span>
            <Heart className="w-3.5 h-3.5 text-coral-500 fill-coral-500" />
            <span>for Full-Stack Major Project</span>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default AttendeeLayout;
