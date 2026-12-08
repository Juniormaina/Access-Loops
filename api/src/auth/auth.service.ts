import {
  ConflictException,
  Injectable,
  NotImplementedException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, type PlatformRole } from '@prisma/client';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { AuditService } from '../audit/audit.service.js';
import { DbContextService } from '../prisma/db-context.service.js';
import { AccessTokenService } from './access-token.service.js';
import type { AuthPrincipal, AuthResponse } from './auth.types.js';
import type {
  ChangePasswordDto,
  ForgotPasswordDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
  SwitchOrganisationDto,
} from './auth.dto.js';
import { PasswordHasherService } from './password-hasher.service.js';

const REFRESH_COOKIE = 'accessloop_refresh';
const REFRESH_RACE_GRACE_MS = 3_000;

/** Auth operations. DB work always uses transaction-local user context. */
@Injectable()
export class AuthService {
  /** Creates the authentication service with explicit infrastructure ports. */
  constructor(
    private readonly contexts: DbContextService,
    private readonly passwords: PasswordHasherService,
    private readonly tokens: AccessTokenService,
    private readonly audit: AuditService,
    private readonly config: ConfigService,
  ) {}

  /** Registers a user, credential, required consents and initial session atomically. */
  async register(
    dto: RegisterDto,
    requestId?: string,
  ): Promise<
    AuthResponse & {
      user: { id: string; email: string; fullName: string };
      refreshToken: string;
    }
  > {
    this.validateConsents(dto);
    const userId = randomUUID();
    const familyId = randomUUID();
    const token = this.newRefreshToken(userId, familyId);
    const passwordHash = await this.passwords.hash(dto.password);
    try {
      await this.contexts.runAsNewUser(userId, async (tx) => {
        await tx.user.create({
          data: { id: userId, email: dto.email, fullName: dto.fullName },
        });
        await tx.userCredential.create({
          data: { userId, passwordHash },
        });
        await tx.consentRecord.createMany({
          data: [
            {
              userId,
              purpose: 'TERMS_OF_SERVICE',
              policyVersion: this.config.getOrThrow<string>(
                'TERMS_POLICY_VERSION',
              ),
            },
            {
              userId,
              purpose: 'PRIVACY_NOTICE',
              policyVersion: this.config.getOrThrow<string>(
                'PRIVACY_POLICY_VERSION',
              ),
            },
          ],
        });
        await tx.refreshToken.create({
          data: this.refreshRow(userId, familyId, token),
        });
        await this.audit.record(tx, {
          actorUserId: userId,
          action: 'auth.register.success',
          entityType: 'user',
          entityId: userId,
          ...(requestId ? { requestId } : {}),
          metadata: { result: 'created' },
        });
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'An account already exists for these details.',
        );
      }
      throw error;
    }
    return {
      ...(await this.response(userId, null, familyId)),
      user: { id: userId, email: dto.email, fullName: dto.fullName },
      refreshToken: token,
    };
  }

