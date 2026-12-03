import { ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ConsentPurpose } from '@prisma/client';
import { AuditService } from '../audit/audit.service.js';
import type { AuthPrincipal } from '../auth/auth.types.js';
import { DbContextService } from '../prisma/db-context.service.js';
import type { GrantConsentDto } from './consents.dto.js';

/** Validates policy versions and records self-service consent changes. */
@Injectable()
export class ConsentsService {
  constructor(private readonly contexts: DbContextService, private readonly config: ConfigService, private readonly audit: AuditService) {}
  /** Records an explicit grant when the requested notice version is current. */
  async grant(p: AuthPrincipal, dto: GrantConsentDto, requestId?: string) {
    if (dto.policyVersion !== this.currentVersion(dto.purpose)) throw new ForbiddenException('The requested consent version is not current.');
    return this.contexts.runAsUser(p.userId, p.activeOrganisationId ?? undefined, async (tx) => {
      const exists = await tx.consentRecord.findFirst({ where: { userId: p.userId, purpose: dto.purpose, policyVersion: dto.policyVersion, withdrawnAt: null }, select: { id: true } });
      if (exists) throw new ConflictException('Active consent already exists.');
      const row = await tx.consentRecord.create({ data: { userId: p.userId, purpose: dto.purpose, policyVersion: dto.policyVersion } });
      await this.audit.record(tx, { actorUserId: p.userId, action: 'consent.granted', entityType: 'consent_record', entityId: row.id, ...(requestId ? { requestId } : {}), metadata: { policyVersion: row.policyVersion, eventType: 'consent.granted' } });
      return { id: row.id, purpose: row.purpose, policyVersion: row.policyVersion, grantedAt: row.grantedAt };
    }, requestId);
  }
  /** Stops processing and destroys stored justification ciphertext on health consent withdrawal. */
  async withdraw(p: AuthPrincipal, purpose: string, requestId?: string) {
    if (!Object.values(ConsentPurpose).includes(purpose as ConsentPurpose)) throw new ForbiddenException('Consent purpose is invalid.');
    const typed = purpose as ConsentPurpose;
    return this.contexts.runAsUser(p.userId, p.activeOrganisationId ?? undefined, async (tx) => {
      const result = await tx.consentRecord.updateMany({ where: { userId: p.userId, purpose: typed, withdrawnAt: null }, data: { withdrawnAt: new Date() } });
      const erased = typed === ConsentPurpose.HEALTH_DATA_PROCESSING ? await tx.deviceRequest.updateMany({ where: { userId: p.userId, justificationCiphertext: { not: null } }, data: { justificationCiphertext: null, encryptionKeyId: null } }) : { count: 0 };
      await this.audit.record(tx, { actorUserId: p.userId, action: 'consent.withdrawn', entityType: 'consent_record', ...(requestId ? { requestId } : {}), metadata: { count: result.count, eventType: `consent.withdrawn.${typed.toLowerCase()}` } });
      return { withdrawn: true, purpose: typed, count: result.count, sensitiveCiphertextsCleared: erased.count };
    }, requestId);
  }
  /** Returns the bounded consent history of the authenticated user. */
  list(p: AuthPrincipal) { return this.contexts.runAsUser(p.userId, p.activeOrganisationId ?? undefined, async (tx) => tx.consentRecord.findMany({ where: { userId: p.userId }, select: { purpose: true, policyVersion: true, grantedAt: true, withdrawnAt: true }, orderBy: { grantedAt: 'desc' }, take: 100 })); }
  private currentVersion(purpose: ConsentPurpose): string {
    const key = purpose === ConsentPurpose.TERMS_OF_SERVICE ? 'TERMS_POLICY_VERSION' : purpose === ConsentPurpose.PRIVACY_NOTICE ? 'PRIVACY_POLICY_VERSION' : 'HEALTH_DATA_POLICY_VERSION';
    return this.config.getOrThrow<string>(key);
  }
}
