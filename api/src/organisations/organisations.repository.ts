import { Injectable } from '@nestjs/common';
import { Prisma, type OrganisationVerificationStatus, type OrgRole } from '@prisma/client';

/** Prisma operations for tenant, membership, and invitation rows. */
@Injectable()
export class OrganisationsRepository {
  /** Creates an organisation using the caller's transaction. */
  create(tx: Prisma.TransactionClient, data: Prisma.OrganisationCreateInput) {
    return tx.organisation.create({ data });
  }

  /** Finds an organisation by id under the caller's RLS context. */
  findById(tx: Prisma.TransactionClient, id: string) {
    return tx.organisation.findUnique({ where: { id } });
  }

  /** Lists only verified, visible public organisation fields. */
  listVerified(tx: Prisma.TransactionClient, take: number) {
    return tx.organisation.findMany({
      where: { verificationStatus: 'VERIFIED', deletedAt: null },
      select: { id: true, name: true, type: true, countryCode: true, verificationStatus: true },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      take,
    });
  }

  /** Lists organisations for a platform administrator with optional status filter. */
  listForAdmin(tx: Prisma.TransactionClient, status?: OrganisationVerificationStatus) {
    return tx.organisation.findMany({
      where: { ...(status ? { verificationStatus: status } : {}), deletedAt: null },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 100,
    });
  }

  /** Updates allow-listed profile fields. */
  update(
    tx: Prisma.TransactionClient,
    id: string,
    data: Prisma.OrganisationUpdateInput,
  ) {
    return tx.organisation.update({ where: { id }, data });
  }

  /** Lists member profiles without exposing their email addresses. */
  listMembers(tx: Prisma.TransactionClient, organisationId: string) {
    return tx.organisationMember.findMany({
      where: { organisationId },
      select: {
        id: true,
        userId: true,
        role: true,
        createdAt: true,
        user: { select: { fullName: true, deletedAt: true } },
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      take: 500,
    });
  }

  /** Finds one membership scoped to the route organisation. */
  findMember(tx: Prisma.TransactionClient, organisationId: string, memberId: string) {
    return tx.organisationMember.findFirst({
      where: { id: memberId, organisationId },
      select: { id: true, userId: true, role: true },
    });
  }

  /** Counts administrators while the caller holds the organisation row lock. */
  countAdministrators(tx: Prisma.TransactionClient, organisationId: string) {
    return tx.organisationMember.count({
      where: { organisationId, role: 'ORG_ADMIN' },
    });
  }

  /** Updates one role after service-level target ownership checks. */
  updateMemberRole(tx: Prisma.TransactionClient, id: string, role: OrgRole) {
    return tx.organisationMember.update({ where: { id }, data: { role } });
  }

  /** Removes one organisation membership; callers enforce last-admin protection. */
  removeMember(tx: Prisma.TransactionClient, id: string) {
    return tx.organisationMember.delete({ where: { id } });
  }

  /** Creates an organisation membership from an accepted invitation. */
  createMember(
    tx: Prisma.TransactionClient,
    data: { userId: string; organisationId: string; role: OrgRole },
  ) {
    return tx.organisationMember.create({ data });
  }

  /** Revokes earlier unaccepted invitations for the same target in this org. */
  revokePendingInvitations(
    tx: Prisma.TransactionClient,
    organisationId: string,
    emailHash: string,
    revokedAt: Date,
  ) {
    return tx.organisationInvitation.updateMany({
      where: { organisationId, emailHash, acceptedAt: null, revokedAt: null },
      data: { revokedAt },
    });
  }

  /** Creates a hashed, one-time invitation. */
  createInvitation(tx: Prisma.TransactionClient, data: Prisma.OrganisationInvitationCreateInput) {
    return tx.organisationInvitation.create({ data });
  }

  /** Locks one invitation row while validating and accepting its token. */
  findInvitationForUpdate(tx: Prisma.TransactionClient, organisationId: string, tokenHash: string) {
    return tx.$queryRaw<Array<{
      id: string;
      organisation_id: string;
      created_by_id: string;
      email_hash: string;
      role: OrgRole;
      expires_at: Date;
      accepted_at: Date | null;
      revoked_at: Date | null;
    }>>`
      SELECT id, organisation_id, created_by_id, email_hash, role,
             expires_at, accepted_at, revoked_at
      FROM organisation_invitations
      WHERE organisation_id = ${organisationId}::uuid
        AND token_hash = ${tokenHash}
      FOR UPDATE
    `;
  }

  /** Marks an invitation accepted without changing its immutable grant fields. */
  acceptInvitation(tx: Prisma.TransactionClient, id: string, acceptedAt: Date) {
    return tx.organisationInvitation.updateMany({
      where: { id, acceptedAt: null, revokedAt: null },
      data: { acceptedAt },
    });
  }

  /** Returns a safe id/role tuple for a member existence check. */
  memberSummary(
    tx: Prisma.TransactionClient,
    organisationId: string,
    userId: string,
  ) {
    return tx.organisationMember.findUnique({
      where: { userId_organisationId: { userId, organisationId } },
      select: { id: true, role: true },
    });
  }
}
