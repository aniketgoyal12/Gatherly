import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from '@/context/ThemeContext';
import { ToastProvider } from '@/context/ToastContext';
import { ConfirmProvider } from '@/context/ConfirmContext';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { LocationProvider } from '@/context/LocationContext';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { PublicLayout } from '@/components/layouts/PublicLayout';

// Eager initial discovery route so `/` paints with zero lazy waterfall
import { HomeDiscovery } from '@/pages/attendee/HomeDiscovery';
import { NotFound } from '@/pages/common/NotFound';

// Lazy-loaded layouts & modal
const AttendeeLayout = lazy(() => import('@/components/layouts/AttendeeLayout'));
const DashboardLayout = lazy(() => import('@/components/layouts/DashboardLayout'));
const AuthModal = lazy(() => import('@/components/auth/AuthModal'));

// Lazy-loaded Common / Auth Screens
const LoginRegister = lazy(() => import('@/pages/common/LoginRegister'));
const ForgotPassword = lazy(() => import('@/pages/common/ForgotPassword'));
const ResetPassword = lazy(() => import('@/pages/common/ResetPassword'));
const VerifyEmail = lazy(() => import('@/pages/common/VerifyEmail'));
const UniversalProfile = lazy(() => import('@/pages/common/UniversalProfile'));
const NotificationsCenter = lazy(() => import('@/pages/common/NotificationsCenter'));
const Forbidden = lazy(() => import('@/pages/common/Forbidden'));

// Lazy-loaded Attendee Screens
const SearchResults = lazy(() => import('@/pages/attendee/SearchResults'));
const EventDetails = lazy(() => import('@/pages/attendee/EventDetails'));
const CheckoutBooking = lazy(() => import('@/pages/attendee/CheckoutBooking'));
const MyTickets = lazy(() => import('@/pages/attendee/MyTickets'));
const PaymentSuccess = lazy(() => import('@/pages/attendee/PaymentSuccess'));
const PaymentFailure = lazy(() => import('@/pages/attendee/PaymentFailure'));

// Lazy-loaded Organizer Screens
const OrganizerDashboard = lazy(() => import('@/pages/organizer/OrganizerDashboard'));
const CreateEvent = lazy(() => import('@/pages/organizer/CreateEvent'));
const EditEvent = lazy(() => import('@/pages/organizer/EditEvent'));
const EventStaffAssignment = lazy(() => import('@/pages/organizer/EventStaffAssignment'));
const BudgetManagement = lazy(() => import('@/pages/organizer/BudgetManagement'));
const RegistrationsMgmt = lazy(() => import('@/pages/organizer/RegistrationsMgmt'));
const EventAnalytics = lazy(() => import('@/pages/organizer/EventAnalytics'));
const ManageTenderBids = lazy(() => import('@/pages/organizer/ManageTenderBids'));
const OrganizerTendersHub = lazy(() => import('@/pages/organizer/OrganizerTendersHub'));

// Lazy-loaded Vendor / Organisation Screens
const VendorDashboard = lazy(() => import('@/pages/vendor/VendorDashboard'));
const VendorOnboarding = lazy(() => import('@/pages/vendor/VendorOnboarding'));
const OpenTendersBoard = lazy(() => import('@/pages/vendor/OpenTendersBoard'));
const TenderDetailAndBid = lazy(() => import('@/pages/vendor/TenderDetailAndBid'));
const VendorDirectory = lazy(() => import('@/pages/vendor/VendorDirectory'));
const VendorPublicProfile = lazy(() => import('@/pages/vendor/VendorPublicProfile'));

// Lazy-loaded Super Admin Screens
const AdminDashboard = lazy(() => import('@/pages/admin/AdminDashboard'));
const EventApprovalQueue = lazy(() => import('@/pages/admin/EventApprovalQueue'));
const UserManagement = lazy(() => import('@/pages/admin/UserManagement'));
const ReportsAnalytics = lazy(() => import('@/pages/admin/ReportsAnalytics'));

// Lazy-loaded Staff Gate Station Screens
const AssignedEvents = lazy(() => import('@/pages/staff/AssignedEvents'));
const QrScanner = lazy(() => import('@/pages/staff/QrScanner'));
const CheckInResult = lazy(() => import('@/pages/staff/CheckInResult'));

const RouteLoader: React.FC = () => (
  <div className="min-h-[60vh] flex items-center justify-center p-6">
    <div className="w-9 h-9 border-3 border-coral-500 border-t-transparent rounded-full animate-spin" />
  </div>
);

