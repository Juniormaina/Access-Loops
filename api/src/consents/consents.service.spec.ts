import { jest } from '@jest/globals';
import { ForbiddenException } from '@nestjs/common';
import { ConsentPurpose } from '@prisma/client';
import type { ConfigService } from '@nestjs/config';
import type { DbContextService } from '../prisma/db-context.service.js';
import type { AuthPrincipal } from '../auth/auth.types.js';
import { ConsentsService } from './consents.service.js';

describe('ConsentsService', () => {
  const principal = { userId: '11111111-1111-4111-8111-111111111111', activeOrganisationId: null } as AuthPrincipal;
  it('rejects a grant for any policy version except the configured current version', async () => {
    const config = { getOrThrow: jest.fn().mockReturnValue('policy-v2') } as unknown as ConfigService;
    const runAsUser = jest.fn();
    const contexts = { runAsUser } as unknown as DbContextService;
    const service = new ConsentsService(contexts, config, {} as never);
    await expect(service.grant(principal, { purpose: ConsentPurpose.HEALTH_DATA_PROCESSING, policyVersion: 'policy-v1' })).rejects.toBeInstanceOf(ForbiddenException);
    expect(runAsUser.mock.calls.length).toBe(0);
  });
  it('withdraws consent and clears stored ciphertext in the same user transaction', async () => {
    const tx = { consentRecord: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) }, deviceRequest: { updateMany: jest.fn().mockResolvedValue({ count: 2 }) } };
    const contexts = { runAsUser: jest.fn(async (_id: string, _org: string | undefined, fn: (client: never) => Promise<unknown>) => fn(tx as never)) } as unknown as DbContextService;
    const audit = { record: jest.fn().mockResolvedValue(undefined) };
    const service = new ConsentsService(contexts, {} as never, audit as never);
    const result = await service.withdraw(principal, ConsentPurpose.HEALTH_DATA_PROCESSING);
    expect(result.sensitiveCiphertextsCleared).toBe(2);
    expect(tx.deviceRequest.updateMany).toHaveBeenCalledWith(expect.objectContaining({ data: { justificationCiphertext: null, encryptionKeyId: null } }));
    expect(audit.record).toHaveBeenCalledTimes(1);
  });
});