  /** Authenticates with a generic failure and commits lockout state before 401. */
  async login(
    dto: LoginDto,
    requestId?: string,
  ): Promise<
    AuthResponse & {
      user: { id: string; email: string; fullName: string };
      refreshToken: string;
    }
  > {
    const lookedUp = await this.contexts.run({}, async (tx) => {
      const result = await tx.$queryRaw<Array<{ id: string | null }>>`
        SELECT auth_lookup_user_id(${dto.email})::text AS id
      `;
      return result[0]?.id ?? null;
    });
    if (!lookedUp) {
      await this.passwords.verify(dto.password);
      await this.auditLoginFailure(undefined, requestId, 'invalid_credentials');
      throw this.genericLoginError();
    }

    const outcome = await this.contexts.runAsUser(
      lookedUp,
      undefined,
      async (tx) => {
        await tx.$queryRaw`
          SELECT user_id FROM user_credentials
          WHERE user_id = ${lookedUp}::uuid
          FOR UPDATE
        `;
        const user = await tx.user.findUnique({
          where: { id: lookedUp },
          select: {
            id: true,
            email: true,
            fullName: true,
            status: true,
            deletedAt: true,
            credentials: {
              select: {
                passwordHash: true,
                failedLoginCount: true,
                lockedUntil: true,
              },
            },
          },
        });
        const credential = user?.credentials;
        const locked = Boolean(
          credential?.lockedUntil && credential.lockedUntil > new Date(),
        );
        const validPassword = credential
          ? await this.passwords.verify(dto.password, credential.passwordHash)
          : await this.passwords.verify(dto.password);
        if (
          !user ||
          !credential ||
          user.status !== 'ACTIVE' ||
          user.deletedAt ||
          locked ||
          !validPassword
        ) {
          if (credential && !locked) {
            const failedLoginCount = credential.failedLoginCount + 1;
            await tx.userCredential.update({
              where: { userId: lookedUp },
              data: {
                failedLoginCount,
                lockedUntil: lockUntil(failedLoginCount),
              },
            });
          }
          await this.audit.record(tx, {
            actorUserId: user?.id,
            action: 'auth.login.failure',
            entityType: 'user',
            entityId: user?.id,
            ...(requestId ? { requestId } : {}),
            metadata: { result: 'denied' },
          });
          return { ok: false as const };
        }
        if (this.passwords.needsRehash(credential.passwordHash)) {
          await tx.userCredential.update({
            where: { userId: user.id },
            data: { passwordHash: await this.passwords.hash(dto.password) },
          });
        }
        await tx.userCredential.update({
          where: { userId: user.id },
          data: { failedLoginCount: 0, lockedUntil: null },
        });
        // Organisation endpoints need an active organisation. Default to the
        // member's first (oldest) organisation so staff/admin land in a working
        // workspace without a manual switch.
        const defaultMembership = await tx.organisationMember.findFirst({
          where: { userId: user.id, organisation: { deletedAt: null } },
          orderBy: { createdAt: 'asc' },
          select: { organisationId: true },
        });
        const activeOrganisationId = defaultMembership?.organisationId ?? null;
        const familyId = randomUUID();
        const refreshToken = this.newRefreshToken(user.id, familyId);
        await tx.refreshToken.create({
          data: this.refreshRow(
            user.id,
            familyId,
            refreshToken,
            activeOrganisationId,
          ),
        });
        await this.audit.record(tx, {
          actorUserId: user.id,
          action: 'auth.login.success',
          entityType: 'user',
          entityId: user.id,
          ...(requestId ? { requestId } : {}),
          metadata: { result: 'authenticated' },
        });
        return {
          ok: true as const,
          user: { id: user.id, email: user.email, fullName: user.fullName },
          familyId,
          refreshToken,
          activeOrganisationId,
        };
      },
      requestId,
    );
    if (!outcome.ok) throw this.genericLoginError();
    return {
      ...(await this.response(
        outcome.user.id,
        outcome.activeOrganisationId,
        outcome.familyId,
      )),
      user: outcome.user,
      refreshToken: outcome.refreshToken,
    };
  }

