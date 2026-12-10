export const STAFF_ROLES = [
  'super_admin',
  'content_manager',
  'support_agent',
  'moderator',
] as const;

export type StaffRole = (typeof STAFF_ROLES)[number];
export type AppRole = 'customer' | 'admin';

export function isStaffRole(value: unknown): value is StaffRole {
  return typeof value === 'string' && (STAFF_ROLES as readonly string[]).includes(value);
}

export function resolveUserRole(profileRole: unknown): {
  role: AppRole;
  staffRole: StaffRole | null;
} {
  if (isStaffRole(profileRole)) {
    return { role: 'admin', staffRole: profileRole };
  }
  return { role: 'customer', staffRole: null };
}
