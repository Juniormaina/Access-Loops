import type { Request } from 'express';
import type { Permission } from './permissions.js';

/** Authorisation data loaded from PostgreSQL for every authenticated request. */
export interface AuthPrincipal {
  readonly userId: string;
  readonly activeOrganisationId: string | null;
  readonly sessionFamilyId: string;
  readonly platformRole: 'USER' | 'ADMIN';
  readonly organisationRole: 'ORG_ADMIN' | 'ORG_STAFF' | null;
  readonly permissions: readonly Permission[];
}

/** Express request extended with the database-authorized principal. */
export interface AuthenticatedRequest extends Request {
  principal?: AuthPrincipal;
  requestId?: string;
}

/** Signed access token claims accepted after jose verification. */
export interface AccessClaims {
  readonly sub: string;
  readonly activeOrgId: string | null;
  readonly sid: string;
  readonly jti: string;
  readonly iss: string;
  readonly aud: string | string[];
  readonly exp: number;
}

/** Shared auth response shape, reserving the MFA challenge field. */
export interface AuthResponse {
  readonly accessToken: string;
  readonly tokenType: 'Bearer';
  readonly expiresIn: number;
  readonly mfaRequired: false;
}
