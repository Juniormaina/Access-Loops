import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { AuditService } from '../audit/audit.service.js';
import type { AuthPrincipal } from '../auth/auth.types.js';
import { DbContextService } from '../prisma/db-context.service.js';
import { UsersRepository } from './users.repository.js';
import type {
  GrantHealthDataConsentDto,
  UpdateMyProfileDto,
  UpdateUserStatusDto,
} from './users.dto.js';
@Injectable()
export class UsersService {
  constructor(
    private readonly contexts: DbContextService,
    private readonly repo: UsersRepository,
    private readonly audit: AuditService,
    private readonly config: ConfigService,
  ) {}
  async grantHealthDataConsent(
    p: AuthPrincipal,
    _dto: GrantHealthDataConsentDto,
    requestId?: string,
  ) {
    const version = this.config.getOrThrow<string>(
      'HEALTH_DATA_POLICY_VERSION',
    );
    return this.contexts.runAsUser(
      p.userId,
      p.activeOrganisationId ?? undefined,
      async (tx) => {
        if (await this.repo.hasActiveHealthDataConsent(tx, p.userId, version))
          throw new ConflictException('Active consent already exists.');
        const consent = await this.repo.grantHealthDataConsent(
          tx,
          p.userId,
          version,
        );
        await this.audit.record(tx, {
          actorUserId: p.userId,
          action: 'user.health_data_consent.granted',
          entityType: 'consent_record',
          entityId: consent.id,
          ...(requestId ? { requestId } : {}),
          metadata: { policyVersion: version, eventType: 'consent.granted' },
        });
        return {
          accepted: true,
          policyVersion: version,
          grantedAt: consent.grantedAt,
        };
      },
      requestId,
    );
  }
  async withdrawHealthDataConsent(p: AuthPrincipal, requestId?: string) {
    const now = new Date();
    return this.contexts.runAsUser(
      p.userId,
      p.activeOrganisationId ?? undefined,
      async (tx) => {
        const result = await this.repo.withdrawHealthDataConsent(
          tx,
          p.userId,
          now,
        );
        const cleared = await this.repo.clearRequestJustifications(
          tx,
          p.userId,
        );
        await this.audit.record(tx, {
          actorUserId: p.userId,
          action: 'user.health_data_consent.withdrawn',
          entityType: 'consent_record',
          ...(requestId ? { requestId } : {}),
          metadata: { count: result.count, eventType: 'consent.withdrawn' },
        });
        return {
          withdrawn: true,
          count: result.count,
          justificationsCleared: cleared.count,
        };
      },
      requestId,
    );
  }
  me(p: AuthPrincipal) {
    return this.contexts.runAsUser(
      p.userId,
      p.activeOrganisationId ?? undefined,
      async (tx) => {
        const u = await this.repo.findMe(tx, p.userId);
        if (!u || u.deletedAt) throw new NotFoundException();
        return {
          id: u.id,
          email: u.email,
          fullName: u.fullName,
          platformRole: u.platformRole,
          status: u.status,
          activeOrganisationId: u.activeOrganisationId,
          memberships: (u.memberships ?? [])
            .filter((m: any) => !m.organisation?.deletedAt)
            .map((m: any) => ({
              organisationId: m.organisationId,
              role: m.role,
              name: m.organisation?.name ?? '',
            })),
          createdAt: u.createdAt,
          deletedAt: u.deletedAt,
        };
      },
    );
  }
  updateMe(p: AuthPrincipal, d: UpdateMyProfileDto, requestId?: string) {
    return this.contexts.runAsUser(
      p.userId,
      p.activeOrganisationId ?? undefined,
      async (tx) => {
        const user = await this.repo.updateName(tx, p.userId, d.fullName);
        await this.audit.record(tx, {
          actorUserId: p.userId,
          action: 'user.profile.updated',
          entityType: 'user',
          entityId: p.userId,
          ...(requestId ? { requestId } : {}),
          metadata: { eventType: 'user.profile.updated' },
        });
        return user;
      },
      requestId,
    );
  }
  async deleteMe(p: AuthPrincipal, requestId?: string) {
    return this.contexts.runAsUser(
      p.userId,
      p.activeOrganisationId ?? undefined,
      async (tx) => {
        if (await this.repo.hasActiveLoan(tx, p.userId))
          throw new ConflictException(
            'An active loan prevents account deletion.',
          );
        await this.repo.anonymise(
          tx,
          p.userId,
          `deleted+${randomUUID()}@deleted.accessloop.invalid`,
          new Date(),
        );
        await tx.refreshToken.updateMany({
          where: { userId: p.userId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
        await this.audit.record(tx, {
          actorUserId: p.userId,
          action: 'user.deleted',
          entityType: 'user',
          entityId: p.userId,
          ...(requestId ? { requestId } : {}),
          metadata: { eventType: 'user.soft_deleted' },
        });
        return { deleted: true };
      },
      requestId,
    );
  }
  exportMe(p: AuthPrincipal) {
    return this.contexts.runAsUser(
      p.userId,
      p.activeOrganisationId ?? undefined,
      (tx) => this.repo.exportBasic(tx, p.userId),
    );
  }
  async setStatus(
    p: AuthPrincipal,
    id: string,
    d: UpdateUserStatusDto,
    requestId?: string,
  ) {
    if (p.platformRole !== 'ADMIN') throw new ForbiddenException();
    return this.contexts.runAsPrincipal(
      p,
      async (tx) => {
        const current = await this.repo.findStatus(tx, id);
        if (!current || current.deletedAt) throw new NotFoundException();
        const u = await this.repo.updateStatus(tx, id, d.status);
        if (d.status === 'SUSPENDED')
          await tx.refreshToken.updateMany({
            where: { userId: id, revokedAt: null },
            data: { revokedAt: new Date() },
          });
        await this.audit.record(tx, {
          actorUserId: p.userId,
          action: 'user.status.changed',
          entityType: 'user',
          entityId: id,
          ...(requestId ? { requestId } : {}),
          metadata: {
            fromStatus: current.status,
            toStatus: d.status,
            eventType: 'user.status.changed',
          },
        });
        return u;
      },
      requestId,
    );
  }

  async listAdmin(
    p: AuthPrincipal,
    options: {
      platformRole?: 'USER' | 'ADMIN';
      status?: 'ACTIVE' | 'SUSPENDED';
      cursor?: string;
      limit: number;
    },
  ) {
    if (p.platformRole !== 'ADMIN') throw new ForbiddenException();
    return this.contexts.runAsPrincipal(p, async (tx) => {
      const rows = await this.repo.listForAdmin(tx, options);
      const hasMore = rows.length > options.limit;
      const page = rows.slice(0, options.limit).map((u) => ({
        ...u,
        memberships: u.memberships.map((m) => ({
          organisationId: m.organisationId,
          role: m.role,
          name: m.organisation?.name ?? '',
        })),
      }));
      return { items: page, nextCursor: hasMore ? page.at(-1)?.id ?? null : null };
    });
  }
}
