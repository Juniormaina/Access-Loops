import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, from, switchMap } from 'rxjs';
import type { AuthenticatedRequest } from '../../auth/auth.types.js';
import { AuditService } from '../../audit/audit.service.js';
import { DbContextService } from '../../prisma/db-context.service.js';
import { AUDIT_READ_KEY } from '../decorators/audit-read.decorator.js';

/** Writes metadata-only audit rows before sensitive handlers run. */
@Injectable()
export class AuditReadInterceptor implements NestInterceptor {
  constructor(private readonly reflector: Reflector, private readonly contexts: DbContextService, private readonly audit: AuditService) {}
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const action = this.reflector.getAllAndOverride<string>(AUDIT_READ_KEY, [context.getHandler(), context.getClass()]);
    if (!action) return next.handle();
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const principal = request.principal;
    if (!principal) return next.handle();
    const entityId = typeof request.params.id === 'string' ? request.params.id : undefined;
    const write = this.contexts.runAsPrincipal(principal, async (tx) => {
      const row = entityId ? await tx.deviceRequest.findUnique({ where: { id: entityId }, select: { organisationId: true } }) : null;
      if (!row) return;
      await this.audit.record(tx, {
        organisationId: row.organisationId, actorUserId: principal.userId, action,
        entityType: 'device_request', entityId,
        ...(request.requestId ? { requestId: request.requestId } : {}), metadata: { eventType: action },
      });
    }, request.requestId);
    return from(write).pipe(switchMap(() => next.handle()));
  }
}
