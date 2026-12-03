import { jest } from '@jest/globals';
import { ForbiddenException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import type { DbContextService } from '../../prisma/db-context.service.js';
import { ConsentGuard } from './consent.guard.js';

describe('ConsentGuard', () => {
  const request = { body: { justification: 'need for access' }, principal: { userId: '11111111-1111-4111-8111-111111111111', activeOrganisationId: null }, requestId: 'req-1' };
  const execution = { getHandler: () => ({}), getClass: () => ({}), switchToHttp: () => ({ getRequest: () => request }) } as unknown as ExecutionContext;
  it.each([false, true])('enforces current consent when a justification is provided (active=%s)', async (active) => {
    const getAllAndOverride = () => 'HEALTH_DATA_PROCESSING';
    const reflector = { getAllAndOverride } as unknown as Reflector;
    const tx = { consentRecord: { findFirst: jest.fn().mockResolvedValue(active ? { id: 'consent' } : null) } };
    const contexts = { runAsUser: jest.fn(async (_user: string, _org: string | undefined, fn: (client: never) => Promise<boolean>) => fn(tx as never)) } as unknown as DbContextService;
    const config = { getOrThrow: jest.fn().mockReturnValue('health-v1') } as unknown as ConfigService;
    const guard = new ConsentGuard(reflector, contexts, config);
    if (active) await expect(guard.canActivate(execution)).resolves.toBe(true);
    else await expect(guard.canActivate(execution)).rejects.toBeInstanceOf(ForbiddenException);
  });
  it('does not require health consent when request contains no justification', async () => {
    const noJustification = { ...request, body: {} };
    const context = { ...execution, switchToHttp: () => ({ getRequest: () => noJustification }) } as unknown as ExecutionContext;
    const reflector = { getAllAndOverride: jest.fn().mockReturnValue('HEALTH_DATA_PROCESSING') } as unknown as Reflector;
    const runAsUser = jest.fn();
    const contexts = { runAsUser } as unknown as DbContextService;
    const guard = new ConsentGuard(reflector, contexts, {} as ConfigService);
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(runAsUser).not.toHaveBeenCalled();
  });
});
