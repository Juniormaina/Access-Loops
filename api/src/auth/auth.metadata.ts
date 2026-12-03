import {
  SetMetadata,
  createParamDecorator,
  type ExecutionContext,
} from '@nestjs/common';
import type { AuthPrincipal } from './auth.types.js';
import type { Permission } from './permissions.js';

/** Metadata key marking routes that do not require an access token. */
export const IS_PUBLIC_KEY = 'accessloop:is-public';
/** Metadata key allowing a public route to populate a principal when a token is present. */
export const OPTIONAL_AUTH_KEY = 'accessloop:optional-auth';
/** Metadata key naming a permission required by an endpoint. */
export const REQUIRED_PERMISSION_KEY = 'accessloop:permission';
/** Metadata key for direct platform-role requirements. */
export const PLATFORM_ROLES_KEY = 'accessloop:platform-roles';
/** Metadata key for direct organisation-role requirements. */
export const ORG_ROLES_KEY = 'accessloop:org-roles';
/** Metadata key selecting a route-level authentication throttle. */
export const AUTH_THROTTLE_KEY = 'accessloop:auth-throttle';

/** Marks an endpoint as intentionally available without a bearer token. */
export const Public = (): MethodDecorator & ClassDecorator =>
  SetMetadata(IS_PUBLIC_KEY, true);

/** Marks a public route to authenticate an optional valid bearer token. */
export const OptionalAuth = (): MethodDecorator & ClassDecorator =>
  SetMetadata(OPTIONAL_AUTH_KEY, true);

/** Requires the named permission from the central permission matrix. */
export const RequirePermission = (
  permission: Permission,
): MethodDecorator & ClassDecorator =>
  SetMetadata(REQUIRED_PERMISSION_KEY, permission);

/** Requires one of the database-verified platform roles. */
export const PlatformRoles = (
  ...roles: Array<'USER' | 'ADMIN'>
): MethodDecorator & ClassDecorator => SetMetadata(PLATFORM_ROLES_KEY, roles);

/** Requires one of the database-verified active-organisation roles. */
export const OrgRoles = (
  ...roles: Array<'ORG_ADMIN' | 'ORG_STAFF'>
): MethodDecorator & ClassDecorator => SetMetadata(ORG_ROLES_KEY, roles);

/** Applies the auth-specific Redis throttle to a public route. */
export const AuthThrottle = (
  name: 'login' | 'register' | 'refresh' | 'password',
): MethodDecorator & ClassDecorator => SetMetadata(AUTH_THROTTLE_KEY, name);

/** Retrieves the immutable principal attached by JwtAuthGuard. */
export const CurrentPrincipal = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthPrincipal => {
    const request = context.switchToHttp().getRequest<{
      principal?: AuthPrincipal;
    }>();
    if (!request.principal) throw new Error('Authenticated principal missing');
    return request.principal;
  },
);
