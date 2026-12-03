import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service.js';
import type { AuthPrincipal } from '../auth/auth.types.js';
import { parsePageOptions } from '../common/pagination/keyset-pagination.js';
import { DbContextService } from '../prisma/db-context.service.js';
import type {
  CreateDeviceDto,
  DeviceQueryDto,
  UpdateDeviceDto,
} from './devices.dto.js';
import { DevicesRepository } from './devices.repository.js';

@Injectable()
export class DevicesService {
  constructor(
    private readonly contexts: DbContextService,
    private readonly repo: DevicesRepository,
    private readonly audit: AuditService,
  ) {}
  async create(p: AuthPrincipal, dto: CreateDeviceDto, requestId?: string) {
    const orgId = p.activeOrganisationId;
    if (!orgId || !p.organisationRole) throw new ForbiddenException();
    return this.contexts.runAsPrincipalInOrganisation(
      p,
      orgId,
      async (tx) => {
        const org = await this.repo.findOrganisation(tx, orgId);
        if (!org || org.verificationStatus !== 'VERIFIED')
          throw new ForbiddenException('Organisation must be verified.');
        if (!(await this.repo.findActiveCategory(tx, dto.categoryId)))
          throw new BadRequestException('Category is unavailable.');
        let result;
        for (let attempt = 0; attempt < 5; attempt++) {
          try {
            result = await this.repo.create(tx, {
              name: dto.name,
              description: dto.description ?? null,
              category: { connect: { id: dto.categoryId } },
              organisation: { connect: { id: orgId } },
              assetTag: dto.assetTag ?? `AL-${randomUUID()}`,
              ...(dto.conditionGrade
                ? { conditionGrade: dto.conditionGrade }
                : {}),
            });
            break;
          } catch (error) {
            if (
              !(error instanceof Prisma.PrismaClientKnownRequestError) ||
              error.code !== 'P2002' ||
              dto.assetTag ||
              attempt === 4
            )
              throw error;
          }
        }
        if (!result) throw new Error('Asset tag allocation failed.');
        await this.audit.record(tx, {
          organisationId: orgId,
          actorUserId: p.userId,
          action: 'device.created',
          entityType: 'device',
          entityId: result.id,
          ...(requestId ? { requestId } : {}),
          metadata: { eventType: 'device.created', status: result.status },
        });
        return result;
      },
      {},
      requestId,
    );
  }
  async discover(
    p: AuthPrincipal,
    query: DeviceQueryDto,
    rawLimit?: string,
    cursor?: string,
  ) {
    let page;
    try {
      page = parsePageOptions(rawLimit, cursor, 50);
    } catch (e) {
      throw new BadRequestException(
        e instanceof Error ? e.message : 'Invalid page.',
      );
    }
    return this.contexts.runAsUser(
      p.userId,
      p.activeOrganisationId ?? undefined,
      async (tx) => {
        const rows = await this.repo.listDiscover(tx, {
          ...(query.categoryId ? { categoryId: query.categoryId } : {}),
          ...(query.organisationId
            ? { organisationId: query.organisationId }
            : {}),
          ...(query.countryCode ? { countryCode: query.countryCode } : {}),
          ...(query.q ? { q: query.q } : {}),
          ...(query.minimumConditionGrade
            ? { minimumConditionGrade: query.minimumConditionGrade }
            : {}),
          ...(page.cursor
            ? {
                cursor: {
                  createdAt: new Date(page.cursor.createdAt),
                  id: page.cursor.id,
                },
              }
            : {}),
          take: page.limit + 1,
        });
        const hasMore = rows.length > page.limit;
        const items = rows.slice(0, page.limit);
        const last = items.at(-1);
        return {
          items,
          nextCursor:
            hasMore && last
              ? Buffer.from(
                  JSON.stringify({
                    createdAt: last.createdAt.toISOString(),
                    id: last.id,
                  }),
                ).toString('base64url')
              : null,
        };
      },
    );
  }
  async findOne(p: AuthPrincipal, id: string) {
    if (p.activeOrganisationId && p.organisationRole) {
      const own = await this.contexts.runAsPrincipalInOrganisation(
        p,
        p.activeOrganisationId,
        (tx) => this.repo.findInOrganisation(tx, id, p.activeOrganisationId!),
      );
      if (own) return own;
    }
    const found = await this.contexts.runAsUser(
      p.userId,
      p.activeOrganisationId ?? undefined,
      (tx) => this.repo.findPublic(tx, id),
    );
    if (!found) throw new NotFoundException();
    return found;
  }
  inventory(p: AuthPrincipal) {
    if (!p.activeOrganisationId || !p.organisationRole)
      throw new NotFoundException();
    return this.contexts.runAsPrincipalInOrganisation(
      p,
      p.activeOrganisationId,
      (tx) => this.repo.listOrganisationInventory(tx, p.activeOrganisationId!),
    );
  }
  async update(
    p: AuthPrincipal,
    id: string,
    dto: UpdateDeviceDto,
    requestId?: string,
  ) {
    const orgId = p.activeOrganisationId;
    if (!orgId || !p.organisationRole) throw new NotFoundException();
    return this.contexts.runAsPrincipalInOrganisation(
      p,
      orgId,
      async (tx, _after, role) => {
        if (!role) throw new NotFoundException();
        const changed = await this.repo.updateDescription(tx, id, orgId, dto);
        if (!changed.count) throw new NotFoundException();
        await this.audit.record(tx, {
          organisationId: orgId,
          actorUserId: p.userId,
          action: 'device.updated',
          entityType: 'device',
          entityId: id,
          ...(requestId ? { requestId } : {}),
          metadata: { eventType: 'device.profile.updated' },
        });
        return this.repo.findInOrganisation(tx, id, orgId);
      },
      {},
      requestId,
    );
  }
  async remove(p: AuthPrincipal, id: string, requestId?: string) {
    const orgId = p.activeOrganisationId;
    if (!orgId || !p.organisationRole) throw new NotFoundException();
    return this.contexts.runAsPrincipalInOrganisation(
      p,
      orgId,
      async (tx) => {
        const row = await this.repo.findForDelete(tx, id, orgId);
        if (!row) throw new NotFoundException();
        if (
          !['AVAILABLE', 'RETIRED'].includes(row.status) ||
          (await this.repo.hasOpenRequest(tx, id)) ||
          (await this.repo.hasOpenLoan(tx, id))
        )
          throw new BadRequestException(
            'Device has open activity or is not eligible for deletion.',
          );
        await this.repo.softDelete(tx, id, orgId, new Date());
        await this.audit.record(tx, {
          organisationId: orgId,
          actorUserId: p.userId,
          action: 'device.deleted',
          entityType: 'device',
          entityId: id,
          ...(requestId ? { requestId } : {}),
          metadata: { eventType: 'device.soft_deleted' },
        });
        return { deleted: true };
      },
      {},
      requestId,
    );
  }
}
