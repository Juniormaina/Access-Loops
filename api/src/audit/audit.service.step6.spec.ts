import { jest } from '@jest/globals';
import type { AuthPrincipal } from '../auth/auth.types.js';
import type { DbContextService } from '../prisma/db-context.service.js';
import { AuditService } from './audit.service.js';

describe('AuditService Step 6 read and verification APIs', () => {
  const principal = { userId: '11111111-1111-4111-8111-111111111111', activeOrganisationId: null, platformRole: 'ADMIN', organisationRole: null, sessionFamilyId: 'session', permissions: [] } as unknown as AuthPrincipal;
  it('serializes bigint identifiers and sequence values as strings', async () => {
    const tx = { auditLog: { findMany: jest.fn().mockResolvedValue([{ id: 9007199254740993n, chainKey: 'platform', chainSeq: 3n, organisationId: null, actorUserId: null, action: 'x', entityType: 'user', entityId: null, requestId: null, metadata: { eventType: 'user.updated' }, prevHash: null, rowHash: 'hash', createdAt: new Date(0) }]) } };
    const contexts = { runAsPrincipal: jest.fn(async (_p: AuthPrincipal, fn: (client: never) => Promise<unknown>) => fn(tx as never)) } as unknown as DbContextService;
    const service = new AuditService(contexts);
    const page = await service.list(principal, { limit: '5' }, true);
    expect(page.items[0]).toMatchObject({ id: '9007199254740993', chainSeq: '3' });
  });
  it('requests exactly one bounded verifier batch and returns the broken link', async () => {
    const rawQuery = jest.fn().mockResolvedValue([{ checked: 10, first_broken_seq: 11n, next_seq: 11n }]);
    const tx = { $queryRaw: rawQuery };
    const contexts = { runAsPrincipal: jest.fn(async (_p: AuthPrincipal, fn: (client: never) => Promise<unknown>) => fn(tx as never)) } as unknown as DbContextService;
    const result = await new AuditService(contexts).verifyChain(principal, 'platform', '1', 10, true);
    expect(result).toMatchObject({ checked: 10, firstBrokenSeq: '11', nextSeq: '11', valid: false });
    expect(rawQuery).toHaveBeenCalledTimes(1);
  });
});
