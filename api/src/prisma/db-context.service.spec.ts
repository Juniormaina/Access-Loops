import { Prisma } from '@prisma/client';
import { jest } from '@jest/globals';
import { DbContextService } from './db-context.service.js';
import { PrismaService } from './prisma.service.js';

describe('DbContextService', () => {
  function createService() {
    const order: string[] = [];
    const queryRaw = jest.fn().mockResolvedValue([]);
    const tx = { $queryRaw: queryRaw } as unknown as Prisma.TransactionClient;
    const prisma = {
      $transaction: async (
        callback: (client: Prisma.TransactionClient) => Promise<unknown>,
      ) => callback(tx),
    } as unknown as PrismaService;
    return { service: new DbContextService(prisma), queryRaw, order };
  }

  it('sets context inside the transaction and waits to run hooks until after commit', async () => {
    const { service, queryRaw, order } = createService();
    const result = await service.run(
      { userId: 'user-a', organisationId: 'org-a', requestId: 'req-a' },
      (_tx, afterCommit) => {
        order.push('transaction-body');
        afterCommit(() =>
          Promise.resolve().then(() => {
            order.push('after-commit');
          }),
        );
        return Promise.resolve('ok');
      },
    );
    expect(result).toBe('ok');
    expect(queryRaw).toHaveBeenCalledTimes(1);
    expect(queryRaw.mock.calls[0]?.[1]).toBe('user-a');
    expect(queryRaw.mock.calls[0]?.[2]).toBe('org-a');
    expect(queryRaw.mock.calls[0]?.[3]).toBe('false');
    expect(queryRaw.mock.calls[0]?.[4]).toBe('req-a');
    expect(order).toEqual(['transaction-body', 'after-commit']);
  });

  it('rejects nested transactions', async () => {
    const { service } = createService();
    await expect(
      service.run({}, () => service.run({}, () => Promise.resolve(undefined))),
    ).rejects.toThrow('Nested DbContextService transactions');
  });
});
