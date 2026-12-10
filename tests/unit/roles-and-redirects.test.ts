import { describe, expect, it } from 'vitest';
import { STAFF_ROLES, isStaffRole, resolveUserRole } from '@/lib/security/roles';
import { getPostSignInRedirect, sanitizeNextPath } from '@/lib/security/safe-redirect';
import { getAdminGateDecision } from '@/lib/security/auth-server';
import en from '../../messages/en.json';
import uz from '../../messages/uz.json';
import ru from '../../messages/ru.json';

describe('Role mapping (staff vs customer)', () => {
  it('maps each of the four staff roles to admin with staffRole preserved', () => {
    for (const staffRole of STAFF_ROLES) {
      expect(isStaffRole(staffRole)).toBe(true);
      expect(resolveUserRole(staffRole)).toEqual({
        role: 'admin',
        staffRole,
      });
    }
  });

  it('maps customer, missing profile, and unknown roles to customer', () => {
    for (const value of ['customer', null, undefined, '', 'admin', 'owner']) {
      expect(isStaffRole(value)).toBe(false);
      expect(resolveUserRole(value)).toEqual({
        role: 'customer',
        staffRole: null,
      });
    }
  });
});

describe('Safe post-sign-in redirect', () => {
  it('routes by role when next is missing', () => {
    expect(getPostSignInRedirect('admin')).toBe('/admin');
    expect(getPostSignInRedirect('customer')).toBe('/my-creations');
  });

  it('accepts valid same-site relative paths and normalizes locale prefixes', () => {
    expect(sanitizeNextPath('/admin', '/my-creations')).toBe('/admin');
    expect(sanitizeNextPath('/create/content?draftId=123', '/my-creations')).toBe(
      '/create/content?draftId=123',
    );
    expect(sanitizeNextPath('/uz/admin', '/my-creations')).toBe('/admin');
  });

  it('rejects open-redirect and malicious payloads', () => {
    const malicious = [
      '//evil.com',
      '///evil.com',
      'https://evil.com/admin',
      'http://evil.com',
      '/\\evil.com',
      '/%5cevil.com',
      'javascript:alert(1)',
      '/javascript:alert(1)',
      'data:text/html,<h1>x</h1>',
      '/admin\r\nSet-Cookie: a=1',
      'admin',
    ];
    for (const bad of malicious) {
      expect(sanitizeNextPath(bad, '/my-creations')).toBe('/my-creations');
    }
  });
});

describe('Admin server-side gate decisions', () => {
  it('redirects unauthenticated or unconfigured requests to sign-in with next=/admin', () => {
    expect(getAdminGateDecision({ ok: false, reason: 'UNAUTHORIZED' })).toEqual({
      action: 'redirect',
      destination: '/auth/sign-in?next=/admin',
    });
    expect(getAdminGateDecision({ ok: false, reason: 'SUPABASE_UNCONFIGURED' })).toEqual({
      action: 'redirect',
      destination: '/auth/sign-in?next=/admin',
    });
  });

  it('redirects non-staff signed-in users to /my-creations', () => {
    expect(getAdminGateDecision({ ok: false, reason: 'FORBIDDEN' })).toEqual({
      action: 'redirect',
      destination: '/my-creations',
    });
  });

  it('allows staff users through', () => {
    const staff = {
      id: 'u-1',
      email: 'staff@atelier.uz',
      role: 'admin' as const,
      staffRole: 'super_admin' as const,
    };
    expect(getAdminGateDecision({ ok: true, user: staff })).toEqual({
      action: 'allow',
      user: staff,
    });
  });
});

describe('Navigation and admin i18n key parity', () => {
  it('matches navigation and admin keys across en, uz, and ru', () => {
    expect(Object.keys(uz.navigation).sort()).toEqual(Object.keys(en.navigation).sort());
    expect(Object.keys(ru.navigation).sort()).toEqual(Object.keys(en.navigation).sort());
    expect(Object.keys(uz.admin).sort()).toEqual(Object.keys(en.admin).sort());
    expect(Object.keys(ru.admin).sort()).toEqual(Object.keys(en.admin).sort());
    expect(Object.keys(uz.admin.roles).sort()).toEqual(Object.keys(en.admin.roles).sort());
    expect(Object.keys(ru.admin.roles).sort()).toEqual(Object.keys(en.admin.roles).sort());
  });
});
