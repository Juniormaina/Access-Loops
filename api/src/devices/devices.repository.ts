import { Injectable } from '@nestjs/common';
import { Prisma, type ConditionGrade } from '@prisma/client';

/** Escapes LIKE pattern characters so q is always treated as literal text. */
export function escapeLikeWildcards(value: string): string {
  return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}

const GRADE_ORDER: readonly ConditionGrade[] = [
  'EXCELLENT',
  'GOOD',
  'FAIR',
  'POOR',
  'UNSAFE',
];

/** Prisma operations for organisation inventory and public discovery. */
@Injectable()
export class DevicesRepository {
  /** Finds an active, non-deleted organisation. */
  findOrganisation(tx: Prisma.TransactionClient, organisationId: string) {
    return tx.organisation.findFirst({
      where: { id: organisationId, deletedAt: null },
      select: { id: true, verificationStatus: true },
    });
  }

  /** Finds an active category. */
  findActiveCategory(tx: Prisma.TransactionClient, categoryId: string) {
    return tx.deviceCategory.findFirst({
      where: { id: categoryId, isActive: true },
      select: { id: true },
    });
  }

  /** Inserts one inventory item in the supplied RLS transaction. */
  create(tx: Prisma.TransactionClient, data: Prisma.AssistiveDeviceCreateInput) {
    return tx.assistiveDevice.create({
      data,
      select: {
        id: true,
        organisationId: true,
        assetTag: true,
        name: true,
        description: true,
        status: true,
        conditionGrade: true,
        categoryId: true,
        createdAt: true,
      },
    });
  }

  /** Lists public discovery rows with cursor paging and verified-org filtering. */
  listDiscover(
    tx: Prisma.TransactionClient,
    filters: {
      readonly categoryId?: string;
      readonly organisationId?: string;
      readonly countryCode?: string;
      readonly q?: string;
      readonly minimumConditionGrade?: ConditionGrade;
      readonly cursor?: { readonly createdAt: Date; readonly id: string };
      readonly take: number;
    },
  ) {
    const gradeIndex = filters.minimumConditionGrade
      ? GRADE_ORDER.indexOf(filters.minimumConditionGrade)
      : -1;
    const andFilters: Prisma.AssistiveDeviceWhereInput[] = [];
    if (filters.q) {
      const search = escapeLikeWildcards(filters.q);
      andFilters.push({
        OR: [
          { name: { startsWith: search, mode: 'insensitive' } },
          { description: { startsWith: search, mode: 'insensitive' } },
        ],
      });
    }
    if (filters.cursor) {
      andFilters.push({
        OR: [
          { createdAt: { lt: filters.cursor.createdAt } },
          {
            createdAt: filters.cursor.createdAt,
            id: { lt: filters.cursor.id },
          },
        ],
      });
    }
    const where: Prisma.AssistiveDeviceWhereInput = {
      status: 'AVAILABLE',
      deletedAt: null,
      ...(filters.categoryId ? { categoryId: filters.categoryId } : {}),
      ...(filters.organisationId
        ? { organisationId: filters.organisationId }
        : {}),
      ...(gradeIndex >= 0
        ? { conditionGrade: { in: GRADE_ORDER.slice(gradeIndex) } }
        : {}),
      organisation: {
        verificationStatus: 'VERIFIED',
        deletedAt: null,
        ...(filters.countryCode ? { countryCode: filters.countryCode } : {}),
      },
      ...(andFilters.length > 0 ? { AND: andFilters } : {}),
    };
    return tx.assistiveDevice.findMany({
      where,
      select: {
        id: true,
        name: true,
        description: true,
        conditionGrade: true,
        createdAt: true,
        category: { select: { id: true, name: true } },
        organisation: {
          select: { id: true, name: true, countryCode: true },
        },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: filters.take,
    });
  }

  /** Finds one device in a specific organisation without exposing foreign ids. */
  findInOrganisation(tx: Prisma.TransactionClient, id: string, organisationId: string) {
    return tx.assistiveDevice.findFirst({
      where: { id, organisationId, deletedAt: null },
      include: {
        category: { select: { id: true, name: true, description: true } },
        organisation: { select: { id: true, name: true, countryCode: true, verificationStatus: true, deletedAt: true } },
      },
    });
  }

  /** Finds one publicly discoverable item without internal fields. */
  findPublic(tx: Prisma.TransactionClient, id: string) {
    return tx.assistiveDevice.findFirst({
      where: {
        id,
        status: 'AVAILABLE',
        deletedAt: null,
        organisation: { verificationStatus: 'VERIFIED', deletedAt: null },
      },
      select: {
        id: true,
        name: true,
        description: true,
        conditionGrade: true,
        category: { select: { id: true, name: true } },
        organisation: { select: { id: true, name: true, countryCode: true } },
      },
    });
  }

  /** Lists full organisation inventory, including unavailable statuses. */
  listOrganisationInventory(tx: Prisma.TransactionClient, organisationId: string) {
    return tx.assistiveDevice.findMany({
      where: { organisationId, deletedAt: null },
      select: {
        id: true,
        assetTag: true,
        name: true,
        description: true,
        status: true,
        conditionGrade: true,
        category: { select: { id: true, name: true } },
        createdAt: true,
        updatedAt: true,
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 500,
    });
  }

  /** Applies only editable descriptive fields to a scoped device. */
  updateDescription(
    tx: Prisma.TransactionClient,
    id: string,
    organisationId: string,
    data: { readonly name?: string; readonly description?: string | null },
  ) {
    return tx.assistiveDevice.updateMany({
      where: { id, organisationId, deletedAt: null },
      data,
    });
  }

  /** Finds device status before a soft-delete eligibility check. */
  findForDelete(tx: Prisma.TransactionClient, id: string, organisationId: string) {
    return tx.assistiveDevice.findFirst({
      where: { id, organisationId, deletedAt: null },
      select: { id: true, status: true },
    });
  }

  /** Finds any pending or approved request that keeps inventory open. */
  hasOpenRequest(tx: Prisma.TransactionClient, deviceId: string): Promise<boolean> {
    return tx.deviceRequest.findFirst({
      where: { deviceId, status: { in: ['PENDING', 'APPROVED'] } },
      select: { id: true },
    }).then((row) => row !== null);
  }

  /** Finds any scheduled or active loan that keeps inventory open. */
  hasOpenLoan(tx: Prisma.TransactionClient, deviceId: string): Promise<boolean> {
    return tx.loan.findFirst({
      where: { deviceId, status: { in: ['SCHEDULED', 'ACTIVE'] } },
      select: { id: true },
    }).then((row) => row !== null);
  }

  /** Soft-deletes a scoped device. */
  softDelete(tx: Prisma.TransactionClient, id: string, organisationId: string, at: Date) {
    return tx.assistiveDevice.updateMany({
      where: { id, organisationId, deletedAt: null },
      data: { deletedAt: at },
    });
  }
}
