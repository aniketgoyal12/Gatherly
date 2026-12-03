import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getDefaultHomeForRole,
  isRouteAllowedForRole,
  resolvePostAuthDestination,
} from '../src/utils/roleRouting.ts';

describe('roleRouting domain guard', () => {
  it('maps each of the 5 roles to its isolated home dashboard', () => {
    assert.equal(getDefaultHomeForRole('organizer'), '/organizer/dashboard');
    assert.equal(getDefaultHomeForRole('vendor'), '/vendor/dashboard');
    assert.equal(getDefaultHomeForRole('super_admin'), '/admin/dashboard');
    assert.equal(getDefaultHomeForRole('staff'), '/staff');
    assert.equal(getDefaultHomeForRole('attendee'), '/');
  });

  it('enforces strict cross-role route isolation across workspaces', () => {
    assert.equal(isRouteAllowedForRole('/organizer/tenders', 'organizer'), true);
    assert.equal(isRouteAllowedForRole('/organizer/tenders', 'vendor'), false);
    assert.equal(isRouteAllowedForRole('/organizer/tenders', 'attendee'), false);

    assert.equal(isRouteAllowedForRole('/vendor/dashboard', 'vendor'), true);
    assert.equal(isRouteAllowedForRole('/vendor/dashboard', 'organizer'), false);

    assert.equal(isRouteAllowedForRole('/admin/users', 'super_admin'), true);
    assert.equal(isRouteAllowedForRole('/admin/users', 'organizer'), false);

    assert.equal(isRouteAllowedForRole('/staff/scanner', 'staff'), true);
    assert.equal(isRouteAllowedForRole('/staff/scanner', 'vendor'), false);

    assert.equal(isRouteAllowedForRole('/checkout/evt123', 'attendee'), true);
    assert.equal(isRouteAllowedForRole('/checkout/evt123', 'vendor'), false);
    assert.equal(isRouteAllowedForRole('/my-tickets', 'organizer'), false);
  });

  it('permits public tender, vendor directory, and shared profile routes across roles', () => {
    assert.equal(isRouteAllowedForRole('/tenders/ten123', 'vendor'), true);
    assert.equal(isRouteAllowedForRole('/tenders/ten123', 'organizer'), true);
    assert.equal(isRouteAllowedForRole('/vendors/ven123', 'organizer'), true);
    assert.equal(isRouteAllowedForRole('/notifications', 'staff'), true);
  });

  it('resolves post-auth destination safely and preserves query strings', () => {
    assert.equal(
      resolvePostAuthDestination('vendor', '/tenders/abc123?tab=bid', '/login'),
      '/tenders/abc123?tab=bid'
    );
    // Cross-role stale returnUrl is rejected in favor of role dashboard
    assert.equal(
      resolvePostAuthDestination('vendor', '/admin/approvals', '/login'),
      '/vendor/dashboard'
    );
    // Returning to '/' as organizer redirects to organizer dashboard
    assert.equal(resolvePostAuthDestination('organizer', '/', '/'), '/organizer/dashboard');
    assert.equal(resolvePostAuthDestination('attendee', '/checkout/e1', '/events/e1'), '/checkout/e1');
  });
});
