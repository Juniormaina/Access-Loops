import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ConsentPurpose } from '@prisma/client';
import { Reflector } from '@nestjs/core';
import { DbContextService } from '../../prisma/db-context.service.js';
import type { AuthenticatedRequest } from '../../auth/auth.types.js';
import { REQUIRES_CONSENT_KEY } from '../decorators/requires-consent.decorator.js';

/** Enforces route consent metadata only when the guarded request includes the sensitive field. */
@Injectable()
export class ConsentGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly contexts: DbContextService, private readonly config: ConfigService) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const purpose = this.reflector.getAllAndOverride<string>(REQUIRES_CONSENT_KEY, [context.getHandler(), context.getClass()]);
    if (!purpose) return true;
    const request = context.switchToHttp().getRequest<AuthenticatedRequest & { body?: unknown }>();
    const body = typeof request.body === 'object' && request.body !== null ? request.body as Record<string, unknown> : {};
    if (typeof body.justification !== 'string' || body.justification.length === 0) return true;
    const principal = request.principal;
    if (!principal) throw new ForbiddenException('Current consent is required.');
    const version = this.config.getOrThrow<string>('HEALTH_DATA_POLICY_VERSION');
    const allowed = await this.contexts.runAsUser(principal.userId, principal.activeOrganisationId ?? undefined, async (tx) => (await tx.consentRecord.findFirst({ where: { userId: principal.userId, purpose: purpose as ConsentPurpose, policyVersion: version, withdrawnAt: null }, select: { id: true } })) !== null, request.requestId);
    if (!allowed) throw new ForbiddenException('Current consent is required.');
    return true;
  }
}
