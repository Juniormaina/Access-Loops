import { Injectable } from '@nestjs/common';
import { type UserStatus } from '@prisma/client';
import type { Prisma } from '@prisma/client';

/** Prisma operations for self-service and platform-admin account workflows. */
@Injectable()
export class UsersRepository {
  /** Checks whether a user has current, non-withdrawn health-data consent. */
  hasActiveHealthDataConsent(
    tx: Prisma.TransactionClient,
    userId: string,
    policyVersion: string,
  ) {
    return tx.consentRecord
      .findFirst({
        where: {
          userId,
          purpose: 'HEALTH_DATA_PROCESSING',
          policyVersion,
          withdrawnAt: null,
        },
        select: { id: true },
      })
      .then((row) => row !== null);
  }

  /** Records the user's explicit grant for the active notice version. */
  grantHealthDataConsent(
    tx: Prisma.TransactionClient,
    userId: string,
    policyVersion: string,
  ) {
    return tx.consentRecord.create({
      data: { userId, purpose: 'HEALTH_DATA_PROCESSING', policyVersion },
    });
  }

  /** Withdraws every active health-data processing consent for this user. */
  withdrawHealthDataConsent(
    tx: Prisma.TransactionClient,
    userId: string,
    at: Date,
  ) {
    return tx.consentRecord.updateMany({
      where: { userId, purpose: 'HEALTH_DATA_PROCESSING', withdrawnAt: null },
      data: { withdrawnAt: at },
    });
  }
  /** Removes stored encrypted justification when health-data consent is withdrawn. */
  clearRequestJustifications(tx: Prisma.TransactionClient, userId: string) {
    return tx.deviceRequest.updateMany({
      where: { userId, justificationCiphertext: { not: null } },
      data: { justificationCiphertext: null, encryptionKeyId: null },
    });
  }
  /** Returns the user's profile for self-service operations. */
  findMe(tx: Prisma.TransactionClient, userId: string) {
    return tx.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        fullName: true,
        platformRole: true,
        status: true,
        activeOrganisationId: true,
        createdAt: true,
        deletedAt: true,
        memberships: {
          select: {
            organisationId: true,
            role: true,
            organisation: { select: { name: true } },
          },
        },
      },
    });
  }

  /** Updates only profile fields explicitly allowed by the service. */
  updateName(tx: Prisma.TransactionClient, userId: string, fullName: string) {
    return tx.user.update({ where: { id: userId }, data: { fullName } });
  }

  /** Returns true when the user still has an active loan. */
  hasActiveLoan(
    tx: Prisma.TransactionClient,
    userId: string,
  ): Promise<boolean> {
    return tx.loan
      .findFirst({
        where: { borrowerId: userId, status: 'ACTIVE' },
        select: { id: true },
      })
      .then((row) => row !== null);
  }

  /** Soft-deletes and anonymises the user without deleting historical relations. */
  anonymise(
    tx: Prisma.TransactionClient,
    userId: string,
    unusableEmail: string,
    at: Date,
  ) {
    return tx.user.update({
      where: { id: userId },
      data: {
        email: unusableEmail,
        fullName: 'Deleted account',
        status: 'SUSPENDED',
        deletedAt: at,
      },
    });
  }

  /** Returns the minimal user row needed for a status transition. */
  findStatus(tx: Prisma.TransactionClient, userId: string) {
    return tx.user.findUnique({
      where: { id: userId },
      select: { id: true, status: true, deletedAt: true },
    });
  }

  /** Updates status after the caller verified the target and role. */
  updateStatus(
    tx: Prisma.TransactionClient,
    userId: string,
    status: UserStatus,
  ) {
    return tx.user.update({ where: { id: userId }, data: { status } });
  }

  /** Produces a bounded basic data-subject export without credentials or justification. */
  exportBasic(tx: Prisma.TransactionClient, userId: string) {
    return tx.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        fullName: true,
        createdAt: true,
        consents: {
          select: {
            purpose: true,
            policyVersion: true,
            grantedAt: true,
            withdrawnAt: true,
          },
          orderBy: { grantedAt: 'asc' },
          take: 500,
        },
        memberships: {
          select: {
            organisationId: true,
            role: true,
            organisation: { select: { name: true } },
          },
          take: 500,
        },
        requests: {
          select: {
            id: true,
            deviceId: true,
            organisationId: true,
            status: true,
            requestedStartsAt: true,
            requestedDueAt: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'asc' },
          take: 5_000,
        },
        loans: {
          select: {
            id: true,
            deviceId: true,
            organisationId: true,
            status: true,
            startsAt: true,
            dueAt: true,
            returnedAt: true,
          },
          orderBy: { createdAt: 'asc' },
          take: 5_000,
        },
      },
    });
  }

  /** Lists users for platform admin with keyset pagination and optional filters. */
  listForAdmin(
    tx: Prisma.TransactionClient,
    options: {
      platformRole?: 'USER' | 'ADMIN';
      status?: 'ACTIVE' | 'SUSPENDED';
      cursor?: string;
      limit: number;
    },
  ) {
    const { platformRole, status, cursor, limit } = options;
    return tx.user.findMany({
      where: {
        deletedAt: null,
        ...(platformRole ? { platformRole } : {}),
        ...(status ? { status } : {}),
        ...(cursor ? { id: { lt: cursor } } : {}),
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        platformRole: true,
        status: true,
        activeOrganisationId: true,
        createdAt: true,
        deletedAt: true,
        memberships: {
          select: {
            organisationId: true,
            role: true,
            organisation: { select: { name: true } },
          },
          take: 10,
        },
      },
      orderBy: { id: 'desc' },
      take: limit + 1,
    });
  }
}