const GlobalAuthModalPortal: React.FC = () => {
  const { authModalOpen } = useAuth();
  if (!authModalOpen) return null;
  return (
    <Suspense fallback={null}>
      <AuthModal />
    </Suspense>
  );
};

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <ToastProvider>
        <ConfirmProvider>
          <BrowserRouter>
            <AuthProvider>
              <LocationProvider>
            <Suspense fallback={<RouteLoader />}>
              <Routes>
                {/* ========================================================= */}
                {/* 1. PUBLIC SCREENS (Wrapped with PublicLayout)             */}
                {/* ========================================================= */}
                <Route element={<PublicLayout />}>
                  {/* Screen S-01: Home Discovery */}
                  <Route path="/" element={<HomeDiscovery />} />

                  {/* Screen S-02: Search & Filter (and alias /events -> /search) */}
                  <Route path="/search" element={<SearchResults />} />
                  <Route path="/events" element={<Navigate to="/search" replace />} />

                  {/* Screen S-03: Event Details */}
                  <Route path="/events/:id" element={<EventDetails />} />

                  {/* Open Tenders & Verified Agencies Marketplace */}
                  <Route path="/tenders" element={<OpenTendersBoard />} />
                  <Route path="/tenders/:id" element={<TenderDetailAndBid />} />
                  <Route path="/vendors" element={<VendorDirectory />} />
                  <Route path="/vendors/:id" element={<VendorPublicProfile />} />

                  {/* Screen S-20: Login & Register */}
                  <Route path="/login" element={<LoginRegister initialTab="login" />} />
                  <Route path="/register" element={<LoginRegister initialTab="register" />} />

                  {/* Screen S-22: Forgot Password */}
                  <Route path="/forgot-password" element={<ForgotPassword />} />

                  {/* Screen S-23: Reset Password */}
                  <Route path="/reset-password/:token" element={<ResetPassword />} />

                  {/* Screen S-24: Verify Email */}
                  <Route path="/verify-email/:token" element={<VerifyEmail />} />

                  {/* Screen S-30: 403 Forbidden */}
                  <Route path="/403" element={<Forbidden />} />

                  {/* Screen S-31: 404 Not Found */}
                  <Route path="/404" element={<NotFound />} />
                </Route>

                {/* ========================================================= */}
                {/* 2. PROTECTED ATTENDEE MODULE (Wrapped with AttendeeLayout)*/}
                {/* ========================================================= */}
                <Route
                  element={
                    <ProtectedRoute allowedRoles={['attendee', 'organizer', 'vendor', 'super_admin', 'staff']}>
                      <AttendeeLayout />
                    </ProtectedRoute>
                  }
                >
                  {/* Screen S-04: Checkout & Booking (Restricted to attendee only) */}
                  <Route
                    path="/checkout/:id"
                    element={
                      <ProtectedRoute allowedRoles={['attendee']}>
                        <CheckoutBooking />
                      </ProtectedRoute>
                    }
                  />

                  {/* Screen S-25: Payment Success */}
                  <Route
                    path="/payment/success"
                    element={
                      <ProtectedRoute allowedRoles={['attendee']}>
                        <PaymentSuccess />
                      </ProtectedRoute>
                    }
                  />

                  {/* Screen S-26: Payment Failure */}
                  <Route
                    path="/payment/failure"
                    element={
                      <ProtectedRoute allowedRoles={['attendee']}>
                        <PaymentFailure />
                      </ProtectedRoute>
                    }
                  />

                  {/* Screen S-05: Digital Wallet & My Tickets */}
                  <Route
                    path="/my-tickets"
                    element={
                      <ProtectedRoute allowedRoles={['attendee']}>
                        <MyTickets />
                      </ProtectedRoute>
                    }
                  />

                  {/* Screen S-06: Universal Profile (Available to all authenticated roles) */}
                  <Route path="/profile" element={<UniversalProfile />} />

                  {/* Screen S-21: Notifications Center */}
                  <Route path="/notifications" element={<NotificationsCenter />} />
                </Route>

                {/* ========================================================= */}
                {/* 3. ORGANIZER WORKSPACE (Protected: organizer only)        */}
                {/* ========================================================= */}
                <Route
                  element={
                    <ProtectedRoute allowedRoles={['organizer']}>
                      <DashboardLayout />
                    </ProtectedRoute>
                  }
                >
                  {/* Screen S-07: Organizer Dashboard */}
                  <Route path="/organizer" element={<OrganizerDashboard />} />
                  <Route path="/organizer/dashboard" element={<OrganizerDashboard />} />

                  {/* Screen S-08: Create Event Wizard */}
                  <Route path="/organizer/create-event" element={<CreateEvent />} />
                  <Route path="/organizer/events/new" element={<CreateEvent />} />

                  {/* Screen S-27: Edit Event Blueprint */}
                  <Route path="/organizer/events/:id/edit" element={<EditEvent />} />

                  {/* Screen S-28: Event Staff Shift Assignment */}
                  <Route path="/organizer/events/:id/staff" element={<EventStaffAssignment />} />

                  {/* Legacy AI Planner route redirected to Event & Tender Builder */}
                  <Route
                    path="/organizer/ai-planner"
                    element={<Navigate to="/organizer/create-event?mode=tender" replace />}
                  />

                  {/* Screen S-10: Budget & Expense Tracker */}
                  <Route path="/organizer/budget" element={<BudgetManagement />} />

                  {/* Screen S-11: Registrations & Operations Kanban */}
                  <Route path="/organizer/registrations" element={<RegistrationsMgmt />} />
                  <Route path="/organizer/attendees" element={<RegistrationsMgmt />} />

                  {/* Screen S-12: Event Analytics & Turnout */}
                  <Route path="/organizer/analytics" element={<EventAnalytics />} />

                  {/* Tender Hub + Per-Event Comparison & Contract Award Center */}
                  <Route path="/organizer/tenders" element={<OrganizerTendersHub />} />
                  <Route path="/organizer/events/:id/tenders" element={<ManageTenderBids />} />
                </Route>

                {/* ========================================================= */}
                {/* 4. SUPER ADMIN CONSOLE (Protected: super_admin)           */}
                {/* ========================================================= */}
                <Route
                  element={
                    <ProtectedRoute allowedRoles={['super_admin']}>
                      <DashboardLayout />
                    </ProtectedRoute>
                  }
                >
                  {/* Screen S-13: Platform Overview Dashboard */}
                  <Route path="/admin" element={<AdminDashboard />} />
                  <Route path="/admin/dashboard" element={<AdminDashboard />} />

                  {/* Screen S-14: Event Moderation Queue */}
                  <Route path="/admin/approvals" element={<EventApprovalQueue />} />

                  {/* Screen S-15: User & Role Governance */}
                  <Route path="/admin/users" element={<UserManagement />} />

                  {/* Screen S-16: Audit & Compliance Reports */}
                  <Route path="/admin/reports" element={<ReportsAnalytics />} />
                </Route>

                {/* ========================================================= */}
                {/* 5. STAFF GATE STATION (Protected: staff only)             */}
                {/* ========================================================= */}
                <Route
                  element={
                    <ProtectedRoute allowedRoles={['staff']}>
                      <DashboardLayout />
                    </ProtectedRoute>
                  }
                >
                  {/* Screen S-17: Assigned Shifts */}
                  <Route path="/staff" element={<AssignedEvents />} />
                  <Route path="/staff/assigned-events" element={<AssignedEvents />} />

                  {/* Screen S-18: Mobile Camera QR Scanner */}
                  <Route path="/staff/scanner/:eventId" element={<QrScanner />} />
                  <Route path="/staff/scanner" element={<QrScanner />} />
                  <Route path="/staff/scan" element={<QrScanner />} />

                  {/* Screen S-19: Check-In Result Standalone View */}
                  <Route path="/staff/result" element={<CheckInResult />} />
                </Route>

                {/* ========================================================= */}
                {/* 5B. VENDOR / ORGANISATION WORKSPACE (Protected: vendor)   */}
                {/* ========================================================= */}
                <Route
                  element={
                    <ProtectedRoute allowedRoles={['vendor']}>
                      <DashboardLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route path="/vendor" element={<VendorDashboard />} />
                  <Route path="/vendor/dashboard" element={<VendorDashboard />} />
                  <Route path="/vendor/tenders" element={<OpenTendersBoard />} />
                  <Route path="/vendor/profile" element={<VendorOnboarding />} />
                </Route>

                {/* ========================================================= */}
                {/* 6. CATCH-ALL ROUTE (HTTP 404)                             */}
                {/* ========================================================= */}
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
            <GlobalAuthModalPortal />
          </LocationProvider>
        </AuthProvider>
      </BrowserRouter>
        </ConfirmProvider>
      </ToastProvider>
    </ThemeProvider>
  );
};

export default App;
