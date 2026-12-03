import type { UserRole } from '@/types';

/**
 * Returns the primary workspace route for a given user role.
 */
export const getDefaultHomeForRole = (role: UserRole): string => {
  switch (role) {
    case 'organizer':
      return '/organizer/dashboard';
    case 'vendor':
      return '/vendor/dashboard';
    case 'super_admin':
      return '/admin/dashboard';
    case 'staff':
      return '/staff';
    case 'attendee':
    default:
      return '/';
  }
};

/**
 * Checks whether a target path is permitted for a given user role.
 * Strictly isolates attendee, organizer, staff, and super_admin workspaces.
 */
export const isRouteAllowedForRole = (targetUrl: string, role: UserRole): boolean => {
  const path = targetUrl.split('?')[0].split('#')[0] || '/';

  if (path.startsWith('/login') || path.startsWith('/register')) {
    return false;
  }

  if (path === '/admin' || path.startsWith('/admin/')) {
    return role === 'super_admin';
  }

  if (path === '/organizer' || path.startsWith('/organizer/')) {
    return role === 'organizer';
  }

  if (path === '/vendor' || path.startsWith('/vendor/')) {
    return role === 'vendor';
  }

  if (path === '/staff' || path.startsWith('/staff/')) {
    return role === 'staff';
  }

  if (
    path.startsWith('/checkout') ||
    path.startsWith('/payment') ||
    path.startsWith('/my-tickets')
  ) {
    return role === 'attendee';
  }

  // Public discovery (/ , /search, /events/:id) & shared authenticated (/profile, /notifications)
  return true;
};

/**
 * Determines where to send a user immediately after authentication.
 * Rejects stale or cross-role returnUrls (e.g. an organizer signing in after a staff logout)
 * and redirects cleanly to that role's own workspace.
 */
export const resolvePostAuthDestination = (
  role: UserRole,
  targetUrl?: string | null,
  currentPathname?: string
): string | null => {
  const normalizedTarget = targetUrl?.trim() || null;

  if (normalizedTarget && isRouteAllowedForRole(normalizedTarget, role)) {
    const cleanTargetPath = normalizedTarget.split('?')[0].split('#')[0];
    // For non-attendees, public home/login returnUrl should still open their role dashboard
    if (role !== 'attendee' && (cleanTargetPath === '/' || cleanTargetPath === '/login' || cleanTargetPath === '/register')) {
      return getDefaultHomeForRole(role);
    }
    return normalizedTarget;
  }

  if (role === 'attendee') {
    if (
      normalizedTarget ||
      currentPathname === '/login' ||
      currentPathname === '/register'
    ) {
      return '/';
    }
    return null;
  }

  return getDefaultHomeForRole(role);
};
