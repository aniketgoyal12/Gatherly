import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, useSearchParams, Link } from 'react-router-dom';
import { apiClient } from '@/api/client';
import { useAuth } from '@/context/AuthContext';
import { resolvePostAuthDestination } from '@/utils/roleRouting';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import type { ApiResponse, UserRole } from '@/types';
import {
  X,
  Mail,
  Phone,
  Lock,
  User,
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  Ticket,
  CalendarCheck,
  ShieldCheck,
  Building,
  Sparkles,
} from 'lucide-react';

type AuthStep = 'identifier' | 'login' | 'signup';
type ChannelType = 'phone' | 'email';

interface AuthModalProps {
  isOpen?: boolean;
  onClose?: () => void;
  defaultStep?: AuthStep;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen: controlledOpen,
  onClose: controlledClose,
  defaultStep = 'identifier',
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const {
    authModalOpen,
    authModalReturnUrl,
    closeAuthModal,
    login,
    register,
  } = useAuth();

  const isVisible = controlledOpen !== undefined ? controlledOpen : authModalOpen;

  const [step, setStep] = useState<AuthStep>(defaultStep);
  const [channel, setChannel] = useState<ChannelType>('phone');

  // Identifier inputs
  const [phoneInput, setPhoneInput] = useState('');
  const [emailInput, setEmailInput] = useState('');

  // Account check outcome
  const [recognizedUser, setRecognizedUser] = useState<{
    displayName: string;
    email?: string;
    phone?: string;
    identifier: string;
  } | null>(null);

