import {
  ForbiddenException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import {
  OrganisationVerificationStatus,
} from '@prisma/client';
import { AuditService } from '../audit/audit.service.js';
import { DomainException } from '../common/errors/domain.exception.js';
import { DbContextService } from '../prisma/db-context.service.js';
import type { AuthPrincipal } from '../auth/auth.types.js';
import type {
  AcceptInvitationDto,
  CreateInvitationDto,
  CreateOrganisationDto,
  UpdateOrganisationDto,
  UpdateMemberRoleDto,
  VerifyOrganisationDto,
} from './organisations.dto.js';
import { OrganisationsRepository } from './organisations.repository.js';
import { NotificationEventsService } from '../notifications/notification-events.service.js';

/** Organisation onboarding, discovery and profile operations. */
@Injectable()
export class OrganisationsService {
  /** Creates the organisation use cases. */
  constructor(
    private readonly contexts: DbContextService,
    private readonly organisations: OrganisationsRepository,
    private readonly audit: AuditService,
    private readonly notifications: NotificationEventsService,
  ) {}

  /** Creates a pending organisation and its creator's ORG_ADMIN membership atomically. */
  async create(
    principal: AuthPrincipal,
    dto: CreateOrganisationDto,
    requestId?: string,
  ) {
    const organisationId = randomUUID();
    return this.contexts.runAsNewOrg(
      principal.userId,
      organisationId,
      async (tx) => {
        const organisation = await this.organisations.create(tx, {
          id: organisationId,
          name: dto.name,
          type: dto.type,
          countryCode: dto.countryCode,
          ...(dto.registrationNumber !== undefined
            ? { registrationNumber: dto.registrationNumber }
            : {}),
          verificationStatus: 'PENDING',
          members: {
            create: {
              user: { connect: { id: principal.userId } },
              role: 'ORG_ADMIN',
            },
          },
        });
        await this.audit.record(tx, {
          organisationId,
          actorUserId: principal.userId,
          action: 'organisation.created',
          entityType: 'organisation',
          entityId: organisationId,
          ...(requestId ? { requestId } : {}),
          metadata: { eventType: 'organisation.created', status: 'PENDING' },
        });
        return organisation;
      },
    );
  }

  /** Lists verified organisations publicly; only platform admins can filter status. */
  async list(
    principal: AuthPrincipal | undefined,
    rawStatus?: string,
  ) {
    const status = rawStatus
      ? OrganisationVerificationStatus[rawStatus as keyof typeof OrganisationVerificationStatus]
      : undefined;
    if (rawStatus && !status) {
      throw new DomainException('VALIDATION_ERROR', 'Invalid status filter.', 400);
    }
    if (status && principal?.platformRole !== 'ADMIN') {
      throw new ForbiddenException('Permission denied.');
    }
    if (principal?.platformRole === 'ADMIN') {
      return this.contexts.runAsPrincipal(principal, (tx) =>
        this.organisations.listForAdmin(tx, status),
      );
    }
    const query = async (tx: Parameters<Parameters<DbContextService['run']>[1]>[0]) =>
      this.organisations.listVerified(tx, 100);
    if (principal) {
      return this.contexts.runAsUser(
        principal.userId,
        principal.activeOrganisationId ?? undefined,
        query,
      );
    }
    return this.contexts.run({}, query);
  }

  /** Returns full details to members/admins and a minimal public DTO otherwise. */
  async findOne(id: string, principal?: AuthPrincipal) {
    if (principal?.platformRole === 'ADMIN') {
      return this.contexts.runAsPrincipalInOrganisation(
        principal,
        id,
        async (tx) => {
          const row = await this.organisations.findById(tx, id);
          if (!row || row.deletedAt) throw new NotFoundException();
          return row;
        },
      );
    }
    if (principal) {
      try {
        return await this.contexts.runAsPrincipalInOrganisation(
          principal,
          id,
          async (tx) => {
            const row = await this.organisations.findById(tx, id);
            if (!row || row.deletedAt) throw new NotFoundException();
            return row;
          },
        );
      } catch (error) {
        if (!(error instanceof DomainException) || error.statusCode !== 404) {
          throw error;
        }
      }
    }
    const row = principal
      ? await this.contexts.runAsUser(
          principal.userId,
          principal.activeOrganisationId ?? undefined,
          (tx) => this.organisations.findById(tx, id),
        )
      : await this.contexts.run({}, (tx) => this.organisations.findById(tx, id));
    if (!row || row.deletedAt || row.verificationStatus !== 'VERIFIED') {
      throw new NotFoundException();
    }
    return {
      id: row.id,
      name: row.name,
      type: row.type,
      countryCode: row.countryCode,
      verificationStatus: row.verificationStatus,
    };
  }

  /** Updates allow-listed organisation profile fields for an ORG_ADMIN or platform admin. */
  async update(
    principal: AuthPrincipal,
    id: string,
    dto: UpdateOrganisationDto,
    requestId?: string,
  ) {
    return this.contexts.runAsPrincipalInOrganisation(
      principal,
      id,
      async (tx, _afterCommit, role) => {
        if (principal.platformRole !== 'ADMIN' && role !== 'ORG_ADMIN') {
          throw new ForbiddenException('Permission denied.');
        }
        const current = await this.organisations.findById(tx, id);
        if (!current || current.deletedAt) throw new NotFoundException();
        const updated = await this.organisations.update(tx, id, {
          ...(dto.name !== undefined ? { name: dto.name } : {}),
          ...(dto.type !== undefined ? { type: dto.type } : {}),
          ...(dto.countryCode !== undefined
            ? { countryCode: dto.countryCode }
            : {}),
          ...(dto.registrationNumber !== undefined
            ? { registrationNumber: dto.registrationNumber }
            : {}),
        });
        await this.audit.record(tx, {
          organisationId: id,
          actorUserId: principal.userId,
          action: 'organisation.updated',
          entityType: 'organisation',
          entityId: id,
          ...(requestId ? { requestId } : {}),
          metadata: { eventType: 'organisation.profile.updated' },
        });
        return updated;
      },
      {},
      requestId,
    );
  }

  /** Applies an audited platform-admin verification decision. */
  async verify(
    principal: AuthPrincipal,
    id: string,
    dto: VerifyOrganisationDto,
    requestId?: string,
  ) {
    if (principal.platformRole !== 'ADMIN') {
      throw new ForbiddenException('Permission denied.');
    }
    return this.contexts.runAsPrincipalInOrganisation(
      principal,
      id,
      async (tx) => {
        const current = await this.organisations.findById(tx, id);
        if (!current || current.deletedAt) throw new NotFoundException();
        const updated = await this.organisations.update(tx, id, {
          verificationStatus: dto.status,
          verifiedAt: dto.status === 'VERIFIED' ? new Date() : null,
        });
        await this.audit.record(tx, {
          organisationId: id,
          actorUserId: principal.userId,
          action: 'organisation.verification.changed',
          entityType: 'organisation',
          entityId: id,
          ...(requestId ? { requestId } : {}),
          metadata: {
            fromStatus: current.verificationStatus,
            toStatus: updated.verificationStatus,
            reason: dto.reasonCode,
          },
        });
        return updated;
      },
      {},
      requestId,
    );
  }

  /** Lists members only after verifying the caller belongs to this route tenant. */
  members(principal: AuthPrincipal, organisationId: string) {
    return this.contexts.runAsPrincipalInOrganisation(principal, organisationId, (tx) => this.organisations.listMembers(tx, organisationId));
  }

  /** Changes a member role while holding the organisation lock for last-admin safety. */
  async updateMember(principal: AuthPrincipal, organisationId: string, memberId: string, dto: UpdateMemberRoleDto, requestId?: string) {
    return this.contexts.runAsPrincipalInOrganisation(principal, organisationId, async (tx, _after, role) => {
      if (principal.platformRole !== 'ADMIN' && role !== 'ORG_ADMIN') throw new ForbiddenException();
      const member = await this.organisations.findMember(tx, organisationId, memberId);
      if (!member) throw new NotFoundException();
      if (member.userId === principal.userId && dto.role === 'ORG_ADMIN' && member.role !== 'ORG_ADMIN') throw new ForbiddenException('Self-escalation is not allowed.');
      if (member.role === 'ORG_ADMIN' && dto.role !== 'ORG_ADMIN' && await this.organisations.countAdministrators(tx, organisationId) <= 1) throw new ConflictException('The last organisation administrator cannot be demoted.');
      const changed = await this.organisations.updateMemberRole(tx, memberId, dto.role);
      await this.audit.record(tx, { organisationId, actorUserId: principal.userId, action: 'organisation.member.role_changed', entityType: 'organisation_member', entityId: memberId, ...(requestId ? { requestId } : {}), metadata: { fromStatus: member.role, toStatus: dto.role, eventType: 'member.role.changed' } });
      return changed;
    }, { lockOrganisation: true }, requestId);
  }

  /** Removes a membership while preventing concurrent removal of every administrator. */
  async removeMember(principal: AuthPrincipal, organisationId: string, memberId: string, requestId?: string) {
    return this.contexts.runAsPrincipalInOrganisation(principal, organisationId, async (tx, _after, role) => {
      if (principal.platformRole !== 'ADMIN' && role !== 'ORG_ADMIN') throw new ForbiddenException();
      const member = await this.organisations.findMember(tx, organisationId, memberId); if (!member) throw new NotFoundException();
      if (member.role === 'ORG_ADMIN' && await this.organisations.countAdministrators(tx, organisationId) <= 1) throw new ConflictException('The last organisation administrator cannot be removed.');
      await this.organisations.removeMember(tx, memberId);
      await this.audit.record(tx, { organisationId, actorUserId: principal.userId, action: 'organisation.member.removed', entityType: 'organisation_member', entityId: memberId, ...(requestId ? { requestId } : {}), metadata: { eventType: 'member.removed' } });
      return { removed: true };
    }, { lockOrganisation: true }, requestId);
  }

  /** Creates a one-time invitation, storing only token and normalized email digests. */
  async invite(principal: AuthPrincipal, organisationId: string, dto: CreateInvitationDto, requestId?: string) {
    let invitationId = '';
    const secret = randomBytes(32).toString('base64url'); const token = `${organisationId}.${secret}`;
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const emailHash = createHash('sha256').update(dto.email.trim().toLowerCase()).digest('hex');
    await this.contexts.runAsPrincipalInOrganisation(principal, organisationId, async (tx, afterCommit, role) => {
      if (principal.platformRole !== 'ADMIN' && role !== 'ORG_ADMIN') throw new ForbiddenException();
      const now = new Date(); await this.organisations.revokePendingInvitations(tx, organisationId, emailHash, now);
      const created = await this.organisations.createInvitation(tx, { organisation: { connect: { id: organisationId } }, createdBy: { connect: { id: principal.userId } }, tokenHash, emailHash, role: dto.role, expiresAt: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000) });
      invitationId = created.id;
      await this.audit.record(tx, { organisationId, actorUserId: principal.userId, action: 'organisation.invitation.created', entityType: 'organisation_invitation', entityId: created.id, ...(requestId ? { requestId } : {}), metadata: { eventType: 'invitation.created', status: dto.role } });
      afterCommit(() => this.notifications.invitationCreated(created.id));
    }, {}, requestId);
    return { invitationId, token, expiresInSeconds: 604800 };
  }

  /** Accepts a non-expired invitation only for the currently authenticated user's email. */
  async acceptInvitation(principal: AuthPrincipal, dto: AcceptInvitationDto, requestId?: string) {
    const [organisationId, secret, extra] = dto.token.split('.');
    if (!organisationId || !secret || extra || !/^[0-9a-f-]{36}$/i.test(organisationId) || !/^[A-Za-z0-9_-]{43}$/.test(secret)) throw new NotFoundException();
    const tokenHash = createHash('sha256').update(dto.token).digest('hex');
    return this.contexts.runAsUser(principal.userId, organisationId, async (tx) => {
      const user = await tx.user.findFirst({ where: { id: principal.userId, status: 'ACTIVE', deletedAt: null }, select: { email: true } }); if (!user) throw new ForbiddenException();
      const rows = await this.organisations.findInvitationForUpdate(tx, organisationId, tokenHash); const invitation = rows[0];
      if (!invitation || invitation.revoked_at || invitation.accepted_at || invitation.expires_at <= new Date() || invitation.email_hash !== createHash('sha256').update(user.email.toLowerCase()).digest('hex')) throw new NotFoundException();
      const org = await this.organisations.findById(tx, organisationId); if (!org || org.deletedAt) throw new NotFoundException();
      if (await this.organisations.memberSummary(tx, organisationId, principal.userId)) throw new ConflictException('Already a member.');
      await this.organisations.createMember(tx, { userId: principal.userId, organisationId, role: invitation.role });
      await this.organisations.acceptInvitation(tx, invitation.id, new Date());
      await this.audit.record(tx, { organisationId, actorUserId: principal.userId, action: 'organisation.invitation.accepted', entityType: 'organisation_invitation', entityId: invitation.id, ...(requestId ? { requestId } : {}), metadata: { eventType: 'invitation.accepted', status: invitation.role } });
      return { accepted: true, organisationId, role: invitation.role };
    }, requestId);
  }

  async listAdmin(
    p: AuthPrincipal,
    options: {
      verificationStatus?: string;
      cursor?: string;
      limit: number;
    },
  ) {
    if (p.platformRole !== 'ADMIN') throw new ForbiddenException();
    const { verificationStatus, cursor, limit } = options;
    let status: OrganisationVerificationStatus | undefined;
    if (verificationStatus) {
      status = OrganisationVerificationStatus[verificationStatus as keyof typeof OrganisationVerificationStatus];
      if (!status) throw new (await import('../common/errors/domain.exception.js')).DomainException('VALIDATION_ERROR', 'Invalid verification status filter.', 400);
    }
    return this.contexts.runAsPrincipal(p, async (tx) => {
      const rows = await this.organisations.listForAdmin(tx, status);
      const hasMore = rows.length > limit;
      const page = rows.slice(0, limit).map((o) => ({
        ...o,
        ownerId: '', // Will be populated below if needed
      }));
      // Fetch owner info separately for the page
      const ownerIds = await Promise.all(page.map(async (o) => {
        const member = await tx.organisationMember.findFirst({
          where: { organisationId: o.id, role: 'ORG_ADMIN' },
          select: { userId: true },
          orderBy: { createdAt: 'asc' },
        });
        return member?.userId ?? '';
      }));
      return { items: page.map((o, i) => ({ ...o, ownerId: ownerIds[i] })), nextCursor: hasMore ? page.at(-1)?.id ?? null : null };
    });
  }
}