  /** Rotates an opaque refresh token and revokes the family on confirmed reuse. */
  async refresh(
    rawToken: string,
    requestId?: string,
  ): Promise<AuthResponse & { refreshToken: string }> {
    const parsed = parseRefreshToken(rawToken);
    if (!parsed) throw this.genericLoginError();
    const now = new Date();
    const outcome = await this.contexts.runAsUser(
      parsed.userId,
      undefined,
      async (tx) => {
        const account = await tx.user.findUnique({
          where: { id: parsed.userId },
          select: { status: true, deletedAt: true },
        });
        if (!account || account.status !== 'ACTIVE' || account.deletedAt) {
          return { result: 'invalid' as const };
        }
        const rows = await tx.$queryRaw<
          Array<{
            id: string;
            user_id: string;
            active_organisation_id: string | null;
            family_id: string;
            expires_at: Date;
            revoked_at: Date | null;
            replaced_by_id: string | null;
          }>
        >`
          SELECT id, user_id, family_id, active_organisation_id, expires_at, revoked_at, replaced_by_id
          FROM refresh_tokens
          WHERE token_hash = ${sha256(rawToken)}
            AND user_id = ${parsed.userId}::uuid
            AND family_id = ${parsed.familyId}::uuid
          FOR UPDATE
        `;
        const row = rows[0];
        if (!row) return { result: 'invalid' as const };
        if (row.revoked_at) {
          const recent =
            now.getTime() - row.revoked_at.getTime() <= REFRESH_RACE_GRACE_MS;
          if (!recent) {
            await tx.refreshToken.updateMany({
              where: {
                userId: parsed.userId,
                familyId: parsed.familyId,
                revokedAt: null,
              },
              data: { revokedAt: now },
            });
          }
          await this.audit.record(tx, {
            actorUserId: parsed.userId,
            action: recent
              ? 'auth.refresh.concurrent_reuse'
              : 'auth.refresh.reuse',
            entityType: 'refresh_token_family',
            entityId: parsed.familyId,
            ...(requestId ? { requestId } : {}),
            metadata: { result: recent ? 'grace' : 'family_revoked' },
          });
          return { result: recent ? ('race' as const) : ('reused' as const) };
        }
        if (row.expires_at <= now) return { result: 'expired' as const };
        const familyId = parsed.familyId;
        const candidateOrgId = row.active_organisation_id as string | null;
        const validatedOrgId = candidateOrgId
          ? await tx.organisationMember.findFirst({
              where: {
                userId: parsed.userId,
                organisationId: candidateOrgId,
                organisation: { deletedAt: null },
              },
              select: { id: true },
            }).then((membership) => (membership ? candidateOrgId : null))
          : null;
        const nextRaw = this.newRefreshToken(parsed.userId, familyId);
        const created = await tx.refreshToken.create({
          data: this.refreshRow(parsed.userId, familyId, nextRaw, validatedOrgId),
          select: { id: true },
        });
        await tx.refreshToken.update({
          where: { id: row.id },
          data: { revokedAt: now, replacedById: created.id },
        });
        await this.audit.record(tx, {
          actorUserId: parsed.userId,
          action: 'auth.refresh.success',
          entityType: 'refresh_token_family',
          entityId: familyId,
          ...(requestId ? { requestId } : {}),
          metadata: { result: 'rotated' },
        });
        return { result: 'ok' as const, refreshToken: nextRaw, activeOrganisationId: validatedOrgId };
      },
      requestId,
    );
    if (outcome.result !== 'ok') throw this.genericLoginError();
    return {
      ...(await this.response(
        parsed.userId,
        outcome.activeOrganisationId ?? null,
        parsed.familyId,
      )),
      refreshToken: outcome.refreshToken,
    };
  }

  /** Revokes the family named by a presented refresh cookie. */
  async logout(rawToken?: string, requestId?: string): Promise<void> {
    const parsed = rawToken ? parseRefreshToken(rawToken) : null;
    if (!parsed) return;
    await this.contexts.runAsUser(parsed.userId, undefined, async (tx) => {
      const token = await tx.refreshToken.findFirst({
        where: {
          userId: parsed.userId,
          familyId: parsed.familyId,
          tokenHash: sha256(rawToken ?? ''),
        },
        select: { id: true },
      });
      if (!token) return;
      await tx.refreshToken.updateMany({
        where: {
          userId: parsed.userId,
          familyId: parsed.familyId,
          revokedAt: null,
        },
        data: { revokedAt: new Date() },
      });
      await this.audit.record(tx, {
        actorUserId: parsed.userId,
        action: 'auth.logout',
        entityType: 'refresh_token_family',
        entityId: parsed.familyId,
        ...(requestId ? { requestId } : {}),
        metadata: { result: 'revoked' },
      });
    });
  }