  // Login / Signup form fields
  const [name, setName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPhone, setSignupPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [signupRole, setSignupRole] = useState<'attendee' | 'organizer' | 'vendor'>('attendee');

  // UI state
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const resetFormState = () => {
    setStep(defaultStep);
    setErrorMessage(null);
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setRecognizedUser(null);
    setSignupRole('attendee');
  };

  const handleClose = () => {
    resetFormState();
    if (controlledClose) {
      controlledClose();
    } else {
      closeAuthModal();
    }
  };

  // Sync defaultStep cleanly whenever modal opens
  useEffect(() => {
    if (isVisible) {
      setStep(defaultStep);
      setErrorMessage(null);
    }
  }, [isVisible, defaultStep]);

  // Close on Escape and lock body scroll while open
  useEffect(() => {
    if (!isVisible) return;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isVisible]);

  if (!isVisible) return null;

  const handlePostAuthRedirect = (role: UserRole) => {
    const queryReturnUrl = searchParams.get('returnUrl');
    const stateFrom = (location.state as { from?: { pathname: string; search?: string } })?.from;
    const stateUrl = stateFrom ? `${stateFrom.pathname}${stateFrom.search || ''}` : null;
    const targetUrl = authModalReturnUrl || queryReturnUrl || stateUrl;

    const destination = resolvePostAuthDestination(role, targetUrl, location.pathname);

    handleClose();

    if (destination) {
      navigate(destination, { replace: true, state: null });
    }
  };

  const rawIdentifier =
    channel === 'phone'
      ? phoneInput.replace(/\D/g, '').slice(-10)
      : emailInput.trim().toLowerCase();

  const isIdentifierReady =
    channel === 'phone'
      ? rawIdentifier.length === 10
      : /^\S+@\S+\.\S+$/.test(rawIdentifier);

  // Step 1: Check whether Mobile or Email exists in MongoDB
  const handleContinueIdentifier = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!isIdentifierReady) {
      setErrorMessage(
        channel === 'phone'
          ? 'Please enter a valid 10-digit mobile number.'
          : 'Please enter a valid email address.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiClient.post<
        ApiResponse<{
          exists: boolean;
          identifierType: 'email' | 'phone';
          displayName?: string;
          email?: string;
          phone?: string;
          normalizedValue?: string;
        }>
      >('/auth/check-identifier', { identifier: rawIdentifier });

      const data = res.data?.data;

      if (data?.exists) {
        // Account found -> proceed to Login step
        setRecognizedUser({
          displayName: data.displayName || 'Gatherly User',
          email: data.email,
          phone: data.phone,
          identifier: rawIdentifier,
        });
        setStep('login');
      } else {
        // Account NOT found -> redirect cleanly to Sign Up step pre-filled!
        if (channel === 'phone') {
          setSignupPhone(data?.normalizedValue || `+91 ${rawIdentifier.slice(0, 5)} ${rawIdentifier.slice(5)}`);
          setSignupEmail('');
        } else {
          setSignupEmail(rawIdentifier);
          setSignupPhone('');
        }
        setStep('signup');
      }
    } catch (err: unknown) {
      const eObj = err as { response?: { data?: { message?: string } }; message?: string };
      setErrorMessage(
        eObj.response?.data?.message || eObj.message || 'Unable to verify identifier right now.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Step 2A: Password Sign In for Existing User
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!password) {
      setErrorMessage('Please enter your password to log in.');
      return;
    }

    const loginTarget = recognizedUser?.email || recognizedUser?.identifier || rawIdentifier;

    setSubmitting(true);
    try {
      const loggedUser = await login(loginTarget, password);
      handlePostAuthRedirect(loggedUser.role);
    } catch (err: unknown) {
      const eObj = err as { response?: { data?: { message?: string } }; message?: string };
      setErrorMessage(
        eObj.response?.data?.message || eObj.message || 'Incorrect password. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Step 2B: Create New Account when Email/Phone was not found
  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!name.trim() || name.trim().length < 2) {
      setErrorMessage('Full name must be at least 2 characters.');
      return;
    }

    if (!signupEmail.trim() || !/^\S+@\S+\.\S+$/.test(signupEmail.trim())) {
      setErrorMessage('Please enter a valid email address for your digital tickets.');
      return;
    }

    if (!password || password.length < 6) {
      setErrorMessage('Password must be at least 6 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const assignedRole: UserRole = signupRole;
      const registeredUser = await register(
        name.trim(),
        signupEmail.trim(),
        password,
        assignedRole,
        signupPhone.trim() || undefined
      );
      handlePostAuthRedirect(registeredUser.role);
    } catch (err: unknown) {
      const eObj = err as { response?: { data?: { message?: string } }; message?: string };
      setErrorMessage(
        eObj.response?.data?.message || eObj.message || 'Sign up failed. Please verify your details.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Demo quick-fill helper -> jumps straight to Password step
  const handleDemoQuickFill = (demoEmail: string, label: string) => {
    setChannel('email');
    setEmailInput(demoEmail);
    setRecognizedUser({
      displayName: label,
      email: demoEmail,
      identifier: demoEmail,
    });
    setPassword('Password@123');
    setErrorMessage(null);
    setStep('login');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Blurred Ambient Backdrop */}
      <div
        className="fixed inset-0 bg-chrome/75 backdrop-blur-sm transition-opacity"
        onClick={handleClose}
        aria-hidden="true"
      />

      {/* Centered Floating Auth Card */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        className="relative z-10 w-full max-w-[440px] rounded-3xl bg-cream-50 border border-cream-300 shadow-2xl overflow-hidden"
      >
        {/* Top Row: Brand & Circular Close */}
        <div className="px-6 sm:px-7 pt-6 pb-4 flex items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <img
                src="/logo-icon.webp"
                alt="Gatherly"
                width={24}
                height={24}
                decoding="async"
                className="w-6 h-6 rounded-lg object-contain border border-cream-300"
              />
              <span className="text-xs font-extrabold uppercase tracking-wider text-coral-600">
                Gatherly Access
              </span>
            </div>
            <h2
              id="auth-modal-title"
              className="text-2xl font-black text-navy-950 tracking-tight"
            >
              {step === 'signup' ? 'Complete your sign up' : 'Log in or sign up'}
            </h2>
            <p className="text-xs text-navy-600 leading-relaxed">
              {step === 'identifier' &&
                'Enter your mobile number or email — we’ll log you in or set up a new account automatically.'}
              {step === 'login' && 'Welcome back! Enter your password to continue.'}
              {step === 'signup' && 'No account matched — fill a few details to get your QR passes.'}
            </p>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close login modal"
            className="w-9 h-9 rounded-full bg-cream-200/80 hover:bg-cream-300 text-navy-800 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 sm:px-7 pb-6 max-h-[78vh] overflow-y-auto space-y-5">
          {/* Error Banner */}
          {errorMessage && (
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* ========================================================= */}
          {/* STEP 1: UNIFIED MOBILE / EMAIL IDENTIFIER CHECK           */}
          {/* ========================================================= */}
          {step === 'identifier' && (
            <form onSubmit={handleContinueIdentifier} className="space-y-5">
              {/* Channel Toggle Pills */}
              <div className="space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-navy-600 block">
                  Continue using
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setChannel('phone');
                      setErrorMessage(null);
                    }}
                    className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                      channel === 'phone'
                        ? 'bg-navy-950 text-cream-50 border-navy-950 shadow-xs'
                        : 'bg-cream-100 text-navy-800 border-cream-300 hover:bg-cream-200'
                    }`}
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>Mobile Number</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setChannel('email');
                      setErrorMessage(null);
                    }}
                    className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                      channel === 'email'
                        ? 'bg-navy-950 text-cream-50 border-navy-950 shadow-xs'
                        : 'bg-cream-100 text-navy-800 border-cream-300 hover:bg-cream-200'
                    }`}
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Email Address</span>
                  </button>
                </div>
              </div>

              {/* Dynamic Channel Input */}
              {channel === 'phone' ? (
                <div className="flex items-stretch gap-2.5">
                  <div className="px-3.5 py-3 rounded-2xl bg-cream-100 border border-cream-300 flex items-center gap-1.5 text-sm font-bold text-navy-950 shrink-0">
                    <span aria-hidden="true">🇮🇳</span>
                    <span>+91</span>
                  </div>
                  <div className="flex-1 rounded-2xl bg-cream-100 border border-cream-300 focus-within:border-coral-500 focus-within:ring-2 focus-within:ring-coral-500/20 px-4 flex items-center">
                    <input
                      id="auth-mobile-input"
                      type="tel"
                      inputMode="numeric"
                      aria-label="Enter 10-digit mobile number"
                      placeholder="Enter mobile number"
                      value={phoneInput}
                      onChange={(e) => setPhoneInput(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      className="w-full bg-transparent py-3 text-sm font-semibold text-navy-950 placeholder-navy-400 focus:outline-none tracking-wide"
                      autoFocus
                    />
                  </div>
                </div>
              ) : (
                <Input
                  id="auth-email-input"
                  type="email"
                  placeholder="name@gatherly.com"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  leftIcon={<Mail className="w-4 h-4" />}
                  autoComplete="email"
                  autoFocus
                />
              )}

              <Button
                type="submit"
                variant="primary"
                size="lg"
                isLoading={submitting}
                disabled={!isIdentifierReady}
                className="w-full rounded-2xl"
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                Continue
              </Button>

              {/* Subtle Divider + 1-Click Demo Credentials */}
              <div className="space-y-2.5 pt-2">
                <div className="relative flex items-center">
                  <div className="flex-1 border-t border-cream-300" />
                  <span className="px-3 text-[10px] font-bold uppercase tracking-widest text-navy-500">
                    Quick Demo Access
                  </span>
                  <div className="flex-1 border-t border-cream-300" />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {[
                    { email: 'attendee@gatherly.com', label: 'Attendee', icon: <Ticket className="w-3.5 h-3.5 text-emerald-600" /> },
                    { email: 'organizer@gatherly.com', label: 'Organizer / Host', icon: <CalendarCheck className="w-3.5 h-3.5 text-coral-500" /> },
                    { email: 'vendor@gatherly.com', label: 'Vendor Org', icon: <Building className="w-3.5 h-3.5 text-amber-600" /> },
                    { email: 'staff@gatherly.com', label: 'Gate Staff', icon: <ShieldCheck className="w-3.5 h-3.5 text-blue-600" /> },
                    { email: 'admin@gatherly.com', label: 'Super Admin', icon: <ShieldCheck className="w-3.5 h-3.5 text-purple-600" /> },
                  ].map((demo, idx, arr) => (
                    <button
                      key={demo.email}
                      type="button"
                      onClick={() => handleDemoQuickFill(demo.email, demo.label)}
                      className={`flex items-center gap-2 p-2.5 rounded-xl bg-cream-100 hover:bg-cream-200 border border-cream-300 text-left transition-colors cursor-pointer ${
                        idx === arr.length - 1 && arr.length % 2 === 1 ? 'col-span-2' : ''
                      }`}
                    >
                      {demo.icon}
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-navy-950 leading-none">{demo.label}</p>
                        <p className="text-[10px] text-navy-500 truncate mt-0.5">{demo.email}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </form>
          )}

          {/* ========================================================= */}
          {/* STEP 2A: ACCOUNT FOUND -> PASSWORD LOGIN                   */}
          {/* ========================================================= */}
          {step === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              {/* Recognized Account Badge */}
              <div className="p-3.5 rounded-2xl bg-cream-100 border border-cream-300 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-navy-950 text-cream-50 flex items-center justify-center text-sm font-black shrink-0">
                    {(recognizedUser?.displayName || 'G').charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-navy-950 truncate">
                      {recognizedUser?.displayName || 'Registered User'}
                    </p>
                    <p className="text-[11px] text-navy-500 truncate">
                      {recognizedUser?.email || recognizedUser?.identifier || rawIdentifier}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setStep('identifier');
                    setPassword('');
                    setErrorMessage(null);
                  }}
                  className="text-xs font-bold text-coral-600 hover:underline shrink-0 cursor-pointer"
                >
                  Change
                </button>
              </div>

              <div className="space-y-1.5">
                <div className="relative">
                  <Input
                    id="auth-login-password"
                    label="Password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    leftIcon={<Lock className="w-4 h-4" />}
                    required
                    autoFocus
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-8 text-navy-500 hover:text-navy-800 cursor-pointer"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                <div className="text-right">
                  <Link
                    to="/forgot-password"
                    onClick={handleClose}
                    className="text-[11px] font-semibold text-coral-600 hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                isLoading={submitting}
                className="w-full rounded-2xl"
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                Log In
              </Button>
            </form>
          )}

          {/* ========================================================= */}
          {/* STEP 2B: NOT FOUND -> AUTO REDIRECTED TO SIGN UP           */}
          {/* ========================================================= */}
          {step === 'signup' && (
            <form onSubmit={handleSignupSubmit} className="space-y-4">
              {/* Auto-Redirected Notice + Change Link */}
              <div className="p-3 rounded-2xl bg-coral-50 border border-coral-200 flex items-center justify-between gap-2 text-xs text-coral-900">
                <div className="flex items-center gap-2 min-w-0">
                  <Sparkles className="w-4 h-4 text-coral-600 shrink-0" />
                  <span className="truncate font-semibold">
                    Signing up as {channel === 'phone' ? signupPhone : signupEmail}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setStep('identifier');
                    setErrorMessage(null);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-coral-700 hover:underline shrink-0 cursor-pointer"
                >
                  <ArrowLeft className="w-3 h-3" />
                  Edit
                </button>
              </div>

              <Input
                id="auth-signup-name"
                label="Full Name"
                type="text"
                placeholder="Alex Morgan"
                value={name}
                onChange={(e) => setName(e.target.value)}
                leftIcon={<User className="w-4 h-4" />}
                required
                autoFocus
              />

              <Input
                id="auth-signup-email"
                label="Email Address"
                type="email"
                placeholder="alex@example.com"
                value={signupEmail}
                onChange={(e) => setSignupEmail(e.target.value)}
                leftIcon={<Mail className="w-4 h-4" />}
                required
              />

              <Input
                id="auth-signup-phone"
                label="Mobile Number (Optional)"
                type="tel"
                placeholder="+91 98765 43210"
                value={signupPhone}
                onChange={(e) => setSignupPhone(e.target.value)}
                leftIcon={<Phone className="w-4 h-4" />}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="relative">
                  <Input
                    id="auth-signup-password"
                    label="Password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Min 6 chars"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    leftIcon={<Lock className="w-4 h-4" />}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-8 text-navy-500 hover:text-navy-800 cursor-pointer"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>

                <Input
                  id="auth-signup-confirm"
                  label="Confirm Password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Re-enter"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  leftIcon={<Lock className="w-4 h-4" />}
                  required
                />
              </div>

              {/* Account Role Selector */}
              <div className="space-y-1.5" role="radiogroup" aria-label="Select account role">
                <span className="text-xs font-bold text-navy-900 block">
                  Joining Gatherly as
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    {
                      role: 'attendee' as const,
                      label: 'Attendee',
                      sub: 'Book QR passes',
                      icon: <Ticket className="w-4 h-4" />,
                    },
                    {
                      role: 'organizer' as const,
                      label: 'Event Host',
                      sub: 'Post event tenders',
                      icon: <CalendarCheck className="w-4 h-4" />,
                    },
                    {
                      role: 'vendor' as const,
                      label: 'Organisation',
                      sub: 'Bid & execute events',
                      icon: <Building className="w-4 h-4" />,
                    },
                  ].map((opt) => {
                    const active = signupRole === opt.role;
                    return (
                      <button
                        key={opt.role}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setSignupRole(opt.role)}
                        className={`p-2.5 rounded-2xl border text-left transition-all cursor-pointer space-y-1 ${
                          active
                            ? 'bg-coral-50 border-coral-500 text-coral-800 shadow-xs'
                            : 'bg-cream-100 border-cream-300 text-navy-800 hover:border-coral-300'
                        }`}
                      >
                        <div className={active ? 'text-coral-600' : 'text-navy-500'}>{opt.icon}</div>
                        <span className="text-xs font-extrabold block leading-tight">
                          {opt.label}
                        </span>
                        <span className="text-[10px] text-navy-500 block leading-snug">
                          {opt.sub}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                isLoading={submitting}
                className="w-full rounded-2xl"
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                {signupRole === 'organizer'
                  ? 'Create Event Host Account'
                  : signupRole === 'vendor'
                    ? 'Create Organisation Account'
                    : 'Create Account & Continue'}
              </Button>
            </form>
          )}

          {/* Legal Disclaimer matching Inspiration Shot */}
          <p className="text-center text-[11px] text-navy-500 pt-1">
            By continuing, you agree to Gatherly&apos;s{' '}
            <span className="underline text-navy-700">Terms of Service</span> &{' '}
            <span className="underline text-navy-700">Privacy Policy</span>.
          </p>
        </div>
      </div>
    </div>
  );
};

export default AuthModal;
