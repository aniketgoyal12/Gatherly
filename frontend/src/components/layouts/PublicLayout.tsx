import React, { useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import {
  Compass,
  Ticket,
  Bell,
  Menu,
  X,
  LayoutDashboard,
  Shield,
  QrCode,
  LogOut,
  Heart,
  ShieldCheck,
  Zap,
} from 'lucide-react';

export const PublicLayout: React.FC = () => {
  const { user, isAuthenticated, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isActive = (path: string) => location.pathname === path;

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div className="min-h-screen flex flex-col bg-cream-100 text-navy-950 font-sans selection:bg-coral-500 selection:text-white">
      {/* Fixed Dark Chrome Sticky Header Navbar */}
      <header className="sticky top-0 z-50 bg-chrome/95 backdrop-blur-md border-b border-chrome-border text-chrome-fg shadow-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Brand Logo */}
            <div className="flex items-center gap-8">
              <Link to="/" className="flex items-center gap-2.5 group">
                <img
                  src="/logo.png"
                  alt="Gatherly Logo"
                  className="h-9 w-auto object-contain rounded-xl bg-[#FDFBF7] px-2.5 py-1 transition-transform group-hover:scale-102"
                />
              </Link>

              {/* Navigation Links (Desktop) */}
              <nav className="hidden md:flex items-center gap-1">
                <Link
                  to="/"
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                    isActive('/')
                      ? 'bg-chrome-elevated text-white shadow-xs'
                      : 'text-chrome-muted hover:text-white hover:bg-chrome-elevated/60'
                  }`}
                >
                  Home
                </Link>
                <Link
                  to="/events"
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                    isActive('/search')
                      ? 'bg-chrome-elevated text-white shadow-xs'
                      : 'text-chrome-muted hover:text-white hover:bg-chrome-elevated/60'
                  }`}
                >
                  <Compass className="w-3.5 h-3.5 text-coral-400" />
                  <span>Discover</span>
                </Link>
                <Link
                  to="/my-tickets"
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                    isActive('/my-tickets')
                      ? 'bg-chrome-elevated text-white shadow-xs'
                      : 'text-chrome-muted hover:text-white hover:bg-chrome-elevated/60'
                  }`}
                >
                  <Ticket className="w-3.5 h-3.5 text-chrome-muted" />
                  <span>My Tickets</span>
                </Link>
              </nav>
            </div>

            {/* Right Controls: Role Portal, Theme Toggle, Notification Bell, User Auth */}
            <div className="hidden lg:flex items-center gap-3">
              {/* Role-Specific Portal Button */}
              {isAuthenticated && user && (
                <>
                  {user.role === 'organizer' && (
                    <Button
                      to="/organizer/dashboard"
                      variant="navy"
                      size="sm"
                      className="bg-chrome-elevated hover:bg-chrome-subtle text-chrome-fg border-chrome-hover text-xs focus:ring-offset-chrome"
                      leftIcon={<LayoutDashboard className="w-3.5 h-3.5 text-coral-400" />}
                    >
                      Organizer Dashboard
                    </Button>
                  )}
                  {user.role === 'super_admin' && (
                    <Button
                      to="/admin/dashboard"
                      variant="navy"
                      size="sm"
                      className="bg-chrome-elevated hover:bg-chrome-subtle text-chrome-fg border-chrome-hover text-xs focus:ring-offset-chrome"
                      leftIcon={<Shield className="w-3.5 h-3.5 text-purple-400" />}
                    >
                      Super Admin Console
                    </Button>
                  )}
                  {user.role === 'staff' && (
                    <Button
                      to="/staff/scanner"
                      variant="navy"
                      size="sm"
                      className="bg-chrome-elevated hover:bg-chrome-subtle text-chrome-fg border-chrome-hover text-xs focus:ring-offset-chrome"
                      leftIcon={<QrCode className="w-3.5 h-3.5 text-emerald-400" />}
                    >
                      Gate Scanner
                    </Button>
                  )}
                </>
              )}

              <ThemeToggle variant="chrome" />

              {/* Notification Bell */}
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

              {/* Auth Profile / Login */}
              {isAuthenticated && user ? (
                <div className="flex items-center gap-3">
                  <Link to="/profile" className="flex items-center gap-2 hover:opacity-90 transition-opacity cursor-pointer">
                    <div className="w-8 h-8 rounded-full bg-chrome-subtle border border-chrome-hover flex items-center justify-center text-xs font-bold text-chrome-fg overflow-hidden">
                      {user.avatar ? (
                        <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
                      ) : (
                        user.name.charAt(0).toUpperCase()
                      )}
                    </div>
                    <div className="text-left text-xs leading-tight">
                      <p className="font-bold text-white truncate max-w-[120px]">{user.name}</p>
                      <span className="text-[10px] text-chrome-subtle-fg capitalize block">
                        {user.role.replace('_', ' ')}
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
              ) : (
                <div className="flex items-center gap-2">
                  <Button
                    to="/login"
                    variant="outline"
                    size="sm"
                    className="border-chrome-hover text-chrome-fg hover:bg-chrome-elevated focus:ring-offset-chrome"
                  >
                    Sign In
                  </Button>
                  <Button to="/register" variant="primary" size="sm" className="focus:ring-offset-chrome">
                    Get Started
                  </Button>
                </div>
              )}
            </div>

            {/* Mobile Hamburger Button */}
            <div className="flex lg:hidden items-center gap-2">
              <ThemeToggle variant="chrome" />
              <Link to="/notifications" className="p-2 text-chrome-muted hover:text-white" aria-label="Notifications">
                <Bell className="w-4 h-4" />
              </Link>
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="p-2 rounded-xl text-chrome-muted hover:bg-chrome-elevated transition-colors cursor-pointer"
                aria-label="Toggle mobile navigation"
                aria-expanded={mobileMenuOpen}
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-chrome-border px-4 pt-3 pb-6 space-y-3 bg-chrome/98 animate-in slide-in-from-top-2 duration-150">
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
                to="/events"
                onClick={() => setMobileMenuOpen(false)}
                aria-current={isActive('/search') ? 'page' : undefined}
                className={`block px-3 py-2 rounded-xl text-sm font-semibold ${
                  isActive('/search') ? 'bg-chrome-elevated text-white' : 'text-chrome-muted hover:bg-chrome-elevated'
                }`}
              >
                Discover Events
              </Link>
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
            </div>

            {isAuthenticated && user ? (
              <div className="pt-3 border-t border-chrome-border space-y-2">
                <div className="flex items-center gap-2.5 px-3 py-1">
                  <div className="w-7 h-7 rounded-full bg-chrome-subtle flex items-center justify-center text-xs font-bold text-chrome-fg">
                    {user.name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <p className="text-xs font-bold text-white">{user.name}</p>
                    <Badge variant="coral" size="sm">
                      {user.role.replace('_', ' ')}
                    </Badge>
                  </div>
                </div>

                {user.role === 'organizer' && (
                  <Link
                    to="/organizer"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block px-3 py-2 rounded-xl text-sm font-semibold text-coral-400 hover:bg-chrome-elevated"
                  >
                    Organizer Dashboard
                  </Link>
                )}
                {user.role === 'super_admin' && (
                  <Link
                    to="/admin"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block px-3 py-2 rounded-xl text-sm font-semibold text-purple-400 hover:bg-chrome-elevated"
                  >
                    Super Admin Console
                  </Link>
                )}
                {user.role === 'staff' && (
                  <Link
                    to="/staff/scan"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block px-3 py-2 rounded-xl text-sm font-semibold text-emerald-400 hover:bg-chrome-elevated"
                  >
                    Staff Gate Scanner
                  </Link>
                )}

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
            ) : (
              <div className="pt-3 border-t border-chrome-border flex gap-2">
                <Button
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  variant="outline"
                  size="sm"
                  className="flex-1 w-full border-chrome-hover text-chrome-fg hover:bg-chrome-elevated"
                >
                  Sign In
                </Button>
                <Button
                  to="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  variant="primary"
                  size="sm"
                  className="flex-1 w-full"
                >
                  Register
                </Button>
              </div>
            )}

            <div className="pt-3 border-t border-chrome-border flex items-center justify-between px-3">
              <span className="text-xs font-semibold text-chrome-subtle-fg">Appearance</span>
              <ThemeToggle variant="chrome" showLabel />
            </div>
          </div>
        )}
      </header>

      {/* Main Outlet for Public Views */}
      <main className="flex-1">
        <Outlet />
      </main>

      {/* Fixed Dark Chrome Footer */}
      <footer className="bg-chrome border-t border-chrome-border text-chrome-muted py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
            {/* Brand column */}
            <div className="space-y-3">
              <img
                src="/logo.png"
                alt="Gatherly"
                className="h-8 w-auto object-contain rounded-xl bg-[#FDFBF7] px-2.5 py-1"
              />
              <p className="text-xs text-chrome-subtle-fg leading-relaxed max-w-sm">
                AI-Powered Event Planning and Management Platform. End-to-end event lifecycle coordination,
                cryptographic QR ticketing, and real-time gate validation.
              </p>
              <div className="flex items-center gap-2 text-xs text-emerald-400 pt-1">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>MERN + FastAPI Architecture Live</span>
              </div>
            </div>

            {/* Attendee Links */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-chrome-fg mb-3">
                Attendee Portal
              </h4>
              <ul className="space-y-2 text-xs text-chrome-subtle-fg">
                <li>
                  <Link to="/events" className="hover:text-coral-400 transition-colors">
                    Explore Hackathons & Summits
                  </Link>
                </li>
                <li>
                  <Link to="/my-tickets" className="hover:text-coral-400 transition-colors">
                    My Tickets & Dynamic QR
                  </Link>
                </li>
                <li>
                  <Link to="/notifications" className="hover:text-coral-400 transition-colors">
                    Notifications Feed
                  </Link>
                </li>
              </ul>
            </div>

            {/* Organizer & Admin Portals */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-chrome-fg mb-3">
                Role Workspaces
              </h4>
              <ul className="space-y-2 text-xs text-chrome-subtle-fg">
                <li>
                  <Link to="/organizer" className="hover:text-coral-400 transition-colors">
                    Organizer Dashboard
                  </Link>
                </li>
                <li>
                  <Link to="/organizer/events/new" className="hover:text-coral-400 transition-colors">
                    Create New Event
                  </Link>
                </li>
                <li>
                  <Link to="/admin" className="hover:text-coral-400 transition-colors">
                    Super Admin Console
                  </Link>
                </li>
                <li>
                  <Link to="/staff/scan" className="hover:text-coral-400 transition-colors">
                    Gate Check-in Station
                  </Link>
                </li>
              </ul>
            </div>

            {/* Technical & Security Details */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-chrome-fg mb-3">
                Security & Platform
              </h4>
              <div className="space-y-2 text-xs text-chrome-subtle-fg">
                <div className="flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>SHA-256 Hashed Ticket Verification</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Zap className="w-4 h-4 text-coral-400 shrink-0" />
                  <span>FastAPI AI Blueprint Engine</span>
                </div>
                <p className="text-[11px] text-chrome-dim pt-1">
                  Engineered for College Major Project · Strict 60:30:10 Design Standard.
                </p>
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-chrome-border/80 flex flex-col sm:flex-row items-center justify-between text-xs text-chrome-subtle-fg gap-3">
            <p>© 2026 Gatherly Platform. All rights reserved.</p>
            <div className="flex items-center gap-1">
              <span>Built with</span>
              <Heart className="w-3.5 h-3.5 text-coral-500 fill-coral-500" />
              <span>for Full-Stack Major Project</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default PublicLayout;
