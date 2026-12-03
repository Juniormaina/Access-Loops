import { Injectable } from '@nestjs/common';
import type {
  ConditionGrade,
  DeviceStatus,
  Prisma,
  RequestStatus,
} from '@prisma/client';

/** Transaction-client queries for requests, loans, devices and immutable inspections. */
@Injectable()
export class WorkflowRepository {
  /** Checks current consent before processing encrypted request justification. */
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
  /** Locks inventory first; FOR UPDATE serializes writers that change device availability. */
  async lockDevice(tx: Prisma.TransactionClient, id: string) {
    await tx.$queryRaw`SELECT id FROM assistive_devices WHERE id = ${id}::uuid FOR UPDATE`;
    return tx.assistiveDevice.findUnique({ where: { id } });
  }
  /** Locks a request after its device row has been locked. */
  async lockRequest(tx: Prisma.TransactionClient, id: string) {
    await tx.$queryRaw`SELECT id FROM device_requests WHERE id = ${id}::uuid FOR UPDATE`;
    return tx.deviceRequest.findUnique({ where: { id } });
  }
  /** Reads a loan only to learn the device key before taking locks in canonical order. */
  findLoan(tx: Prisma.TransactionClient, id: string) {
    return tx.loan.findUnique({ where: { id } });
  }
  /** Locks the request before locking its loan, preserving device -> request -> loan order. */
  async lockLoan(tx: Prisma.TransactionClient, id: string) {
    const loan = await tx.loan.findUnique({
      where: { id },
      select: { requestId: true },
    });
    if (!loan) return null;
    await tx.$queryRaw`SELECT id FROM device_requests WHERE id = ${loan.requestId}::uuid FOR UPDATE`;
    await tx.$queryRaw`SELECT id FROM loans WHERE id = ${id}::uuid FOR UPDATE`;
    return tx.loan.findUnique({ where: { id } });
  }
  /** Counts pending and approved requests against a per-user cap. */
  countOpenRequests(tx: Prisma.TransactionClient, userId: string) {
    return tx.deviceRequest.count({
      where: {
        userId,
        OR: [
          { status: 'PENDING' },
          {
            status: 'APPROVED',
            loan: { is: { status: { in: ['SCHEDULED', 'ACTIVE'] } } },
          },
        ],
      },
    });
  }
  /** Serializes per-user request-cap checks across concurrent creates. */
  lockRequester(tx: Prisma.TransactionClient, userId: string) {
    return tx.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
  }
  /** Creates a request with its preallocated AAD record id. */
  createRequest(
    tx: Prisma.TransactionClient,
    data: Prisma.DeviceRequestUncheckedCreateInput,
  ) {
    return tx.deviceRequest.create({
      data,
      select: {
        id: true,
        userId: true,
        deviceId: true,
        organisationId: true,
        status: true,
        requestedStartsAt: true,
        requestedDueAt: true,
        createdAt: true,
      },
    });
  }
  /** Lists a requester's safe own rows. */
  listOwnRequests(
    tx: Prisma.TransactionClient,
    userId: string,
    take: number,
    cursor?: { createdAt: Date; id: string },
  ) {
    return tx.deviceRequest.findMany({
      where: {
        userId,
        ...(cursor
          ? {
              OR: [
                { createdAt: { lt: cursor.createdAt } },
                { createdAt: cursor.createdAt, id: { lt: cursor.id } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        deviceId: true,
        organisationId: true,
        status: true,
        requestedStartsAt: true,
        requestedDueAt: true,
        createdAt: true,
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take,
    });
  }
  /** Lists tenant requests without encrypted justification. */
  listOrganisationRequests(
    tx: Prisma.TransactionClient,
    organisationId: string,
    status: RequestStatus | undefined,
    take: number,
    cursor?: { createdAt: Date; id: string },
  ) {
    return tx.deviceRequest.findMany({
      where: {
        organisationId,
        ...(status ? { status } : {}),
        ...(cursor
          ? {
              OR: [
                { createdAt: { lt: cursor.createdAt } },
                { createdAt: cursor.createdAt, id: { lt: cursor.id } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        userId: true,
        deviceId: true,
        status: true,
        requestedStartsAt: true,
        requestedDueAt: true,
        createdAt: true,
        device: { select: { name: true } },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take,
    });
  }
  /** Reads a request detail, including ciphertext only inside the authorized service. */
  findRequest(tx: Prisma.TransactionClient, id: string) {
    return tx.deviceRequest.findUnique({ where: { id } });
  }
  /** Changes only workflow-owned request fields after state-machine validation. */
  updateRequest(
    tx: Prisma.TransactionClient,
    id: string,
    data: Prisma.DeviceRequestUpdateInput,
  ) {
    return tx.deviceRequest.update({ where: { id }, data });
  }
  /** Inserts the scheduled loan from an approved request. */
  createLoan(
    tx: Prisma.TransactionClient,
    data: Prisma.LoanUncheckedCreateInput,
  ) {
    return tx.loan.create({ data });
  }
  /** Lists safe borrower loans. Overdue is derived by the service from status and dueAt. */
  listOwnLoans(
    tx: Prisma.TransactionClient,
    userId: string,
    take: number,
    cursor?: { createdAt: Date; id: string },
  ) {
    return tx.loan.findMany({
      where: {
        borrowerId: userId,
        ...(cursor
          ? {
              OR: [
                { createdAt: { lt: cursor.createdAt } },
                { createdAt: cursor.createdAt, id: { lt: cursor.id } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        requestId: true,
        deviceId: true,
        organisationId: true,
        status: true,
        startsAt: true,
        dueAt: true,
        handedOverAt: true,
        returnedAt: true,
        createdAt: true,
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take,
    });
  }
  /** Lists tenant loans and derives overdue in the service layer. */
  listOrganisationLoans(
    tx: Prisma.TransactionClient,
    organisationId: string,
    overdue: boolean,
    now: Date,
    take: number,
    cursor?: { createdAt: Date; id: string },
  ) {
    return tx.loan.findMany({
      where: {
        organisationId,
        ...(overdue ? { status: 'ACTIVE', dueAt: { lt: now } } : {}),
        ...(cursor
          ? {
              OR: [
                { createdAt: { lt: cursor.createdAt } },
                { createdAt: cursor.createdAt, id: { lt: cursor.id } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        requestId: true,
        borrowerId: true,
        deviceId: true,
        status: true,
        startsAt: true,
        dueAt: true,
        handedOverAt: true,
        returnedAt: true,
        createdAt: true,
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take,
    });
  }
  /** Updates workflow-owned device state and condition atomically with its parent event. */
  updateDevice(
    tx: Prisma.TransactionClient,
    id: string,
    status: DeviceStatus,
    conditionGrade?: ConditionGrade,
  ) {
    return tx.assistiveDevice.update({
      where: { id },
      data: { status, ...(conditionGrade ? { conditionGrade } : {}) },
    });
  }
  /** Inserts immutable inspection evidence. */
  createInspection(
    tx: Prisma.TransactionClient,
    data: Prisma.DeviceInspectionUncheckedCreateInput,
  ) {
    return tx.deviceInspection.create({
      data,
      select: {
        id: true,
        deviceId: true,
        organisationId: true,
        loanId: true,
        conditionGrade: true,
        sanitised: true,
        checklist: true,
        createdAt: true,
      },
    });
  }
}
