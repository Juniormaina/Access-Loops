import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { DomainException } from '../errors/domain.exception.js';

export interface IdempotentResponse {
  readonly statusCode: number;
  readonly body: Prisma.InputJsonValue;
  readonly replayed: boolean;
}

/** Owns per-user idempotency reservation and safe response replay inside a business transaction. */
@Injectable()
export class IdempotencyService {
  /** Validates the client supplied opaque key format. */
  validateKey(key: string | undefined): string {
    if (
      !key ||
      key.length < 16 ||
      key.length > 128 ||
      !/^[A-Za-z0-9._~-]+$/.test(key)
    )
      throw new DomainException(
        'VALIDATION_ERROR',
        'A valid Idempotency-Key header is required.',
        400,
      );
    return key;
  }

  /** Reserves a key or returns a prior safe response; callback effects share this tx. */
  async execute(
    tx: Prisma.TransactionClient,
    input: {
      userId: string;
      key: string;
      method: string;
      path: string;
      requestHash: string;
    },
    action: () => Promise<{ statusCode: number; body: Prisma.InputJsonValue }>,
  ): Promise<IdempotentResponse> {
    await tx.$executeRaw`DELETE FROM idempotency_keys WHERE user_id = ${input.userId}::uuid AND key = ${input.key} AND expires_at <= now()`;
    const id = randomUUID();
    const inserted = await tx.$queryRaw<Array<{ id: string }>>`
      INSERT INTO idempotency_keys (id, user_id, key, method, path, request_hash, state, expires_at)
      VALUES (${id}::uuid, ${input.userId}::uuid, ${input.key}, ${input.method}, ${input.path}, ${input.requestHash}, 'IN_PROGRESS', now() + interval '24 hours')
      ON CONFLICT (user_id, key) DO NOTHING
      RETURNING id
    `;
    const owner = inserted[0];
    if (!owner) {
      const existing = await tx.$queryRaw<
        Array<{
          id: string;
          method: string;
          path: string;
          request_hash: string;
          state: string;
          response_status: number | null;
          response_body: Prisma.JsonValue | null;
        }>
      >`
        SELECT id, method, path, request_hash, state, response_status, response_body
        FROM idempotency_keys WHERE user_id = ${input.userId}::uuid AND key = ${input.key}
        FOR UPDATE
      `;
      const row = existing[0];
      if (!row)
        throw new DomainException(
          'IDEMPOTENCY_CONFLICT',
          'Idempotency key is unavailable.',
          409,
        );
      if (
        row.method !== input.method ||
        row.path !== input.path ||
        row.request_hash !== input.requestHash
      )
        throw new DomainException(
          'IDEMPOTENCY_MISMATCH',
          'Idempotency key was used for a different request.',
          422,
        );
      if (row.state === 'IN_PROGRESS')
        throw new DomainException(
          'IDEMPOTENCY_IN_PROGRESS',
          'A request with this key is still in progress.',
          409,
        );
      if (row.response_status === null || row.response_body === null)
        throw new DomainException(
          'IDEMPOTENCY_INVALID',
          'Stored response is unavailable.',
          409,
        );
      return {
        statusCode: row.response_status,
        body: row.response_body as Prisma.InputJsonValue,
        replayed: true,
      };
    }
    const response = await action();
    this.assertSafeBody(response.body);
    await tx.$executeRaw`
      UPDATE idempotency_keys SET state = 'COMPLETED', response_status = ${response.statusCode}, response_body = ${JSON.stringify(response.body)}::jsonb
      WHERE id = ${owner.id}::uuid AND user_id = ${input.userId}::uuid
    `;
    return { ...response, replayed: false };
  }

  private assertSafeBody(value: unknown, key = ''): void {
    if (/(justification|ciphertext|email|token|password)/i.test(key))
      throw new Error(
        'Sensitive values cannot be stored in idempotency responses',
      );
    if (Array.isArray(value)) {
      for (const item of value) this.assertSafeBody(item);
      return;
    }
    if (typeof value === 'object' && value !== null)
      for (const [childKey, item] of Object.entries(value))
        this.assertSafeBody(item, childKey);
  }
}
