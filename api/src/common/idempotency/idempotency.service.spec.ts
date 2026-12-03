import type { Prisma } from '@prisma/client';
import { jest } from '@jest/globals';
import { IdempotencyService } from './idempotency.service.js';

function transaction(queryResults: unknown[] = []): Prisma.TransactionClient {
  const queryRaw = jest.fn();
  for (const result of queryResults) queryRaw.mockResolvedValueOnce(result);
  return {
    $executeRaw: jest.fn().mockResolvedValue(1),
    $queryRaw: queryRaw,
  } as unknown as Prisma.TransactionClient;
}
const input = {
  userId: '00000000-0000-4000-8000-000000000001',
  key: 'request-key-000001',
  method: 'POST',
  path: '/requests',
  requestHash: 'a'.repeat(64),
};

describe('IdempotencyService', () => {
  const service = new IdempotencyService();
  it('validates bounded URL-safe keys', () => {
    expect(service.validateKey(input.key)).toBe(input.key);
    expect(() => service.validateKey('short')).toThrow();
    expect(() => service.validateKey('bad key 000000000')).toThrow();
  });
  it('persists a completed response in the transaction without leaking sensitive response fields', async () => {
    const tx = transaction([[{ id: '00000000-0000-4000-8000-000000000002' }]]);
    const result = await service.execute(tx, input, () =>
      Promise.resolve({
        statusCode: 201,
        body: { id: '00000000-0000-4000-8000-000000000003', status: 'PENDING' },
      }),
    );
    expect(result.replayed).toBe(false);
    expect(tx.$executeRaw).toHaveBeenCalledTimes(2);
    await expect(
      service.execute(
        transaction([[{ id: '00000000-0000-4000-8000-000000000002' }]]),
        input,
        () =>
          Promise.resolve({
            statusCode: 201,
            body: { justification: 'must not persist' },
          }),
      ),
    ).rejects.toThrow('Sensitive values');
  });
  it('replays the stored response without re-running the action', async () => {
    const tx = transaction([
      [],
      [
        {
          id: 'x',
          method: 'POST',
          path: '/requests',
          request_hash: input.requestHash,
          state: 'COMPLETED',
          response_status: 201,
          response_body: { id: 'existing' },
        },
      ],
    ]);
    const action = jest.fn();
    await expect(service.execute(tx, input, action)).resolves.toEqual({
      statusCode: 201,
      body: { id: 'existing' },
      replayed: true,
    });
    expect(action).not.toHaveBeenCalled();
  });
  it('rejects mismatched and in-progress key reuse', async () => {
    const mismatch = transaction([
      [],
      [
        {
          id: 'x',
          method: 'POST',
          path: '/requests',
          request_hash: 'different',
          state: 'COMPLETED',
          response_status: 200,
          response_body: {},
        },
      ],
    ]);
    await expect(
      service.execute(mismatch, input, () =>
        Promise.resolve({ statusCode: 200, body: {} }),
      ),
    ).rejects.toMatchObject({ statusCode: 422 });
    const pending = transaction([
      [],
      [
        {
          id: 'x',
          method: 'POST',
          path: '/requests',
          request_hash: input.requestHash,
          state: 'IN_PROGRESS',
          response_status: null,
          response_body: null,
        },
      ],
    ]);
    await expect(
      service.execute(pending, input, () =>
        Promise.resolve({ statusCode: 200, body: {} }),
      ),
    ).rejects.toMatchObject({ statusCode: 409 });
  });
});
