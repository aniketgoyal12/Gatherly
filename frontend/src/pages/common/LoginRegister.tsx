import React, { useEffect } from 'react';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { resolvePostAuthDestination } from '@/utils/roleRouting';
import { HomeDiscovery } from '@/pages/attendee/HomeDiscovery';
import { AuthModal } from '@/components/auth/AuthModal';

interface LoginRegisterProps {
  initialTab?: 'login' | 'register';
}

export const LoginRegister: React.FC<LoginRegisterProps> = ({ initialTab = 'login' }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { isAuthenticated, user, isLoggingOut } = useAuth();

  useEffect(() => {
    if (isLoggingOut || !isAuthenticated || !user) return;

    const returnUrl = searchParams.get('returnUrl');
    const stateFrom = (location.state as { from?: { pathname: string; search?: string } })?.from;
    const targetUrl = returnUrl || (stateFrom ? `${stateFrom.pathname}${stateFrom.search || ''}` : null);

    const destination = resolvePostAuthDestination(user.role, targetUrl, location.pathname) || '/';
    navigate(destination, { replace: true, state: null });
  }, [isAuthenticated, user, isLoggingOut, location.pathname, location.state, navigate, searchParams]);

  return (
    <>
      <HomeDiscovery />
      <AuthModal
        isOpen={!isAuthenticated}
        defaultStep={initialTab === 'register' ? 'signup' : 'identifier'}
        onClose={() => navigate('/', { replace: true })}
      />
    </>
  );
};

export default LoginRegister;