  /** Revokes every refresh token belonging to the authenticated account. */
  async logoutAll(principal: AuthPrincipal, requestId?: string): Promise<void> {
    await this.contexts.runAsUser(principal.userId, undefined, async (tx) => {
      await tx.refreshToken.updateMany({
        where: { userId: principal.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await this.audit.record(tx, {
        actorUserId: principal.userId,
        action: 'auth.logout_all',
        entityType: 'user',
        entityId: principal.userId,
        ...(requestId ? { requestId } : {}),
        metadata: { result: 'revoked' },
      });
    });
  }

  /** Changes a password and revokes all sessions after checking the old password. */
  async changePassword(
    principal: AuthPrincipal,
    dto: ChangePasswordDto,
    requestId?: string,
  ): Promise<void> {
    const newHash = await this.passwords.hash(dto.newPassword);
    const changed = await this.contexts.runAsUser(
      principal.userId,
      principal.activeOrganisationId ?? undefined,
      async (tx) => {
        const credential = await tx.userCredential.findUnique({
          where: { userId: principal.userId },
          select: { passwordHash: true },
        });
        if (
          !credential ||
          !(await this.passwords.verify(
            dto.currentPassword,
            credential.passwordHash,
          ))
        ) {
          return false;
        }
        await tx.userCredential.update({
          where: { userId: principal.userId },
          data: {
            passwordHash: newHash,
            passwordChangedAt: new Date(),
            failedLoginCount: 0,
            lockedUntil: null,
          },
        });
        await tx.refreshToken.updateMany({
          where: { userId: principal.userId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
        await this.audit.record(tx, {
          actorUserId: principal.userId,
          action: 'auth.password.changed',
          entityType: 'user',
          entityId: principal.userId,
          ...(requestId ? { requestId } : {}),
          metadata: { result: 'changed' },
        });
        return true;
      },
      requestId,
    );
    if (!changed) throw this.genericLoginError();
  }

  /** Switches tenant after checking membership and signs a token for the same session. */
  async switchOrganisation(
    principal: AuthPrincipal,
    dto: SwitchOrganisationDto,
    requestId?: string,
  ): Promise<AuthResponse> {
    const membership = await this.contexts.runAsUser(
      principal.userId,
      dto.organisationId,
      async (tx) => {
        const row = await tx.organisationMember.findFirst({
          where: {
            userId: principal.userId,
            organisationId: dto.organisationId,
            organisation: { deletedAt: null },
          },
          select: { id: true },
        });
        if (row) {
          await this.audit.record(tx, {
            organisationId: dto.organisationId,
            actorUserId: principal.userId,
            action: 'auth.organisation.switch',
            entityType: 'organisation',
            entityId: dto.organisationId,
            ...(requestId ? { requestId } : {}),
            metadata: { result: 'switched' },
          });
        }
        return row;
      },
      requestId,
    );
    if (!membership)
      throw new NotFoundException('Organisation membership not found.');
    await this.contexts.runAsUser(
      principal.userId,
      dto.organisationId,
      async (tx) => {
        await tx.refreshToken.updateMany({
          where: {
            userId: principal.userId,
            familyId: principal.sessionFamilyId,
            revokedAt: null,
          },
          data: { activeOrganisationId: dto.organisationId },
        });
      },
    );
    return this.response(
      principal.userId,
      dto.organisationId,
      principal.sessionFamilyId,
    );
  }

  /** Returns a minimal current-user snapshot and active memberships. */
  async me(principal: AuthPrincipal): Promise<{
    id: string;
    email: string;
    fullName: string;
    platformRole: PlatformRole;
    activeOrganisationId: string | null;
    memberships: Array<{ organisationId: string; role: string; name: string }>;
  }> {
    return this.contexts.runAsUser(
      principal.userId,
      principal.activeOrganisationId ?? undefined,
      async (tx) => {
        const user = await tx.user.findUnique({
          where: { id: principal.userId },
          select: {
            id: true,
            email: true,
            fullName: true,
            platformRole: true,
            memberships: {
              select: {
                organisationId: true,
                role: true,
                organisation: { select: { name: true, deletedAt: true } },
              },
            },
          },
        });
        if (!user) throw new UnauthorizedException('Authentication required.');
        return {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          platformRole: user.platformRole,
          activeOrganisationId: principal.activeOrganisationId,
          memberships: user.memberships
            .filter((membership) => !membership.organisation.deletedAt)
            .map((membership) => ({
              organisationId: membership.organisationId,
              role: membership.role,
              name: membership.organisation.name,
            })),
        };
      },
    );
  }

  /** Always returns the same accepted response and creates no recovery token. */
  forgotPassword(dto: ForgotPasswordDto): Promise<{ accepted: true }> {
    void dto;
    return Promise.resolve({ accepted: true });
  }

  /** Rejects recovery while disabled; no token issuer exists in Phase 1. */
  resetPassword(dto: ResetPasswordDto): Promise<never> {
    void dto;
    if (!this.config.getOrThrow<boolean>('PASSWORD_RESET_ENABLED')) {
      return Promise.reject(
        new NotFoundException('Password reset is unavailable.'),
      );
    }
    return Promise.reject(
      new NotImplementedException('Password reset delivery is not configured.'),
    );
  }

  /** Returns the name of the refresh cookie used by this module. */
  cookieName(): string {
    return REFRESH_COOKIE;
  }

  /** Issues a signed access token and the fixed response metadata. */
  private async response(
    userId: string,
    activeOrgId: string | null,
    familyId: string,
  ): Promise<AuthResponse> {
    return {
      accessToken: await this.tokens.issue(userId, activeOrgId, familyId),
      tokenType: 'Bearer',
      expiresIn: this.config.getOrThrow<number>('JWT_ACCESS_TTL_SECONDS'),
      mfaRequired: false,
    };
  }

  private validateConsents(dto: RegisterDto): void {
    const expected = new Map([
      [
        'TERMS_OF_SERVICE',
        this.config.getOrThrow<string>('TERMS_POLICY_VERSION'),
      ],
      [
        'PRIVACY_NOTICE',
        this.config.getOrThrow<string>('PRIVACY_POLICY_VERSION'),
      ],
    ]);
    if (
      !Array.isArray(dto.consents) ||
      dto.consents.length !== 2 ||
      new Set(dto.consents.map((consent) => consent.purpose)).size !== 2 ||
      dto.consents.some(
        (consent) => expected.get(consent.purpose) !== consent.policyVersion,
      )
    ) {
      throw new ConflictException(
        'Current required consent versions must be accepted.',
      );
    }
  }

  private async auditLoginFailure(
    userId: string | undefined,
    requestId: string | undefined,
    result: string,
  ): Promise<void> {
    await this.contexts.run({}, async (tx) =>
      this.audit.record(tx, {
        action: 'auth.login.failure',
        entityType: 'user',
        actorUserId: userId,
        ...(userId ? { entityId: userId } : {}),
        ...(requestId ? { requestId } : {}),
        metadata: { result },
      }),
    );
  }

  private genericLoginError(): UnauthorizedException {
    return new UnauthorizedException('Invalid email or password.');
  }

  private newRefreshToken(userId: string, familyId: string): string {
    return `${userId}.${familyId}.${randomBytes(32).toString('base64url')}`;
  }

  private refreshRow(
    userId: string,
    familyId: string,
    token: string,
    activeOrganisationId: string | null = null,
  ): Prisma.RefreshTokenCreateInput {
    const expiresAt = new Date(
      Date.now() +
        this.config.getOrThrow<number>('JWT_REFRESH_TTL_SECONDS') * 1000,
    );
    return {
      user: { connect: { id: userId } },
      familyId,
      tokenHash: sha256(token),
      expiresAt,
      ...(activeOrganisationId
        ? { activeOrganisationId }
        : {}),
    };
  }
}

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function parseRefreshToken(
  raw: string,
): { userId: string; familyId: string } | null {
  if (raw.length > 512) return null;
  const uuid =
    '[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}';
  const match = new RegExp(
    `^(${uuid})\\.(${uuid})\\.([A-Za-z0-9_-]{43})$`,
    'i',
  ).exec(raw);
  if (!match?.[1] || !match[2]) return null;
  return { userId: match[1], familyId: match[2] };
}

function lockUntil(failedCount: number): Date | null {
  const lockMinutes =
    failedCount >= 12
      ? 120
      : failedCount >= 10
        ? 30
        : failedCount >= 8
          ? 5
          : failedCount >= 5
            ? 1
            : 0;
  return lockMinutes ? new Date(Date.now() + lockMinutes * 60_000) : null;
}
