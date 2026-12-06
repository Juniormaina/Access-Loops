/** Permissions for all Phase 1 domain operations. */
export const PERMISSIONS = [
  'org:create',
  'org:update',
  'org:verify',
  'org:list',
  'member:manage',
  'device:discover',
  'device:create',
  'device:update',
  'member:read',
  'device:retire',
  'request:create',
  'request:read-own',
  'request:read-org',
  'request:decide',
  'loan:read-own',
  'loan:read-org',
  'loan:handover',
  'loan:return',
  'loan:cancel',
  'inspection:create',
  'audit:read',
  'consent:manage',
  'user:suspend',
  'user:list',
  'user:read-own',
  'user:update-own',
  'user:delete-own',
  'user:export-own',
] as const;

/** Literal permission names understood by the guards and services. */
export type Permission = (typeof PERMISSIONS)[number];
/** Role rows represented in the central permission matrix. */
export type PermissionRole =
  'ANONYMOUS' | 'USER' | 'ORG_STAFF' | 'ORG_ADMIN' | 'ADMIN';

const userPermissions = [
  'org:create',
  'device:discover',
  'request:create',
  'request:read-own',
  'loan:read-own',
  'consent:manage',
  'user:read-own',
  'user:update-own',
  'user:delete-own',
  'user:export-own',
] as const satisfies readonly Permission[];

const staffPermissions = [
  ...userPermissions,
  'device:create',
  'device:update',
  'request:read-org',
  'request:decide',
  'loan:read-org',
  'loan:handover',
  'loan:return',
  'inspection:create',
] as const satisfies readonly Permission[];

const orgAdminPermissions = [
  ...staffPermissions,
  'org:update',
  'member:manage',
  'member:read',
  'device:retire',
  'request:decide',
  'loan:cancel',
  'audit:read',
] as const satisfies readonly Permission[];

/** Immutable role-to-permission matrix. Admin powers are still DB-verified. */
export const PERMISSION_MATRIX: Readonly<
  Record<PermissionRole, readonly Permission[]>
> = Object.freeze({
  ANONYMOUS: Object.freeze([]),
  USER: Object.freeze([...new Set(userPermissions)]),
  ORG_STAFF: Object.freeze([...new Set(staffPermissions)]),
  ORG_ADMIN: Object.freeze([...new Set(orgAdminPermissions)]),
  ADMIN: Object.freeze([...PERMISSIONS]),
});

/** Resolves all permissions for a verified principal without trusting claims. */
export function permissionsFor(
  platformRole: 'USER' | 'ADMIN',
  organisationRole: 'ORG_ADMIN' | 'ORG_STAFF' | null,
): readonly Permission[] {
  if (platformRole === 'ADMIN') return PERMISSION_MATRIX.ADMIN;
  if (organisationRole === 'ORG_ADMIN') return PERMISSION_MATRIX.ORG_ADMIN;
  if (organisationRole === 'ORG_STAFF') return PERMISSION_MATRIX.ORG_STAFF;
  return PERMISSION_MATRIX.USER;
}
